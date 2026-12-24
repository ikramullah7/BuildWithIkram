import test from "node:test";
import assert from "node:assert/strict";
import {
  parseQuestions,
  parseChallenges,
  formatQuestions,
  formatChallenges,
  youtubeUrl,
} from "../../src/lib/learning/title-content";
const quiz =
  "Question: Which command?\nA. pwd\nB. ls\nCorrect answer: A\n\n2. Next question?\nA) Yes\nB) No\nAnswer: B";
test("question paste creates structured variable-sized banks with one correct index", () => {
  assert.deepEqual(parseQuestions(quiz), [
    { prompt: "Which command?", options: ["pwd", "ls"], correct_index: 0 },
    { prompt: "Next question?", options: ["Yes", "No"], correct_index: 1 },
  ]);
  assert.equal(
    parseQuestions(
      Array.from(
        { length: 37 },
        (_, i) => `Question: Item ${i}\nA. one\nB. two\nAnswer: A`,
      ).join("\n"),
    ).length,
    37,
  );
});
test("question parser rejects missing/outside/multiple answers, duplicates and ambiguous paste", () => {
  for (const raw of [
    "",
    quiz.replace("Correct answer: A", ""),
    quiz.replace("Correct answer: A", "Correct answer: H"),
    quiz.replace("Correct answer: A", "Answer: A\nAnswer: B"),
    quiz.replace("B. ls", "B. pwd"),
    quiz + "\nQuestion: Which command?\nA. a\nB. b\nAnswer: A",
    quiz.replace("B. ls", "C. ls"),
    "Some free text",
    "[{}]",
    "[broken",
  ]) {
    assert.throws(() => parseQuestions(raw));
  }
  assert.throws(() =>
    parseQuestions(
      Array.from(
        { length: 201 },
        (_, i) => `Question: ${i}\nA. a\nB. b\nAnswer: A`,
      ).join("\n"),
    ),
  );
});
test("challenge paste preserves multiline code and validates complete content", () => {
  const raw =
    "Challenge: Create a file\nSolution:\nRun a command.\n```text\nChallenge: literal code\n```\n\nChallenge: Inspect it\nSolution: Read the output.";
  const result = parseChallenges(raw);
  assert.equal(result.length, 2);
  assert.match(result[0].solution, /Challenge: literal code/);
  assert.equal(result[1].solution, "Read the output.");
  for (const invalid of [
    "",
    "Challenge: Missing solution",
    "Challenge: Empty\nSolution:",
    raw + "\nChallenge: Inspect it\nSolution: Duplicate",
    "[{}]",
  ])
    assert.throws(() => parseChallenges(invalid));
});
test("saved structured content roundtrips without silently reinterpreting reserved lines", () => {
  for (const questions of [
    parseQuestions(quiz),
    [
      {
        prompt: "Multiline\nQuestion: literal",
        options: ["A\nB. content", "Other"],
        correct_index: 0,
      },
    ],
  ])
    assert.deepEqual(parseQuestions(formatQuestions(questions)), questions);
  for (const challenges of [
    [
      {
        title: "Literal",
        solution: "Challenge: literal title\nSolution: literal content",
      },
    ],
    [{ title: "Code", solution: "```sh\necho hi\n```" }],
  ])
    assert.deepEqual(parseChallenges(formatChallenges(challenges)), challenges);
});
test("YouTube validation normalises supported URLs and refuses misleading hosts", () => {
  for (const url of [
    "https://youtu.be/abcdefghijk?t=10",
    "https://www.youtube.com/watch?feature=share&v=abcdefghijk&t=2",
    "https://m.youtube.com/shorts/abcdefghijk",
    "https://youtube.com/embed/abcdefghijk",
  ])
    assert.equal(
      youtubeUrl(url),
      "https://www.youtube.com/watch?v=abcdefghijk",
    );
  for (const url of [
    "https://youtube.com.evil.test/watch?v=abcdefghijk",
    "https://evil.test/?v=abcdefghijk",
    "http://youtu.be/abcdefghijk",
    "javascript:alert(1)",
    "https://youtu.be/too-short",
    "https://youtube.com/watch?v=abcdefghijkl",
  ])
    assert.throws(() => youtubeUrl(url));
});

test("challenge fences starting beside Solution preserve literal headings and require closure", () => {
  const raw =
    "Challenge: Fenced task\nSolution: ```text\nChallenge: literal code\n```\n\nChallenge: Next\nSolution: Done.";
  const parsed = parseChallenges(raw);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].solution, "```text\nChallenge: literal code\n```");
  assert.throws(
    () => parseChallenges("Challenge: Open\nSolution: ```sh\necho hi"),
    /Close the fenced code block/,
  );
});
