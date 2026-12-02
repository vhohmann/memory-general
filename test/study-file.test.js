import assert from "node:assert/strict";
import test from "node:test";
import { attachmentRejection, attachmentText } from "../static/study-file.js";

test("reads a text or markdown file inside the size limit", () => {
  assert.equal(attachmentRejection("notes.txt", 12, "hello there"), "");
  assert.equal(attachmentRejection("Notes.MD", 12, "hello there"), "");
  assert.equal(attachmentRejection("a.txt", 1_000_000, "hello there"), "");
  assert.equal(attachmentRejection("a.txt", 100_000, "a".repeat(100_000)), "");
});

test("rejects the wrong kind of file before it can replace the study box", () => {
  assert.equal(attachmentRejection("slides.pdf", 12, "hello there"), "badType");
  assert.equal(attachmentRejection("notes", 12, "hello there"), "badType");
  assert.equal(
    attachmentRejection("a.txt", 1_000_001, "hello there"),
    "tooBig"
  );
  assert.equal(attachmentRejection("a.txt", 4, "a\0b"), "binary");
  assert.equal(attachmentRejection("a.txt", 3, " \n\t"), "empty");
  assert.equal(
    attachmentRejection("a.txt", 100_001, "a".repeat(100_001)),
    "tooLong"
  );
});

test("strips a leading byte order mark", () => {
  assert.equal(attachmentText("\uFEFFhello"), "hello");
  assert.equal(attachmentRejection("a.txt", 6, "\uFEFFhello"), "");
});
