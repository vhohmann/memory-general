export const DIGIT_MIN = 3;
export const DIGIT_MAX = 12;
const RECOMMENDED_START = 4;

export function clampLength(length) {
  const n = Math.round(Number(length));
  if (!Number.isFinite(n)) return RECOMMENDED_START;
  return Math.min(DIGIT_MAX, Math.max(DIGIT_MIN, n));
}

export function recommendedLength(lastLoss) {
  if (lastLoss === null || lastLoss === undefined) return RECOMMENDED_START;
  const text = String(lastLoss).trim();
  if (!text || !Number.isFinite(Number(text))) return RECOMMENDED_START;
  return clampLength(text);
}

export function generateSequence(length, random) {
  if (typeof random !== "function")
    throw new TypeError("A random function is required.");
  const size = clampLength(length);
  let sequence = "";
  for (let index = 0; index < size; index += 1) {
    const roll = Number(random());
    const digit = Number.isFinite(roll)
      ? Math.min(9, Math.max(0, Math.floor(roll * 10)))
      : 0;
    sequence += String(digit);
  }
  return sequence;
}

export function answersMatch(expected, given) {
  const compact = (value) => String(value ?? "").replace(/\s+/g, "");
  return compact(expected) === compact(given);
}
