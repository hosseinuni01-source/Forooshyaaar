import assert from "node:assert/strict";
import { test } from "node:test";

import {
  bigIntToString,
  bigIntToStringOrNull,
  formatToman,
  parseTomanBigInt,
  serializeBigInts,
} from "./money";

test("parseTomanBigInt parses plain digit strings", () => {
  assert.equal(parseTomanBigInt("125000"), 125000n);
});

test("parseTomanBigInt parses Persian and Arabic digits", () => {
  assert.equal(parseTomanBigInt("۱۲۵۰"), 1250n);
  assert.equal(parseTomanBigInt("١٢٣"), 123n);
});

test("parseTomanBigInt strips separators (commas, spaces, Arabic marks)", () => {
  assert.equal(parseTomanBigInt("1,250,000"), 1250000n);
  assert.equal(parseTomanBigInt("1 250 000"), 1250000n);
});

test("parseTomanBigInt accepts safe integer numbers", () => {
  assert.equal(parseTomanBigInt(125000), 125000n);
  assert.equal(parseTomanBigInt(9007199254740991), 9007199254740991n);
});

test("parseTomanBigInt rejects non-integer and unsafe numbers", () => {
  assert.throws(() => parseTomanBigInt(12.5), RangeError);
  assert.throws(() => parseTomanBigInt(1e16), RangeError);
});

test("parseTomanBigInt rejects invalid characters", () => {
  assert.throws(() => parseTomanBigInt("12.5"), RangeError);
  assert.throws(() => parseTomanBigInt("abc"), RangeError);
  assert.throws(() => parseTomanBigInt("12-34"), RangeError);
  assert.throws(() => parseTomanBigInt(""), RangeError);
});

test("parseTomanBigInt enforces negative and zero rules", () => {
  assert.throws(() => parseTomanBigInt("-500"), RangeError);
  assert.equal(parseTomanBigInt("-500", { allowNegative: true }), -500n);
  assert.throws(() => parseTomanBigInt(0, { allowZero: false }), RangeError);
  assert.equal(parseTomanBigInt(0), 0n);
});

test("parseTomanBigInt rejects unsupported types", () => {
  assert.throws(() => parseTomanBigInt(true), TypeError);
  assert.throws(() => parseTomanBigInt(null), TypeError);
  assert.throws(() => parseTomanBigInt(undefined), TypeError);
});

test("bigIntToString helpers convert correctly", () => {
  assert.equal(bigIntToString(42n), "42");
  assert.equal(bigIntToStringOrNull(null), null);
  assert.equal(bigIntToStringOrNull(42n), "42");
});

test("serializeBigInts converts BigInt values deeply", () => {
  const input = { a: 1n, b: [{ c: 2n }], d: "x", e: [3n, 4n] };
  const output = serializeBigInts(input);

  assert.deepEqual(output, { a: "1", b: [{ c: "2" }], d: "x", e: ["3", "4"] });
});

test("formatToman renders a Persian label and falls back to zero", () => {
  assert.ok(formatToman(1500n).endsWith("تومان"));
  assert.ok(formatToman("abc").startsWith("۰"));
});
