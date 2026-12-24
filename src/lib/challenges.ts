// Proposed topics only. No challenge is available to start until its brief is ready.
// This editorial order is not a popularity ranking; no usage figures are supplied.
export const challenges = [
  {
    slug: "linux-navigation",
    title: "Find your way around Linux",
    topic: "Linux",
    goal: "Recognise your current directory and move between folders in a practice workspace.",
  },
  {
    slug: "practice-directory",
    title: "Organise a practice directory",
    topic: "Linux",
    goal: "Create a small folder structure and organise sample files without touching personal documents.",
  },
  {
    slug: "find-text",
    title: "Find text in a file",
    topic: "Linux",
    goal: "Locate a word or pattern in a supplied sample file and explain the result.",
  },
  {
    slug: "file-permissions",
    title: "Understand file permissions",
    topic: "Linux",
    goal: "Read a sample file’s permissions and explain who can read, write or run it.",
  },
  {
    slug: "running-process",
    title: "Inspect a running process",
    topic: "Troubleshooting",
    goal: "Identify a local practice process and describe what its status tells you.",
  },
  {
    slug: "first-git-commit",
    title: "Make your first Git commit",
    topic: "Git",
    goal: "Track a small change in a local practice repository and read its history.",
  },
  {
    slug: "local-container",
    title: "Run a local container",
    topic: "Containers",
    goal: "Start a practice container, inspect its output and stop it when finished.",
  },
  {
    slug: "small-automation",
    title: "Automate a small task",
    topic: "Automation",
    goal: "Plan a repeatable task using sample data, with a check that shows whether it worked.",
  },
  {
    slug: "application-log",
    title: "Investigate an application log",
    topic: "Troubleshooting",
    goal: "Read a supplied sample log and explain which message needs attention.",
  },
  {
    slug: "local-app-check",
    title: "Check an application locally",
    topic: "DevOps",
    goal: "Describe how you would check that a practice application starts and responds as expected.",
  },
] as const;
