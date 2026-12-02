import test from "node:test";
import assert from "node:assert/strict";
import {
  answersMatch,
  countdownProgress,
  countdownSeconds,
  generateSequence,
  MEMORIZE_SECONDS,
  recommendedLength,
} from "../static/digit-span.js";

test("digit sequence length follows the injected random function", () => {
  let calls = 0;
  const sequence = generateSequence(5, () => {
    calls += 1;
    return 0.42;
  });
  assert.equal(calls, 5);
  assert.equal(sequence, "44444");
  assert.equal(generateSequence(2, () => 0).length, 3);
  assert.equal(generateSequence(50, () => 0).length, 12);
  assert.equal(
    generateSequence(50, () => 0),
    "0".repeat(12)
  );
});

test("recommended digit length uses the last loss inside 3..12", () => {
  assert.equal(recommendedLength(null), 4);
  assert.equal(recommendedLength(undefined), 4);
  assert.equal(recommendedLength(""), 4);
  assert.equal(recommendedLength("nope"), 4);
  assert.equal(recommendedLength(6), 6);
  assert.equal(recommendedLength("9"), 9);
  assert.equal(recommendedLength(1), 3);
  assert.equal(recommendedLength(30), 12);
});

test("digit answers match when spaces are ignored", () => {
  assert.equal(answersMatch("12345", "12345"), true);
  assert.equal(answersMatch("12345", "1 2 3 4 5"), true);
  assert.equal(answersMatch("12345", " 12345 "), true);
  assert.equal(answersMatch("12 34", "1234"), true);
  assert.equal(answersMatch("12345", "12346"), false);
  assert.equal(answersMatch("12345", ""), false);
  assert.equal(answersMatch("12-34", "1234"), false);
});

test("the memorization clock counts down whole seconds and stops at zero", () => {
  assert.equal(MEMORIZE_SECONDS, 10);
  assert.equal(countdownSeconds(0), 10);
  assert.equal(countdownSeconds(999), 10);
  assert.equal(countdownSeconds(1_000), 9);
  assert.equal(countdownSeconds(5_500), 5);
  assert.equal(countdownSeconds(9_501), 1);
  assert.equal(countdownSeconds(10_000), 0);
  assert.equal(countdownSeconds(60_000), 0);
  assert.equal(countdownSeconds(-5), 10);
  assert.equal(countdownSeconds(Number.NaN), 10);
  assert.equal(countdownSeconds(1_000, 3), 2);
});

test("the memorization progress bar shrinks from full to empty", () => {
  assert.equal(countdownProgress(0), 1);
  assert.ok(countdownProgress(999) > 0.9);
  assert.ok(Math.abs(countdownProgress(5_000) - 0.5) < Number.EPSILON * 8);
  assert.equal(countdownProgress(10_000), 0);
  assert.equal(countdownProgress(20_000), 0);
  assert.equal(countdownProgress(-100), 1);
  assert.equal(countdownProgress(1_000, 0), 0);
  assert.equal(countdownProgress(Number.NaN), 1);
});
