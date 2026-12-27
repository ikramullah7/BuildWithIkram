import type {
  PortalTitleData,
  PortalAttempt,
  PortalDashboardData,
  PortalPracticeData,
} from "../../src/lib/learning/portal-types";

export const themeId = "11111111-1111-4111-8111-111111111111";
const progress = {
  quiz_completed: false,
  best_score: null,
  best_score_at: null,
  attempts_count: 1,
  challenge_count: 1,
  completed_challenges: 0,
  practical_percentage: 0,
  title_completed: false,
};
export const themeTitle: PortalTitleData = {
  id: themeId,
  title: "Synthetic practical lesson",
  course_id: themeId,
  course_title: "Synthetic course",
  video_id: "abcdefghijk",
  question_count: 1,
  challenge_count: 1,
  progress,
};
export const themeAttempt: PortalAttempt = {
  id: themeId,
  title_id: themeId,
  title_name: themeTitle.title,
  course_id: themeId,
  state: "open",
  created_at: "2026-12-27T00:00:00Z",
  submitted_at: null,
  question_count: 1,
  questions: [
    {
      id: "question",
      prompt:
        "Which step would you check first in this synthetic practice workspace?",
      multiple: false,
      selected: [],
      options: [
        {
          id: "one",
          label: "Read the supplied instructions before starting the task.",
        },
        {
          id: "two",
          label: "Skip the instructions and guess the expected outcome.",
        },
      ],
    },
  ],
};
export const themePractice: PortalPracticeData = {
  id: themeId,
  title_id: themeId,
  title_name: themeTitle.title,
  course_id: themeId,
  created_at: "2026-12-27T00:00:00Z",
  progress,
  challenges: [
    {
      id: "challenge",
      title: "Synthetic workspace task",
      instructions:
        "Read the supplied instructions.\n\nRequirements\nCreate a temporary practice directory and inspect its contents.\nUse only synthetic files in this exercise.",
      expected_outcomes:
        "A temporary directory is visible in the practice workspace.",
      completed: false,
      revealed: false,
    },
  ],
};
export const themeDashboard: PortalDashboardData = {
  admin: false,
  courses_started: 1,
  titles_attempted: 1,
  practical_completed: 0,
  practical_assigned: 1,
  practical_percentage: 0,
  legacy_courses: 0,
  unavailable_courses: 0,
  courses: [
    {
      id: themeId,
      title: themeTitle.course_title,
      description: "Synthetic design-verification content.",
      title_count: 1,
      completed_titles: 0,
      percentage: 0,
      titles: [
        {
          id: themeId,
          title: themeTitle.title,
          position: 0,
          started: true,
          progress,
        },
      ],
    },
  ],
  latest_attempts: [],
};
