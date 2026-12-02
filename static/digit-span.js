export const DIGIT_MIN = 3;
export const DIGIT_MAX = 12;
export const MEMORIZE_SECONDS = 10;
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

/* Whole seconds left on the memorization clock. Counts down from the total
   (shown during the first second) and reaches 0 exactly when time is up. */
export function countdownSeconds(elapsedMs, totalSeconds = MEMORIZE_SECONDS) {
  const total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const elapsed = Number(elapsedMs);
  if (!Number.isFinite(elapsed) || elapsed <= 0) return total;
  const remainingMs = total * 1_000 - elapsed;
  if (remainingMs <= 0) return 0;
  return Math.min(total, Math.ceil(remainingMs / 1_000));
}

/* Fraction of the memorization time left, from 1 (start) to 0 (time up). */
export function countdownProgress(elapsedMs, totalSeconds = MEMORIZE_SECONDS) {
  const total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (!total) return 0;
  const elapsed = Number(elapsedMs);
  if (!Number.isFinite(elapsed) || elapsed <= 0) return 1;
  return Math.max(0, Math.min(1, (total * 1_000 - elapsed) / (total * 1_000)));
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
