export function attachmentText(text) {
  return String(text ?? "").replace(/^\uFEFF/, "");
}

export function attachmentRejection(name, size, text) {
  const match = /\.([^.]+)$/.exec(String(name || ""));
  const extension = match ? match[1].toLowerCase() : "";
  if (extension !== "txt" && extension !== "md") return "badType";
  if (!Number.isFinite(Number(size)) || Number(size) > 1_000_000)
    return "tooBig";
  const decoded = attachmentText(text);
  if (decoded.includes("\0")) return "binary";
  const trimmed = decoded.trim();
  if (!trimmed) return "empty";
  if (trimmed.length > 100_000) return "tooLong";
  return "";
}
