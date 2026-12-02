const STOP_WORDS = new Set(
  `a o e ou de da do das dos em no na nos nas um uma uns umas que se por pelo pela pelos pelas com sem sob sobre ao aos à às é são foi foram ser está estão como mais muito já também quando onde seu sua seus suas este esta isso esse essa aquele aquela entre após antes durante lhe lhes me te nos vos ele ela eles elas não sim nem mas porém contudo portanto assim então apenas só somente cada todo toda todos todas outro outra outros outras mesmo mesma pode podem deve devem ter tem têm the an and or of to in on for with without is are was were be been being this that these those`.split(
    " "
  )
);
const NEGATIONS = new Set([
  "nao",
  "nunca",
  "jamais",
  "nem",
  "nenhum",
  "nenhuma",
  "not",
  "none",
  "never",
  "neither",
  "without",
  "sem",
]);
const NUMBER_RE = /[-+]?\d+(?:[.,]\d+)?/g;

export function normalize(value = "") {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[−–]/g, "-")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9_+\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compactNormalize(value = "") {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function words(value, contentOnly = false) {
  const normalized = normalize(value);
  if (!normalized) return [];
  return normalized
    .split(" ")
    .filter(
      (token) => !contentOnly || (token.length > 2 && !STOP_WORDS.has(token))
    );
}

export function levenshtein(left, right) {
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      current.push(
        Math.min(
          previous[j] + 1,
          current[j - 1] + 1,
          previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
        )
      );
    }
    previous = current;
  }
  return previous[right.length];
}

export function stringSimilarity(left, right) {
  if (left === right) return 1;
  if (!left.length || !right.length) return 0;
  return 1 - levenshtein(left, right) / Math.max(left.length, right.length);
}

export function isTolerableTypo(answer, reference) {
  const answerNorm = normalize(answer);
  const referenceNorm = normalize(reference);
  if (answerNorm === referenceNorm) return true;
  if (referenceNorm.length < 4 || answerNorm.length < 4) return false;
  if (referenceNorm.includes(" ") || answerNorm.includes(" ")) {
    const length = referenceNorm.length;
    return (
      length >= 8 &&
      Math.abs(answerNorm.length - length) <= 2 &&
      levenshtein(answerNorm, referenceNorm) <=
        Math.max(1, Math.floor(length * 0.1)) &&
      stringSimilarity(answerNorm, referenceNorm) >= 0.9
    );
  }
  const allowed = referenceNorm.length >= 12 ? 2 : 1;
  return levenshtein(answerNorm, referenceNorm) <= allowed;
}

function sortedCounts(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts.entries()].sort(([left], [right]) =>
    left.localeCompare(right)
  );
}

export function numbers(value) {
  const normalized = String(value ?? "")
    .normalize("NFKD")
    .replace(/[−–]/g, "-");
  return (normalized.match(NUMBER_RE) || []).map((number) =>
    number.replace(",", ".")
  );
}

export function negations(value) {
  return words(value).filter((word) => NEGATIONS.has(word));
}

export function criticalValuesMatch(answer, reference) {
  return (
    JSON.stringify(sortedCounts(numbers(answer))) ===
      JSON.stringify(sortedCounts(numbers(reference))) &&
    JSON.stringify(sortedCounts(negations(answer))) ===
      JSON.stringify(sortedCounts(negations(reference)))
  );
}

export function lexicalSimilarity(left, right) {
  const leftTokens = new Set(words(left, true));
  const rightTokens = new Set(words(right, true));
  if (!leftTokens.size || !rightTokens.size) return 0;
  const intersection = [...leftTokens].filter((token) =>
    rightTokens.has(token)
  ).length;
  const union = new Set([...leftTokens, ...rightTokens]).size;
  return intersection / union;
}

export function promptsAreDuplicates(left, right) {
  const leftNorm = normalize(left);
  const rightNorm = normalize(right);
  if (leftNorm === rightNorm) return true;
  if (Math.min(leftNorm.length, rightNorm.length) < 25) return false;
  return stringSimilarity(leftNorm, rightNorm) >= 0.9;
}

export function cosineSimilarity(left, right) {
  if (!left?.length || !right?.length || left.length !== right.length) return 0;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] ** 2;
    rightNorm += right[index] ** 2;
  }
  if (!leftNorm || !rightNorm) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}
