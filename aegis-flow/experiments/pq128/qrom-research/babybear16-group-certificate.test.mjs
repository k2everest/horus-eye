import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyBabyBear16GroupCertificate} from './babybear16-group-certificate.mjs';

test('E16 certificate proves the full order of the pinned generator', () => {
  const report = verifyBabyBear16GroupCertificate();
  assert.equal(report.primitive_generator_verified, true);
  assert.equal(report.prime_certificates_checked, 83);
  assert.equal(report.group_prime_factors_checked, 17);
  assert.equal(report.pq128_demonstrated, false);
});

test('incomplete factorizations and changed generators are rejected', () => {
  const certificate = JSON.parse(readFileSync(
    new URL('./babybear16-group-certificate.json', import.meta.url)));
  const incomplete = structuredClone(certificate);
  incomplete.group_prime_factorization.pop();
  assert.throws(() => verifyBabyBear16GroupCertificate(incomplete), TypeError);
  const wrongGenerator = structuredClone(certificate);
  wrongGenerator.primitive_generator.coordinates[0] = 1;
  assert.throws(() => verifyBabyBear16GroupCertificate(wrongGenerator), TypeError);
});
