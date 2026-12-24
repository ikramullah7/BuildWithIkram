/** Presentation validation only. Database functions enforce assessment invariants. */
export function progress(lessons: { required: boolean; completed: boolean }[]) {
  const required = lessons.filter((l) => l.required);
  const completed = required.filter((l) => l.completed).length;
  return {
    completed,
    total: required.length,
    percentage: required.length
      ? Math.floor((completed * 100) / required.length)
      : 0,
  };
}
export function videoId(input: string): string | null {
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    const host = url.hostname.toLowerCase();
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1)
        : ["youtube.com", "www.youtube.com"].includes(host) &&
            url.pathname === "/watch"
          ? url.searchParams.get("v")
          : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
export function validateQuiz(
  count: number,
  required: number,
  topics: Record<string, number>,
) {
  if (!Number.isInteger(count) || count < 1 || count > 50)
    return "Choose between 1 and 50 questions.";
  if (!Number.isInteger(required) || required < 1 || required > count)
    return "The pass threshold must be a whole number within the question count.";
  if (Object.values(topics).some((v) => !Number.isInteger(v) || v < 0))
    return "Topic minima must be non-negative whole numbers.";
  if (Object.values(topics).reduce((a, b) => a + b, 0) > count)
    return "Topic minima exceed the question count.";
  return null;
}
export function hasPrerequisiteCycle(edges: [string, string][]) {
  const visiting = new Set<string>(),
    visited = new Set<string>();
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    if (edges.filter((e) => e[0] === id).some((e) => visit(e[1]))) return true;
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  return edges.some((e) => visit(e[0]));
}
