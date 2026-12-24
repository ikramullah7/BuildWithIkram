import test from "node:test";
import assert from "node:assert/strict";
import {
  parseQuestions,
  parseChallenges,
  formatQuestions,
  formatChallenges,
} from "../../src/lib/learning/title-content";
const bank =
  Array.from(
    { length: 15 },
    (_, i) =>
      `Q${i + 1}. Question ${i + 1}?\n${[8, 12].includes(i) ? "Select all that apply.\n" : ""}- ${[8, 12].includes(i) ? "[ ] " : ""}A. First\n- ${[8, 12].includes(i) ? "[ ] " : ""}B. Second\n- C. Third\n- D. Fourth`,
  ).join("\n") +
  "\n2. MCQ answers and explanations\nQuestion\tAnswer\tExplanation\n" +
  Array.from(
    { length: 15 },
    (_, i) =>
      `${i + 1}\t${i === 8 ? "A, C" : i === 12 ? "B, D" : "B"}\tExplanation ${i + 1}.`,
  ).join("\n");
test("Q headings, bullet/checkbox options and separate numbered answer table import all 15 questions", () => {
  const q = parseQuestions(bank);
  assert.equal(q.length, 15);
  assert.deepEqual(q[8].correct_indices, [0, 2]);
  assert.deepEqual(q[12].correct_indices, [1, 3]);
  assert.equal(q[14].explanation, "Explanation 15.");
  assert.deepEqual(parseQuestions(formatQuestions(q)), q);
});
test("Markdown answer tables are accepted; incomplete, duplicate and unknown keys are rejected", () => {
  const raw =
    "Q1. First?\n- A. Yes\n- B. No\nMCQ answers and explanations\n| Question | Answer | Explanation |\n| --- | --- | --- |\n| 1 | A | Because. |";
  assert.equal(parseQuestions(raw)[0].explanation, "Because.");
  for (const bad of [
    bank.replace("9\tA, C", "9\tA, H"),
    bank.replace("15\tB\tExplanation 15.", ""),
    bank + "\n1 B Duplicate.",
    bank + "\n16 B Unknown.",
  ])
    assert.throws(() => parseQuestions(bad));
});
test("numbered challenges preserve complete scenario, requirements, structures and multiline solutions", () => {
  const raw = Array.from(
    { length: 4 },
    (_, i) =>
      `Challenge ${i + 1}: Task ${i + 1}\nDifficulty: EasyScenario\n\nYour scenario.\nRequirements\n- Do the task.\nExpected structure\nscripts/\nnotes.txt\nSolution\nmkdir scripts\ntouch notes.txt\nExpected result: files exist.`,
  ).join("\n");
  const c = parseChallenges(raw);
  assert.equal(c.length, 4);
  assert.match(c[0].instructions!, /Requirements\n- Do the task/);
  assert.match(c[3].instructions!, /Expected structure\nscripts\/\nnotes.txt/);
  assert.match(c[2].solution, /Expected result/);
  assert.deepEqual(parseChallenges(formatChallenges(c)), c);
});

test("instruction paragraphs and fenced structural words roundtrip intact", () => {
  const raw =
    "Challenge 1: Task\nFirst paragraph.\n\nSecond paragraph.\n```text\nChallenge: literal\nSolution\n```\nSolution\nActual answer.";
  const c = parseChallenges(raw);
  assert.equal(c.length, 1);
  assert.equal(
    c[0].instructions,
    "First paragraph.\n\nSecond paragraph.\n```text\nChallenge: literal\nSolution\n```",
  );
  assert.equal(c[0].solution, "Actual answer.");
  assert.deepEqual(parseChallenges(formatChallenges(c)), c);
});

test("expected outcomes are taken only from visible unfenced instructions", () => {
  const raw =
    "Challenge 1: Task\n```text\nExpected outcomes:\nLiteral code\n```\nRequirements\n- Do it.\nSolution\nExpected result: hidden solution detail.";
  assert.equal(parseChallenges(raw)[0].expected_outcomes, undefined);
  const visible =
    "Challenge 1: Task\nRequirements\n- Do it.\nExpected outcomes:\nA visible result.\nSolution\nHidden steps.";
  assert.equal(
    parseChallenges(visible)[0].expected_outcomes,
    "A visible result.",
  );
});
