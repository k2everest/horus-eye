import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {power, verifyGroupFactorization} from './babybear12-field-certificate.mjs';

const P = 2013265921n;
const DEGREE = 16;
const ORDER = P ** BigInt(DEGREE) - 1n;
const GENERATOR = [5, 1, ...Array(14).fill(0)];
const ONE = [1n, ...Array(14).fill(0n), 0n];

function multiply(a, b) {
  const coefficients = Array(2 * DEGREE - 1).fill(0n);
  for (let i = 0; i < DEGREE; i++)
    for (let j = 0; j < DEGREE; j++)
      coefficients[i + j] += a[i] * b[j];
  for (let i = DEGREE; i < coefficients.length; i++)
    coefficients[i - DEGREE] += 11n * coefficients[i];
  return coefficients.slice(0, DEGREE).map(value => value % P);
}

function fieldPower(base, exponent) {
  let result = ONE;
  for (; exponent > 0n; exponent >>= 1n, base = multiply(base, base))
    if (exponent & 1n) result = multiply(result, base);
  return result;
}

const isOne = coefficients => coefficients.every((value, i) => value === ONE[i]);

export function verifyBabyBear16GroupCertificate(certificate =
  JSON.parse(readFileSync(new URL('./babybear16-group-certificate.json', import.meta.url), 'utf8'))) {
  const coordinates = certificate?.primitive_generator?.coordinates;
  if (certificate?.schema !== 'AEGIS_BABYBEAR16_GROUP_CERTIFICATE_V1' ||
      certificate.prime !== String(P) || certificate.degree !== DEGREE ||
      certificate.nonresidue !== 11 || certificate.modulus !== 'x^16-11' ||
      certificate.group_order !== String(ORDER) ||
      !Array.isArray(coordinates) || coordinates.length !== DEGREE ||
      GENERATOR.some((value, i) => !Object.hasOwn(coordinates, i) || value !== coordinates[i]))
    throw new TypeError('INVALID_BABYBEAR16_GROUP_CERTIFICATE');

  const {nodes, groupFactors} = verifyGroupFactorization(
    certificate.prime_certificates, certificate.group_prime_factorization, ORDER, ORDER);
  // Binomial irreducibility: ord(11) contains all the 2-power in p-1.
  // The sole prime dividing 16 is 2, and p = 1 mod 4.
  if (P % 4n !== 1n || power(11n, (P - 1n) / 2n, P) !== P - 1n)
    throw new Error('INVALID_BABYBEAR16_BINOMIAL');
  const generator = GENERATOR.map(BigInt);
  const properExponents = groupFactors.map(([prime]) => ORDER / prime);
  if (!isOne(fieldPower(generator, ORDER)) ||
      properExponents.some(exponent => isOne(fieldPower(generator, exponent))))
    throw new Error('INVALID_BABYBEAR16_GENERATOR_ORDER');
  return {
    primitive_generator_verified: true,
    prime_certificates_checked: nodes.length,
    group_prime_factors_checked: groupFactors.length,
    pq128_demonstrated: false,
    // MSB-first exponents for the independent patched Rust arithmetic check.
    order_exponent: ORDER.toString(2),
    proper_order_exponents: properExponents.map(exponent => exponent.toString(2)),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(verifyBabyBear16GroupCertificate()));
