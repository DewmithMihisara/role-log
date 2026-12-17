/** Maximum length of a LinkedIn post. */
export const LINKEDIN_LIMIT = 3000;

export interface CaptionJob {
  title: string;
  url: string;
  salary?: string | null;
}

export interface CaptionGroup {
  companyName: string;
  jobs: CaptionJob[];
}

export interface CaptionOptions {
  header: (companyCount: number) => string;
  hashtags: string[];
  showSalary?: boolean;
}

/**
 * Builds the LinkedIn caption:
 *
 *   10+ Companies Hiring Across Multiple Roles
 *
 *   Humanoid
 *   - Robot Learning Engineer ($250K – $400K) - https://...
 *
 *   #Hiring #NowHiring ...
 */
export function buildCaption(groups: CaptionGroup[], o: CaptionOptions): string {
  const nonEmpty = groups.filter((g) => g.jobs.length > 0);
  if (!nonEmpty.length) return "";

  const blocks = nonEmpty.map((g) =>
    [
      g.companyName,
      ...g.jobs.map((j) => {
        const salary = o.showSalary !== false && j.salary ? ` (${j.salary})` : "";
        return `- ${j.title}${salary} - ${j.url}`;
      }),
    ].join("\n"),
  );

  return [o.header(nonEmpty.length), ...blocks, o.hashtags.join(" ")].join("\n\n");
}
