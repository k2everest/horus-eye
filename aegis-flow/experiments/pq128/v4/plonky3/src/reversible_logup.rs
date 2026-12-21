//! Test-only field-register permutation for the single WiredAir bus.
//! Challenges and table coefficients are fixed classical controls. Neither
//! transcript sampling nor native field arithmetic is a qubit circuit.
#[path = "reversible_lookup_sampler.rs"]
mod sampler;
use super::*;
use crate::{
    Chall, E, Pcs,
    reversible_main::{Cap, public_cap},
};
use p3_batch_stark::{
    BatchProverTranscript, BatchShape, BatchVerifierTranscript,
    symbolic::get_log_num_quotient_chunks_for_domain,
};
use p3_commit::{Pcs as PcsTrait, PolynomialSpace};
use p3_field::batch_multiplicative_inverse;
use p3_lookup::LookupProtocol;

// Same automatic packing budget as ProverData::from_airs_and_degrees,
// without retaining its full Merkle tree and extended matrix.
fn packed(air: &WiredAir, cfg: &Config) -> Lookups<F> {
    let domain = <Pcs as PcsTrait<E, Chall>>::natural_domain_for_degree(cfg.pcs(), air.rows());
    let raw = Lookups::<F>::from_air::<E, _>(air);
    let gadget = LogUpGadget::new();
    let log_chunks = get_log_num_quotient_chunks_for_domain::<F, E, _, _>(
        air,
        AirLayout::from_air::<F>(air),
        domain,
        &raw,
        cfg.is_zk(),
        &gadget,
    );
    let lookups = raw.pack_same_bus_with_degree((1 << log_chunks) + 1 - cfg.is_zk(), |l| {
        gadget.constraint_degree_with_transition(l, domain.transition_degree_multiple())
    });
    assert!(
        lookups
            .iter()
            .all(|l| l.flags.is_none() && l.elements.iter().all(|e| e.len() == 2))
    );
    assert!(lookups.iter().map(|l| l.elements.len()).eq([2, 1, 1]));
    lookups
}

// Stop both native transcript drivers explicitly at the same prefix.
// The commitments are inputs to this test, never supplied by a receipt.
fn challenge_pair(
    air: &WiredAir,
    cfg: &Config,
    main: Cap,
    prep: Cap,
    lookups: &Lookups<F>,
) -> [E; 2] {
    let shape = || BatchShape {
        trace_widths: vec![GATE_WIDTH],
        public_value_counts: vec![air.public_values().len()],
        preprocessed_widths: vec![PREP_WIDTH],
        has_preprocessed_commitment: true,
        num_lookup_instances: 1,
        lookup_pow_bits: cfg.lookup_proof_of_work_bits(),
        has_randomization_commitment: true,
        ood_pow_bits: cfg.ood_proof_of_work_bits(),
    };
    let degree = [air.rows().ilog2() as usize + cfg.is_zk()];
    let sampled = sampler::sample(&shape(), degree[0], &main, &air.public_values(), &prep)
        .expect("bounded sampler exhausted");
    let gadget = LogUpGadget::new();
    let batch = std::slice::from_ref(lookups);
    let mut pc = cfg.initialise_challenger();
    let mut p = BatchProverTranscript::<_, F, E, Cap>::new(&mut pc, shape());
    p.instance_bindings(&degree);
    p.main_phase(main.clone(), &[air.public_values()]);
    p.preprocessed_phase(Some(prep.clone()));
    let (challenges, pow) = p.lookup_phase(batch, &gadget);
    p.abort();
    let mut vc = cfg.initialise_challenger();
    let mut v = BatchVerifierTranscript::<_, F, E, Cap>::new(&mut vc, shape());
    v.instance_bindings(&degree);
    v.main_phase(main, &[air.public_values()]);
    v.preprocessed_phase(Some(prep));
    let replay = v.lookup_phase(batch, &gadget, pow).unwrap();
    v.abort();
    assert!(challenges == replay && challenges.len() == 1);
    let c = &challenges[0];
    assert!(c.len() == 6 && c[..2] == c[2..4] && c[..2] == c[4..]);
    assert!(sampled == [c[0], c[1]], "bounded sampler mismatch");
    sampled
}

// For public ID i, the reciprocal on a Boolean bit b is u_i + b*v_i.
// Always compute both candidates. A pole invalidates this particular
// lowering even if the corresponding bit never occurred in the trace.
fn coefficients(wires: usize, [offset, beta]: [E; 2]) -> Option<Vec<[E; 2]>> {
    let mut table = Vec::with_capacity(wires);
    for first in (0..wires).step_by(4096) {
        let mut den = Vec::new();
        for i in first..(first + 4096).min(wires) {
            let d = offset - beta * F::from_usize(i);
            if d == E::ZERO || d == E::ONE {
                return None;
            }
            den.extend([d, d - E::ONE]);
        }
        let inv = batch_multiplicative_inverse(&den);
        table.extend(inv.chunks_exact(2).map(|v| [v[0], v[1] - v[0]]));
    }
    Some(table)
}

struct Sweep<'a> {
    air: &'a WiredAir,
    trace: &'a RowMajorMatrix<F>,
    table: &'a [[E; 2]],
}
impl Sweep<'_> {
    // Elementary operation at this level: add a function of unchanged
    // controls to a field register. Its inverse subtracts the same value.
    // All indexing and branch decisions depend only on public instructions.
    fn step(&self, i: usize, row: &mut [E], carry: &mut E, undo: bool) {
        let c = self.air.program_row(i);
        let a = self.trace.values[2 * i];
        let b = self.trace.values[2 * i + 1];
        let active = c[..4].iter().sum::<u32>() == 1;
        let bit = match &c[..4] {
            [1, 0, 0, 0] => a * b,
            [0, 1, 0, 0] => a + b - (a * b).double(),
            [0, 0, 1, 0] => F::ONE - a,
            [0, 0, 0, 1] => F::ZERO,
            [0, 0, 0, 0] => a,
            _ => unreachable!(),
        };
        let eval = |id: u32, x: F| {
            let [u, v] = self.table[id as usize];
            u + v * x
        };
        // Lookup 0 combines a and b. Lookup 1 reads the derived gate
        // output. Lookup 2 supplies the table value with negative weight.
        let supply = eval(c[6], bit) * F::from_u32(c[7]);
        if undo {
            *carry -= row[3];
            *carry -= row[2];
            *carry -= row[1];
            row[3] += supply;
            if active {
                row[2] -= eval(c[6], bit);
                row[1] -= eval(c[5], b);
                row[1] -= eval(c[4], a);
            }
            row[0] -= *carry;
        } else {
            row[0] += *carry;
            if active {
                row[1] += eval(c[4], a);
                row[1] += eval(c[5], b);
                row[2] += eval(c[6], bit);
            }
            row[3] -= supply;
            *carry += row[1];
            *carry += row[2];
            *carry += row[3];
        }
    }
    fn apply(&self, out: &mut [E], carry: &mut E, undo: bool) {
        assert_eq!(out.len(), 4 * self.air.rows());
        let rows = out.chunks_exact_mut(4).enumerate();
        if undo {
            for (i, row) in rows.rev() {
                self.step(i, row, carry, true);
            }
        } else {
            for (i, row) in rows {
                self.step(i, row, carry, false);
            }
        }
    }
}

pub(super) fn round_trip(air: &WiredAir, trace: &RowMajorMatrix<F>, main: Cap, small: bool) {
    assert!(trace.width == GATE_WIDTH && trace.values.len() == air.rows() * GATE_WIDTH);
    assert!(trace.values.iter().all(|&x| x == F::ZERO || x == F::ONE));
    let cfg = config();
    let prep = <WiredAir as BaseAir<F>>::preprocessed_trace(air);
    let digest =
        std::array::from_fn(|i| air.program.public_digest_words[i / 2].to_be_bytes()[i % 2]);
    let cap = public_cap(prep.as_ref().unwrap(), &digest);
    let lookups = packed(air, &cfg);
    if small {
        let data = ProverData::<Config>::from_airs_and_degrees(
            &preprocessing_config(air),
            std::slice::from_ref(air),
            &[air.rows().ilog2() as usize + cfg.is_zk()],
        )
        .unwrap();
        assert!(data.common.preprocessed.unwrap().commitment == cap);
        assert!(
            data.common.lookups[0]
                .iter()
                .map(|l| l.elements.len())
                .eq([2, 1, 1])
        );
    }
    let pair = challenge_pair(air, &cfg, main, cap, &lookups);
    let table = coefficients(air.program.wire_count, pair).expect("LogUp coefficient pole");
    let (reference, terminal) = LogUpGadget::new().generate_permutation(
        trace,
        &prep,
        &air.public_values(),
        &lookups,
        &pair.repeat(lookups.len()),
    );
    let sweep = Sweep {
        air,
        trace,
        table: &table,
    };
    let mut out = E::zero_vec(air.rows() * 4);
    let mut carry = E::ZERO;
    sweep.apply(&mut out, &mut carry, false);
    assert!(
        reference.width == 4 && reference.values == out,
        "LogUp trace mismatch"
    );
    assert!(terminal.unwrap().0 == carry && carry == E::ZERO);
    sweep.apply(&mut out, &mut carry, true);
    assert!(
        carry == E::ZERO && out.iter().all(|&x| x == E::ZERO),
        "dirty LogUp registers"
    );
    if small {
        for (i, v) in out.iter_mut().enumerate() {
            *v = E::from_usize(i + 1);
        }
        let before = out.clone();
        carry = E::TWO;
        sweep.apply(&mut out, &mut carry, false);
        sweep.apply(&mut out, &mut carry, true);
        assert!(carry == E::TWO && out == before);
    }
    println!(
        "AEGIS_LOGUP_ROUND_TRIP_OK rows={} width=4 native_transcript_prefix=true",
        air.rows()
    );
}

#[test]
fn matches_native_permutation_and_restores_dirty_registers() {
    let air = WiredAir::new(PublicProgram::from_parts(
        vec![
            Gate {
                op: 1,
                a: 2,
                b: 3,
                z: 4,
            },
            Gate {
                op: 2,
                a: 4,
                b: 0,
                z: 5,
            },
            Gate {
                op: 3,
                a: 5,
                b: 0,
                z: 6,
            },
            Gate {
                op: 4,
                a: 6,
                b: 0,
                z: 0,
            },
        ],
        7,
    ));
    let trace = air.trace(&[0, 1, 1, 1, 1, 1, 0]).unwrap();
    let main = crate::reversible_main::round_trip(&trace, true);
    round_trip(&air, &trace, main, true);
}

#[test]
fn rejects_poles_for_either_boolean_branch() {
    for offset in [E::ZERO, E::ONE, E::from_u32(7), E::from_u32(8)] {
        assert!(coefficients(2, [offset, E::from_u32(7)]).is_none());
    }
}
