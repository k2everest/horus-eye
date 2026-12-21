//! Test-only WiredAir private PCS round trip and public preprocessing cap.
//! Field permutations and ideal hash-XOR operations, not a qubit implementation.
use crate::{
    Chall, Compress, E, F, FH, LOG_BLOWUP, Mmcs, Pcs, RANDOM_CODEWORDS, SALT_ELEMS, Sha512Words,
    assemble_pcs_and_challenger,
};
use p3_commit::{Mmcs as MmcsTrait, Pcs as PcsTrait};
use p3_dft::{Radix2Bowers, TwoAdicSubgroupDft};
use p3_field::{Field, PrimeCharacteristicRing};
use p3_matrix::{
    Matrix,
    dense::{RowMajorMatrix, RowMajorMatrixView},
    util::reverse_matrix_index_bits,
};
use p3_symmetric::CryptographicHasher;
use rand::{
    SeedableRng, TryRng,
    rngs::{StdRng, SysRng},
};

type Digest = [u64; 8];
pub(crate) type Cap = p3_symmetric::MerkleCap<F, Digest>;
const ROOTS: usize = 8;
const LEAF: &[u8] = b"AEGIS_V4_P3_LEAF_SHA512_V2\0";
const NODE: &[u8] = b"AEGIS_V4_P3_NODE_SHA512_V2\0";

fn xor(to: &mut Digest, from: Digest) {
    for (dst, src) in to.iter_mut().zip(from) {
        *dst ^= src;
    }
}

// A fixed salt tape is a control, not new entropy on the inverse sweep.
// Generate it in the same order as MerkleTreeHidingMmcs::commit. The two
// calls use independent cursors into the same tape, only for this matrix.
fn leaves(rows: &[F], width: usize, rng: &mut StdRng, targets: &mut [Digest]) {
    assert_eq!(rows.len(), width * targets.len());
    let hash = FH::new(Sha512Words(LEAF));
    for (chunk, nodes) in rows.chunks(4096 * width).zip(targets.chunks_mut(4096)) {
        let salts = RowMajorMatrix::<F>::rand(rng, nodes.len(), SALT_ELEMS);
        for ((row, salt), dst) in chunk
            .chunks_exact(width)
            .zip(salts.values.chunks_exact(SALT_ELEMS))
            .zip(nodes)
        {
            xor(dst, hash.hash_iter(row.iter().chain(salt).copied()));
        }
    }
}
fn parent(tree: &mut [Digest], i: usize) {
    let pair = tree[2 * i].into_iter().chain(tree[2 * i + 1]);
    let digest = Sha512Words(NODE).hash_iter(pair);
    xor(&mut tree[i], digest);
}

fn cap_xor(lde: &RowMajorMatrix<F>, seed: [u8; 32], out: &mut [Digest; ROOTS]) {
    let salt_tape = || {
        let mut rng = StdRng::from_seed(seed);
        // assemble_pcs_and_challenger forks the extension MMCS first.
        let _fri_fork = StdRng::from_rng(&mut rng);
        rng
    };
    let mut forward = salt_tape();
    let mut inverse = salt_tape();
    let n = lde.height() / ROOTS;
    assert!(n.is_power_of_two() && n * ROOTS == lde.height());
    // Node 0 is unused. Reuse a single clean subtree across all cap roots.
    let mut tree = vec![[0u64; 8]; 2 * n];
    for (rows, dst) in lde.values.chunks_exact(n * lde.width).zip(out) {
        leaves(rows, lde.width, &mut forward, &mut tree[n..]);
        for i in (1..n).rev() {
            parent(&mut tree, i);
        }
        xor(dst, tree[1]);
        for i in 1..n {
            parent(&mut tree, i);
        }
        leaves(rows, lde.width, &mut inverse, &mut tree[n..]);
        assert!(tree.iter().all(|d| *d == [0; 8]), "dirty Merkle workspace");
    }
}

// Independent native Merkle path for the full-size experiment. Each root
// is one aligned subtree. One MMCS keeps the salt stream continuous across
// chunks. Its temporary tree is dropped before starting the next root.
fn native_subtrees(lde: &RowMajorMatrix<F>, mut rng: StdRng) -> Cap {
    // Match val_mmcs.clone() for the FRI extension in the PCS constructor.
    let _fri_fork = StdRng::from_rng(&mut rng);
    let native = Mmcs::new(
        FH::new(Sha512Words(LEAF)),
        Compress::new(Sha512Words(NODE)),
        0,
        rng,
    );
    assert!(lde.height().is_power_of_two() && lde.height() >= ROOTS);
    let chunk = lde.height() / ROOTS * lde.width;
    let mut roots = Vec::with_capacity(ROOTS);
    for rows in lde.values.chunks_exact(chunk) {
        let input = RowMajorMatrixView::new(rows, lde.width);
        let (root, _) = native.commit(vec![input]);
        assert_eq!(root.num_roots(), 1);
        roots.push(root[0]);
    }
    assert_eq!(roots.len(), ROOTS);
    Cap::new(roots)
}

// Public instructions only. HidingFriPcs interleaves a zero row after each
// instruction, with no private random codewords on the preprocessing path.
pub(crate) fn public_cap(prep: &RowMajorMatrix<F>, program: &[u8; 64]) -> Cap {
    assert!(prep.height().is_power_of_two() && prep.width == crate::wired_r1cs::PREP_WIDTH);
    let mut padded = prep.with_zero_cols(prep.width);
    padded.width = prep.width;
    let mut lde = Radix2Bowers.coset_lde_batch(padded, LOG_BLOWUP, F::GENERATOR);
    reverse_matrix_index_bits(&mut lde);
    assert_eq!(lde.height(), 2 * prep.height() << LOG_BLOWUP);
    native_subtrees(&lde, crate::pcs_rng(Some(program), b"PUBLIC_PREP_MMCS"))
}

pub(crate) fn round_trip(trace: &RowMajorMatrix<F>, compare_native: bool) -> Cap {
    let h = trace.height();
    assert!(h.is_power_of_two() && trace.width == 2);
    let mut salt_seed = [0; 32];
    let mut hiding_seed = [0; 32];
    SysRng.try_fill_bytes(&mut salt_seed).unwrap();
    SysRng.try_fill_bytes(&mut hiding_seed).unwrap();
    let width = trace.width + RANDOM_CODEWORDS;
    let masked = || {
        let mut rng = StdRng::from_seed(hiding_seed);
        let mut matrix = trace.with_random_cols(trace.width + 2 * RANDOM_CODEWORDS, &mut rng);
        matrix.width = width;
        matrix
    };
    // Source domain has shift 1. The masking rows and eight random
    // codewords are input data to the invertible field transform.
    let mut lde = Radix2Bowers.coset_lde_batch(masked(), LOG_BLOWUP, F::GENERATOR);
    reverse_matrix_index_bits(&mut lde);
    let rows = lde.height();
    assert_eq!(rows, 2 * h << LOG_BLOWUP);
    let mut cap = [[0u64; 8]; ROOTS];
    cap_xor(&lde, salt_seed, &mut cap);
    let original_cap = Cap::new(cap.to_vec());
    let reference = native_subtrees(&lde, StdRng::from_seed(salt_seed));
    assert!(
        (0..ROOTS).all(|i| reference[i] == cap[i]),
        "subtree root mismatch"
    );

    if compare_native {
        // Use the actual upstream commit path including both RNG streams.
        let (pcs, _) = assemble_pcs_and_challenger(
            StdRng::from_seed(salt_seed),
            StdRng::from_seed(hiding_seed),
        );
        let domain = <Pcs as PcsTrait<E, Chall>>::natural_domain_for_degree(&pcs, 2 * h);
        let (expected, _) =
            <Pcs as PcsTrait<E, Chall>>::commit(&pcs, [(domain, trace.clone())]).unwrap();
        assert_eq!(expected.num_roots(), ROOTS);
        assert!(
            (0..ROOTS).all(|i| expected[i] == cap[i]),
            "native cap mismatch"
        );
        // Also exercise the arbitrary-target interface on this small shape.
        cap_xor(&lde, salt_seed, &mut cap);
        assert!(cap.iter().all(|d| *d == [0; 8]));
    }

    reverse_matrix_index_bits(&mut lde);
    let mut coeffs = Radix2Bowers.coset_idft_batch(lde, F::GENERATOR);
    let low = 2 * h * width;
    assert!(
        coeffs.values[low..].iter().all(|&x| x == F::ZERO),
        "nonzero LDE padding"
    );
    coeffs.values.truncate(low);
    let recovered = Radix2Bowers.dft_batch(coeffs);
    let original = masked();
    assert!(
        recovered.values == original.values,
        "masked field registers not restored"
    );
    assert!(
        recovered
            .values
            .chunks_exact(width * 2)
            .zip(trace.values.chunks_exact(2))
            .all(|(a, b)| a[..2] == b[..])
    );
    salt_seed.fill(0);
    hiding_seed.fill(0);
    // Counts for one application, not for the optional second comparison.
    println!(
        "AEGIS_MAIN_COMMIT_ROUND_TRIP_OK rows={rows} width={width} hash_xor_calls={} native_subtrees=8 whole_pcs_compared={compare_native}",
        2 * (2 * rows - ROOTS)
    );
    original_cap
}

#[test]
fn matches_hiding_pcs_and_restores_masked_input() {
    let trace = RowMajorMatrix::new((0..8192).map(|i| F::from_u32((i % 7) as u32)).collect(), 2);
    round_trip(&trace, true);
}
