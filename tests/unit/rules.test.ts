import { test } from "node:test";
import assert from "node:assert/strict";
import {
  progress,
  validateQuiz,
  videoId,
  hasPrerequisiteCycle,
} from "../../src/lib/learning/rules";

test("progress uses required lessons only and handles empty courses", () => {
  assert.deepEqual(progress([]), { completed: 0, total: 0, percentage: 0 });
  assert.deepEqual(
    progress([
      { required: true, completed: true },
      { required: true, completed: false },
      { required: true, completed: false },
      { required: false, completed: true },
    ]),
    { completed: 1, total: 3, percentage: 33 },
  );
  assert.equal(progress([{ required: true, completed: true }]).percentage, 100);
});
test("quiz threshold and topic minima use exact integer boundaries", () => {
  assert.equal(validateQuiz(10, 8, { installation: 3, files: 7 }), null);
  assert.equal(validateQuiz(1, 1, {}), null);
  assert.equal(validateQuiz(50, 50, {}), null);
  for (const [count, required] of [
    [0, 0],
    [51, 8],
    [10, 0],
    [10, 11],
    [10, 7.5],
  ])
    assert.ok(validateQuiz(count, required, {}));
  assert.ok(validateQuiz(10, 8, { files: -1 }));
  assert.ok(validateQuiz(10, 8, { files: 2.5 }));
  assert.ok(validateQuiz(10, 8, { files: 11 }));
});
test("video parser accepts constrained references and rejects unsafe hosts and schemes", () => {
  assert.equal(videoId("abcdefghijk"), "abcdefghijk");
  assert.equal(
    videoId("https://www.youtube.com/watch?v=abcdefghijk"),
    "abcdefghijk",
  );
  assert.equal(videoId("https://youtu.be/abcdefghijk"), "abcdefghijk");
  for (const value of [
    "javascript:alert(1)",
    "http://youtu.be/abcdefghijk",
    "https://youtube.com.attacker.test/watch?v=abcdefghijk",
    "https://user@youtube.com/watch?v=abcdefghijk",
    "https://youtu.be/too-short",
    "https://youtu.be/abcdefghijk/extra",
    "https://youtube.com:444/watch?v=abcdefghijk",
  ])
    assert.equal(videoId(value), null);
});
test("prerequisite graph catches self, indirect and disconnected cycles", () => {
  assert.equal(hasPrerequisiteCycle([]), false);
  assert.equal(
    hasPrerequisiteCycle([
      ["b", "a"],
      ["c", "b"],
      ["d", "a"],
    ]),
    false,
  );
  assert.equal(hasPrerequisiteCycle([["a", "a"]]), true);
  assert.equal(
    hasPrerequisiteCycle([
      ["a", "b"],
      ["b", "c"],
      ["c", "a"],
    ]),
    true,
  );
  assert.equal(
    hasPrerequisiteCycle([
      ["x", "y"],
      ["a", "b"],
      ["b", "a"],
    ]),
    true,
  );
});
