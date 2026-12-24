import { z } from "zod";
import type { TitleQuestion, TitleChallenge } from "./admin-types";

const text = (limit: number) =>
  z
    .string()
    .trim()
    .min(1, "must not be blank")
    .max(limit, `must contain at most ${limit} characters`);
const questionSchema = z
  .object({
    prompt: text(5000),
    options: z.array(text(2000)).min(2).max(8),
    correct_index: z.number().int().min(0).max(7),
    correct_indices: z
      .array(z.number().int().min(0).max(7))
      .min(1)
      .max(8)
      .optional(),
    explanation: z.string().trim().max(10000).optional(),
  })
  .strict()
  .superRefine((q, ctx) => {
    const indices = q.correct_indices ?? [q.correct_index];
    if (
      new Set(indices).size !== indices.length ||
      indices[0] !== q.correct_index ||
      indices.some((i) => i >= q.options.length)
    )
      ctx.addIssue({
        code: "custom",
        message:
          "correct answers must be unique available options, with the first matching correct_index",
      });
    if (q.correct_index >= q.options.length)
      ctx.addIssue({
        code: "custom",
        message: "correct answer must refer to an available option",
      });
    if (
      new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length
    )
      ctx.addIssue({
        code: "custom",
        message: "answer options must be different",
      });
  });
const challengeSchema = z
  .object({
    title: text(500),
    solution: text(100000),
    instructions: z.string().trim().max(100000).optional(),
    expected_outcomes: z.string().trim().max(100000).optional(),
  })
  .strict();
function validate<T>(
  schema: z.ZodType<T[]>,
  value: unknown,
  label: string,
  identity: (v: T) => string,
): T[] {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(
      `${label}${typeof issue.path[0] === "number" ? ` ${Number(issue.path[0]) + 1}` : ""}: ${issue.message}.`,
    );
  }
  const seen = new Set<string>();
  for (const [index, item] of result.data.entries()) {
    const key = identity(item).toLowerCase();
    if (seen.has(key))
      throw new Error(`${label} ${index + 1} duplicates an earlier item.`);
    seen.add(key);
  }
  return result.data;
}
function jsonInput(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(
      "Invalid JSON. Check brackets, commas and quoted text, or use the plain-text format shown below.",
    );
  }
}
export function parseQuestions(raw: string): TitleQuestion[] {
  if (raw.length > 2000000)
    throw new Error("Quiz text is too large (maximum 2 million characters).");
  const input = raw.trim();
  let parsed: unknown;
  if (input.startsWith("[")) parsed = jsonInput(input);
  else {
    const questions: TitleQuestion[] = [];
    const numbers = new Map<number, TitleQuestion>();
    const answered = new Set<TitleQuestion>();
    let current: TitleQuestion | undefined;
    let table = false;
    const assign = (
      q: TitleQuestion,
      letters: string,
      explanation?: string,
    ) => {
      if (answered.has(q))
        throw new Error("Duplicate answer supplied for a question.");
      const indices = letters
        .toUpperCase()
        .split(/\s*,\s*/)
        .map((l) => l.charCodeAt(0) - 65);
      if (new Set(indices).size !== indices.length)
        throw new Error("Duplicate correct answer letters.");
      q.correct_index = indices[0];
      if (indices.length > 1) q.correct_indices = indices;
      if (explanation?.trim()) q.explanation = explanation.trim();
      answered.add(q);
    };
    for (const [index, line] of input.split(/\r?\n/).entries()) {
      const value = line
        .trim()
        .replace(/\\$/, "")
        .replace(/^(\d+)\\\./, "$1.");
      if (!value || value === "---") continue;
      if (
        /^(?:\d+[.)]\s*)?(?:MCQ\s+)?answers?(?:\s+and\s+explanations?)?\s*:?$/i.test(
          value,
        )
      ) {
        table = true;
        continue;
      }
      if (table) {
        const row = value.replace(/^\|\s*|\s*\|$/g, "");
        if (/^Question(?:\s|\|)/i.test(row) || /^[\s|:-]+$/.test(row)) continue;
        const match = row.match(
          /^(\d+)\s*(?:\|\s*|\t+| +)([A-H](?:\s*,\s*[A-H])*)\s*(?:\|\s*|\t+| +)(.+)$/i,
        );
        if (!match)
          throw new Error(
            `Answer table line ${index + 1}: use question number, answer letters and explanation.`,
          );
        const q = numbers.get(Number(match[1]));
        if (!q)
          throw new Error(
            `Answer table references unknown question ${match[1]}.`,
          );
        assign(q, match[2], match[3]);
        continue;
      }
      const heading = value.match(
        /^(?:Q(?:uestion)?\s*(\d+)[.):]|(\d+)[.)]|Question\s*:)\s*(.+)$/i,
      );
      if (heading) {
        const number = Number(heading[1] ?? heading[2] ?? questions.length + 1);
        if (numbers.has(number))
          throw new Error(`Duplicate question number ${number}.`);
        current = { prompt: heading[3], options: [], correct_index: -1 };
        questions.push(current);
        numbers.set(number, current);
        continue;
      }
      if (!current)
        throw new Error(
          `Line ${index + 1}: start a question with Q1. or Question:.`,
        );
      const answer = value.match(
        /^(?:Correct answers?|Answers?)\s*:\s*([A-H](?:\s*,\s*[A-H])*)\s*$/i,
      );
      if (answer) {
        assign(current, answer[1]);
        continue;
      }
      const option = value.match(
        /^(?:\\?[-*+]\s+)?(?:\[[ xX]\]\s*)?([A-H])[.)]\s*(.+)$/i,
      );
      if (option) {
        if (answered.has(current))
          throw new Error("Put options before the correct answer.");
        if (
          option[1].toUpperCase().charCodeAt(0) - 65 !==
          current.options.length
        )
          throw new Error(
            `Question ${questions.length}: label options consecutively A, B, C and so on.`,
          );
        current.options.push(option[2]);
        continue;
      }
      if (
        /^Select all that apply\.?$/i.test(value) &&
        !current.options.length
      ) {
        current.prompt += "\n" + value;
        continue;
      }
      throw new Error(
        `Line ${index + 1}: unrecognised question content. Use Q1., lettered options and an answer line or answers table.`,
      );
    }
    for (const [number, q] of numbers)
      if (!answered.has(q))
        throw new Error(
          `Question ${number}: missing correct answer. Add it inline or in the answer table.`,
        );
    parsed = questions;
  }
  return validate(
    z
      .array(questionSchema)
      .min(1, "provide at least one question")
      .max(200, "provide at most 200 questions"),
    parsed,
    "Question",
    (q) => q.prompt,
  );
}
export function parseChallenges(raw: string): TitleChallenge[] {
  if (raw.length > 5000000)
    throw new Error(
      "Challenge text is too large (maximum 5 million characters).",
    );
  const input = raw.trim();
  let parsed: unknown;
  if (input.startsWith("[")) parsed = jsonInput(input);
  else {
    const challenges: TitleChallenge[] = [];
    let current: TitleChallenge | undefined;
    let solution = false;
    let fence: string | undefined;
    for (const [index, line] of input.split(/\r?\n/).entries()) {
      const value = line.trim();
      const heading =
        !fence && value.match(/^Challenge(?:\s+\d+)?\s*:\s*(.+)$/i);
      if (heading) {
        current = { title: heading[1], solution: "" };
        challenges.push(current);
        solution = false;
        continue;
      }
      if (!current) {
        if (!value) continue;
        throw new Error(
          `Line ${index + 1}: start each challenge with “Challenge:”.`,
        );
      }
      if (!solution) {
        const start = !fence && value.match(/^Solution(?:\s*:\s*(.*))?$/i);
        if (start) {
          solution = true;
          current.solution = start[1] ?? "";
          fence = current.solution.match(/^(`{3,}|~{3,})/)?.[1];
          continue;
        }
        const code = value.match(/^(`{3,}|~{3,})/);
        if (code) {
          if (!fence) fence = code[1];
          else if (code[1][0] === fence[0] && code[1].length >= fence.length)
            fence = undefined;
        }
        current.instructions =
          (current.instructions === undefined
            ? ""
            : current.instructions + "\n") + line;
        continue;
      }
      const code = value.match(/^(`{3,}|~{3,})/);
      if (code) {
        if (!fence) fence = code[1];
        else if (code[1][0] === fence[0] && code[1].length >= fence.length)
          fence = undefined;
      }
      current.solution += (current.solution ? "\n" : "") + line;
    }
    if (fence)
      throw new Error(
        "Close the fenced code block in the challenge solution before saving.",
      );
    for (const c of challenges)
      if (c.instructions) {
        c.instructions = c.instructions.trim();
        const lines = c.instructions.split("\n");
        let codeFence: string | undefined;
        for (const [index, line] of lines.entries()) {
          const marker = line.trim().match(/^(`{3,}|~{3,})/);
          if (marker) {
            if (!codeFence) codeFence = marker[1];
            else if (
              marker[1][0] === codeFence[0] &&
              marker[1].length >= codeFence.length
            )
              codeFence = undefined;
            continue;
          }
          if (codeFence) continue;
          const outcome = line
            .trim()
            .match(
              /^Expected (?:outcomes?|results?|outputs?|structure)\s*:?\s*(.*)$/i,
            );
          if (outcome) {
            const content = [outcome[1], ...lines.slice(index + 1)]
              .join("\n")
              .trim();
            if (content) c.expected_outcomes = content;
            break;
          }
        }
      }
    parsed = challenges;
  }
  return validate(
    z
      .array(challengeSchema)
      .min(1, "provide at least one challenge")
      .max(100, "provide at most 100 challenges"),
    parsed,
    "Challenge",
    (c) => c.title,
  );
}
export function youtubeUrl(raw: string): string {
  const value = raw.trim();
  let id: string | undefined;
  if (/^https:\/\/youtu\.be\/[A-Za-z0-9_-]{11}([?#].*)?$/.test(value))
    id = value.match(/youtu\.be\/([A-Za-z0-9_-]{11})/)?.[1];
  else if (/^https:\/\/(?:(?:www|m)\.)?youtube\.com\/watch\?/.test(value))
    id = value.match(/[?&]v=([A-Za-z0-9_-]{11})(?:[&#]|$)/)?.[1];
  else if (
    /^https:\/\/(?:(?:www|m)\.)?youtube\.com\/(?:shorts|embed)\/[A-Za-z0-9_-]{11}([?#].*)?$/.test(
      value,
    )
  )
    id = value.match(/\/(?:shorts|embed)\/([A-Za-z0-9_-]{11})/)?.[1];
  if (!id || value.length > 2000)
    throw new Error(
      "Enter a valid HTTPS YouTube video URL (watch, youtu.be, Shorts or embed).",
    );
  return `https://www.youtube.com/watch?v=${id}`;
}
export function formatQuestions(questions: TitleQuestion[]): string {
  return JSON.stringify(
    questions.map((q) => ({
      prompt: q.prompt,
      options: q.options,
      correct_index: q.correct_index,
      ...(q.correct_indices !== undefined
        ? { correct_indices: q.correct_indices }
        : {}),
      ...(q.explanation !== undefined ? { explanation: q.explanation } : {}),
    })),
    null,
    2,
  );
}
export function formatChallenges(challenges: TitleChallenge[]): string {
  return JSON.stringify(
    challenges.map((c) => ({
      title: c.title,
      ...(c.instructions !== undefined ? { instructions: c.instructions } : {}),
      ...(c.expected_outcomes !== undefined
        ? { expected_outcomes: c.expected_outcomes }
        : {}),
      solution: c.solution,
    })),
    null,
    2,
  );
}
