/** Countries (ISO codes) a job is open to, "all" for work from anywhere, or null when we can't tell. */
export type JobCountries = string[] | "all" | null;

/** An empty selection means "All countries" and lets everything through, also unknown locations. */
export function matchesCountries(job: JobCountries | undefined, selected: ReadonlySet<string>): boolean {
  if (!selected.size || job === "all") return true;
  return job?.some((c) => selected.has(c)) ?? false;
}
