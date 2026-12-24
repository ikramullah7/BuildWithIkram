export function adminUrl(
  view: string,
  parameters: Record<string, string | undefined> = {},
) {
  const query = new URLSearchParams({ view });
  for (const [key, value] of Object.entries(parameters))
    if (value) query.set(key, value);
  return `/admin/?${query}`;
}
