import test from "node:test";
import assert from "node:assert/strict";
import {
  clampSequenceLength,
  COLOR_FLASH_MS,
  COLOR_MAX,
  COLOR_MIN,
  COLOR_TILE_COUNT,
  extendColorSequence,
  generateColorSequence,
  recommendedSequenceLength,
  sequenceLabel,
  sequencesMatch,
} from "../static/color-sequence.js";

test("a color sequence follows the injected random function and the nine tiles", () => {
  let calls = 0;
  const sequence = generateColorSequence(9, () => {
    calls += 1;
    return 0.99;
  });
  assert.equal(calls, 9);
  assert.deepEqual(sequence, [8, 8, 8, 8, 8, 8, 8, 8, 8]);
  assert.deepEqual(
    generateColorSequence(4, () => 0),
    [0, 0, 0, 0]
  );
  assert.deepEqual(
    generateColorSequence(3, () => 0.2),
    [1, 1, 1]
  );
  assert.equal(generateColorSequence(50, () => 0).length, COLOR_MAX);
  assert.equal(generateColorSequence(50, () => 0)[0], 0);
  assert.equal(COLOR_TILE_COUNT, 9);
  assert.equal(COLOR_FLASH_MS, 400);
});

test("starting lengths clamp to 2..12 and fall back to 3", () => {
  assert.equal(COLOR_MIN, 2);
  assert.equal(clampSequenceLength(0), COLOR_MIN);
  assert.equal(clampSequenceLength(1), COLOR_MIN);
  assert.equal(clampSequenceLength(6), 6);
  assert.equal(clampSequenceLength(99), COLOR_MAX);
  assert.equal(clampSequenceLength("nope"), 3);
  assert.equal(recommendedSequenceLength(null), 3);
  assert.equal(recommendedSequenceLength(""), 3);
  assert.equal(recommendedSequenceLength("wrong"), 3);
  assert.equal(recommendedSequenceLength(5), 5);
  assert.equal(recommendedSequenceLength("8"), 8);
  assert.equal(recommendedSequenceLength(30), COLOR_MAX);
});

test("color answers must match the exact order and length", () => {
  assert.equal(sequencesMatch([0, 2, 8], [0, 2, 8]), true);
  assert.equal(sequencesMatch([0, 2, 8], [8, 2, 0]), false);
  assert.equal(sequencesMatch([0, 2, 8], [0, 2]), false);
  assert.equal(sequencesMatch([0, 2, 8], [0, 2, 8, 1]), false);
  assert.equal(sequencesMatch([1, 1, 4], ["1", "1", "4"]), true);
  assert.equal(sequencesMatch([], []), true);
  assert.equal(sequenceLabel([0, 8, 2]), "1 9 3");
});

test("a passed round extends the same order by one tile", () => {
  const original = [1, 7, 0, 4];
  const grown = extendColorSequence(original, () => 0.99);
  assert.deepEqual(grown, [1, 7, 0, 4, 8]);
  assert.deepEqual(original, [1, 7, 0, 4], "input sequence is not mutated");
  assert.equal(grown.length, original.length + 1);
  assert.deepEqual(
    extendColorSequence(grown, () => 0),
    [1, 7, 0, 4, 8, 0]
  );
  assert.deepEqual(
    extendColorSequence([], () => 0.2),
    [1]
  );
  assert.throws(
    () => extendColorSequence(original, "not a function"),
    /random function is required/
  );
});
