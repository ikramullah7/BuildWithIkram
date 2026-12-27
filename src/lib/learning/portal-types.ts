import type { Course } from "./types";
export type PortalProgress = {
  quiz_completed: boolean;
  best_score: number | null;
  best_score_at: string | null;
  attempts_count: number;
  challenge_count: number;
  completed_challenges: number;
  practical_percentage: number;
  title_completed: boolean;
};
export type PortalCourseData = {
  course: Course;
  mode: "titles" | "legacy";
  titles: {
    id: string;
    title: string;
    position: number;
    progress: PortalProgress | null;
  }[];
};
export type PortalTitleData = {
  id: string;
  title: string;
  course_id: string;
  course_title: string;
  video_id: string;
  question_count: number;
  challenge_count: number;
  progress: PortalProgress | null;
};
export type PortalQuestion = {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
  multiple: boolean;
  selected: string[];
  correct?: boolean | null;
  revealed?: boolean;
};
export type PortalAttempt = {
  id: string;
  title_id: string;
  title_name: string;
  course_id: string;
  state: "open" | "submitted" | "cancelled";
  created_at: string;
  submitted_at: string | null;
  question_count: number;
  questions: PortalQuestion[];
  correct_count?: number;
  incorrect_count?: number;
  score?: number;
  passed?: boolean;
};
export type PortalChallenge = {
  id: string;
  title: string;
  instructions: string;
  expected_outcomes: string;
  completed: boolean;
  revealed: boolean;
};
export type PortalPracticeData = {
  id: string;
  title_id: string;
  title_name: string;
  course_id: string;
  created_at: string;
  progress: PortalProgress;
  challenges: PortalChallenge[];
};
export type PortalDashboardData = {
  admin: boolean;
  courses_started: number;
  titles_attempted: number;
  practical_completed: number;
  practical_assigned: number;
  practical_percentage: number;
  legacy_courses: number;
  unavailable_courses: number;
  courses: {
    id: string;
    title: string;
    description: string;
    title_count: number;
    completed_titles: number;
    percentage: number;
    titles: {
      id: string;
      title: string;
      position: number;
      started: boolean;
      progress: PortalProgress;
    }[];
  }[];
  latest_attempts: {
    id: string;
    title_id: string;
    title_name: string;
    state: string;
    score: number | null;
    passed: boolean | null;
    created_at: string;
    submitted_at: string | null;
    available: boolean;
  }[];
};
