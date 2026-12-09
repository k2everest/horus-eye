# Native fixed-shape MMCS experiment

A test-only observer wraps the exact Aegis SHA-512 word hasher. It compares
the commitments and openings to the uninstrumented MMCS with the same
synthetic RNG seed. It traverses 64 queries across four matrices (64, 64,
32, 16 rows), with odd and even widths, cap height 3 and 16 salt elements.
It checks each invoked hash independently, authenticates the serialized
salted groups through the observed digest DAG to the selected cap, and
checks repeated short-matrix coordinates across different global queries.

The native SerializingHasher uses RawDataSerializable::into_u64_stream:
four-byte field encodings may be packed into a single u64 and the final
word is zero padded. Hence variable-length input injectivity cannot be
assumed. At fixed verifier-owned shape, group order and widths are
necessary to interpret the input. The test exercises the actual upstream
serializer, not an independent proof of its injectivity.

No private financial witness is instrumented; the observer exists only
in cfg(test). No change to release parameters, hashes, or proof format.
The 64-query fixture checks concrete invocations, not arbitrary shape,
all adversarial openings, extension-MMCS or multi-opening coherent
extraction. The quantum CPB lemma remains conditional on collapsing
hashes at the actual lengths and on admissible coherent reductions.
No RBR knowledge or QROM theorem is claimed. HOLD_NO_GO.

Reference: https://eprint.iacr.org/2025/947
