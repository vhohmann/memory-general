export const COLOR_TILE_COUNT = 9;
export const COLOR_MIN = 2;
export const COLOR_MAX = 12;
export const COLOR_FLASH_MS = 400;
export const COLOR_GAP_MS = 170;
const RECOMMENDED_START = 3;

export function clampSequenceLength(length) {
  const n = Math.round(Number(length));
  if (!Number.isFinite(n)) return RECOMMENDED_START;
  return Math.min(COLOR_MAX, Math.max(COLOR_MIN, n));
}

export function recommendedSequenceLength(lastLoss) {
  if (lastLoss === null || lastLoss === undefined) return RECOMMENDED_START;
  const text = String(lastLoss).trim();
  if (!text || !Number.isFinite(Number(text))) return RECOMMENDED_START;
  return clampSequenceLength(text);
}

/* Each item is a tile index from 0 to COLOR_TILE_COUNT - 1. */
function tileFromRandom(random) {
  const roll = Number(random());
  return Number.isFinite(roll)
    ? Math.min(
        COLOR_TILE_COUNT - 1,
        Math.max(0, Math.floor(roll * COLOR_TILE_COUNT))
      )
    : 0;
}

export function generateColorSequence(length, random) {
  if (typeof random !== "function")
    throw new TypeError("A random function is required.");
  const size = clampSequenceLength(length);
  const sequence = [];
  for (let index = 0; index < size; index += 1)
    sequence.push(tileFromRandom(random));
  return sequence;
}

/* Passing a round grows the same order by one tile; the earlier steps stay
   exactly where they were. Returns a new array (does not mutate the input). */
export function extendColorSequence(sequence, random) {
  if (typeof random !== "function")
    throw new TypeError("A random function is required.");
  const tiles = Array.isArray(sequence) ? sequence : [];
  return [...tiles, tileFromRandom(random)];
}

/* Answers are compared by position: a correct set in the wrong order fails. */
export function sequencesMatch(expected, given) {
  const wanted = Array.isArray(expected) ? expected : [];
  const answer = Array.isArray(given) ? given : [];
  if (wanted.length !== answer.length) return false;
  return wanted.every((tile, index) => Number(tile) === Number(answer[index]));
}

export function sequenceLabel(sequence) {
  return (Array.isArray(sequence) ? sequence : [])
    .map((tile) => String(Number(tile) + 1))
    .join(" ");
}
