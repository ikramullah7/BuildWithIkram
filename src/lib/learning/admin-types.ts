import type { Course, AttemptSummary } from "./types";
export type AdminModule = {
  id: string;
  course_id: string;
  title: string;
  position: number;
};
export type Checklist = { id?: string; label: string; required: boolean };
export type AdminLesson = {
  id: string;
  module_id: string;
  course_id: string;
  title: string;
  body: string;
  practice_body?: string;
  objectives: string;
  prerequisites_text: string;
  video_id: string | null;
  position: number;
  required: boolean;
  quiz_required: boolean;
  status: string;
  checklist: Checklist[];
  prerequisites: string[];
};
export type Bank = { id: string; course_id: string; title: string };
export type Question = {
  id: string;
  question_id: string;
  bank_id: string;
  version: number;
  prompt: string;
  topic: string;
  explanation: string;
  status: string;
  options: { label: string; correct: boolean }[];
};
export type QuizConfig = {
  lesson_id: string;
  bank_id: string;
  question_count: number;
  required_correct: number;
  topics: Record<string, number>;
  shuffle_questions: boolean;
  shuffle_options: boolean;
};
export type AdminTitleSummary = {
  status: "draft" | "published";
  id: string;
  course_id: string;
  title: string;
  youtube_url: string;
  position: number;
  revision: number;
  question_count: number;
  challenge_count: number;
};
export type TitleQuestion = {
  prompt: string;
  options: string[];
  correct_index: number;
  correct_indices?: number[];
  explanation?: string;
};
export type TitleChallenge = {
  title: string;
  solution: string;
  instructions?: string;
  expected_outcomes?: string;
};
export type AdminTitleDetail = AdminTitleSummary & {
  questions: TitleQuestion[];
  challenges: TitleChallenge[];
};
export type AdminState = {
  titles: AdminTitleSummary[];
  courses: Course[];
  modules: AdminModule[];
  lessons: AdminLesson[];
  banks: Bank[];
  questions: Question[];
  quizzes: QuizConfig[];
  learners: {
    id: string;
    created_at: string;
    enrolments: { course_id: string }[];
    completions: { lesson_id: string }[];
    attempts: (AttemptSummary & { lesson_id: string })[];
  }[];
  deletion_requests: { user_id: string; requested_at: string }[];
  audit: {
    id: string;
    action: string;
    target_id: string;
    created_at: string;
    details: { reason?: string; affected_lessons?: string[] };
  }[];
};
export type AdminAttempt = AttemptSummary & {
  questions: {
    id: string;
    prompt: string;
    options: { id: string; label: string }[];
    correct_option: string;
    explanation: string;
    answer: { option_id: string; correct: boolean } | null;
  }[];
};
