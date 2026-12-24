export type Course = {
  id: string;
  title: string;
  description: string;
  demonstration: boolean;
  status: string;
};
export type LessonSummary = {
  id: string;
  module_id: string;
  title: string;
  position: number;
  required: boolean;
  available: boolean;
  completed: boolean;
  missing_prerequisites: string[];
};
export type Syllabus = {
  course: Course;
  enrolled: boolean;
  modules: { id: string; title: string }[];
  lessons: LessonSummary[];
};
export type AttemptSummary = {
  id: string;
  state: string;
  score: number | null;
  passed: boolean | null;
  question_count: number;
  required_correct: number;
  created_at: string;
  invalidated_at: string | null;
};
export type Attempt = AttemptSummary & {
  lesson_id: string;
  revision: number;
  questions: {
    id: string;
    prompt: string;
    topic: string;
    options: { id: string; label: string }[];
    correct_option?: string;
    explanation?: string;
    selected_option?: string;
    correct?: boolean;
  }[];
};
export type LessonDetail = {
  lesson: {
    id: string;
    course_id: string;
    title: string;
    body: string;
    practice_body?: string;
    objectives: string;
    prerequisites_text: string;
    video_id: string | null;
    quiz_required: boolean;
  };
  checklist: {
    id: string;
    label: string;
    required: boolean;
    confirmed: boolean;
  }[];
  completed: boolean;
  attempts: AttemptSummary[];
};
