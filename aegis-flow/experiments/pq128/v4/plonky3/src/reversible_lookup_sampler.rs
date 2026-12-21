//! Bounded hash-XOR and word-level simulation of the first two E8 draws.
//! The 128-word scan always has the same schedule. Exhaustion is a separate
//! error outcome. No claim about unbounded resampling or later FRI draws.
use crate::{E, EXT_DIM, F, Sha512Hash, reversible_main::Cap};
use p3_batch_stark::BatchShape;
use p3_challenger::CanObserve;
use p3_field::{BasedVectorSpace, PrimeCharacteristicRing, PrimeField32};
use p3_symmetric::CryptographicHasher;

const BLOCKS: usize = 8;
const DRAWS: usize = 2 * EXT_DIM;
type Ladder = [[u8; 64]; BLOCKS];

struct Header(Vec<u8>);
impl CanObserve<F> for Header {
    fn observe(&mut self, f: F) {
        self.0.extend(f.to_unique_u32().to_le_bytes());
    }
}

// Fixed-format wires. The public seed and degree are constants for this AIR.
// Both caps supply the same 8x8 little-endian words as SerializingChallenger32.
fn preimage(shape: &BatchShape, degree: usize, main: &Cap, values: &[F], prep: &Cap) -> Vec<u8> {
    assert_eq!(shape.lookup_pow_bits, 0);
    assert_eq!(shape.public_value_counts, [values.len()]);
    assert!(main.num_roots() == 8 && prep.num_roots() == 8);
    let mut input = Header(b"AEGIS_V4_P3_HIDING_EXT8_LAB_V1".to_vec());
    shape.domain_separator::<F, E>().seed(&mut input);
    input.observe(F::from_usize(degree));
    for _ in 1..EXT_DIM {
        input.observe(F::ZERO);
    }
    let append_cap = |h: &mut Header, cap: &Cap| {
        for word in cap.roots().iter().flatten() {
            h.0.extend(word.to_le_bytes());
        }
    };
    append_cap(&mut input, main);
    for &f in values {
        input.observe(f);
    }
    append_cap(&mut input, prep);
    input.0
}

// A digest-XOR primitive. At i>0 the previous (still live) digest is
// exactly the chaining input left by HashChallenger::flush.
fn digest_xor(seed: &[u8], path: &mut Ladder, i: usize) {
    let src = if i == 0 { seed } else { &path[i - 1] };
    let hash = Sha512Hash(b"AEGIS_V4_P3_TRANSCRIPT_SHA512_V2\0").hash_iter(src.iter().copied());
    for (d, h) in path[i].iter_mut().zip(hash) {
        *d ^= h;
    }
}

fn scan(path: &Ladder, rank: &mut u8, out: &mut [u32; DRAWS], undo: bool) {
    for j in 0..BLOCKS * 16 {
        let k = if undo { BLOCKS * 16 - 1 - j } else { j };
        let at = 60 - 4 * (k % 16);
        // HashChallenger pops the LAST byte first. Four such bytes are
        // read as little-endian and the high bit is masked off.
        let word = u32::from_be_bytes(path[k / 16][at..at + 4].try_into().unwrap()) & 0x7fff_ffff;
        let valid = u8::from(word < F::ORDER_U32);
        if undo {
            *rank = rank.wrapping_sub(valid);
        }
        // Every output slot is visited. No address depends on the rank.
        for (slot, target) in out.iter_mut().enumerate() {
            let select = valid & u8::from(usize::from(*rank) == slot);
            *target ^= word & 0u32.wrapping_sub(u32::from(select));
        }
        if !undo {
            *rank = rank.wrapping_add(valid);
        }
    }
}

fn draw(path: &Ladder) -> Option<[E; 2]> {
    let mut rank = 0;
    let mut samples = [0; DRAWS];
    scan(path, &mut rank, &mut samples, false);
    let enough = usize::from(rank) >= DRAWS;
    let load = |start: usize| {
        <E as BasedVectorSpace<F>>::from_basis_coefficients_fn(|j| F::from_u32(samples[start + j]))
    };
    let mut alpha = load(0);
    let beta = load(EXT_DIM);
    // Single width-two bus. Add the offset to alpha in place, copy the
    // two controls, and undo that shift before erasing the raw samples.
    alpha += beta * beta;
    let result = [alpha, beta];
    alpha -= beta * beta;
    assert!(alpha == load(0));
    scan(path, &mut rank, &mut samples, true);
    assert!(rank == 0 && samples == [0; DRAWS]);
    enough.then_some(result)
}

pub(super) fn sample(
    shape: &BatchShape,
    degree: usize,
    main: &Cap,
    values: &[F],
    prep: &Cap,
) -> Option<[E; 2]> {
    let seed = preimage(shape, degree, main, values, prep);
    let mut path = [[0; 64]; BLOCKS];
    for i in 0..BLOCKS {
        digest_xor(&seed, &mut path, i);
    }
    let pair = draw(&path);
    for i in (0..BLOCKS).rev() {
        digest_xor(&seed, &mut path, i);
    }
    assert!(path == [[0; 64]; BLOCKS]);
    pair
}

#[test]
fn rejects_exhaustion_and_preserves_order_across_digest_boundary() {
    let mut path = [[0xff; 64]; BLOCKS];
    assert!(draw(&path).is_none());
    // First accepted word at the end of block 0, last fifteen in block 1.
    path[0][..4].copy_from_slice(&0x8000_0001u32.to_be_bytes());
    for j in 0..15 {
        let at = 60 - 4 * j;
        path[1][at..at + 4].copy_from_slice(&(2 + j as u32).to_be_bytes());
    }
    let [offset, beta] = draw(&path).unwrap();
    let expected = |base: usize| {
        <E as BasedVectorSpace<F>>::from_basis_coefficients_fn(|j| F::from_usize(base + j))
    };
    assert!(beta == expected(9) && offset - beta * beta == expected(1));
    path[1][4..8].copy_from_slice(&F::ORDER_U32.to_be_bytes());
    assert!(draw(&path).is_none());
}
