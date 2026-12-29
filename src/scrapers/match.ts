import { matchesCountries } from "@/geo/match";
import { matchesExperience, type ExperienceFilter } from "./experience";
import type { Candidate } from "./filter";
import { matchesRole, type RoleFilter } from "./role";

/** The job filters of the Caption generator. The server and the browser both use them. */
export interface JobFilters {
  role?: RoleFilter;
  /** ISO codes. Empty = all countries. */
  countries?: ReadonlySet<string>;
  experience?: ExperienceFilter;
}

const ALL: ReadonlySet<string> = new Set();

export function matchesFilters(job: Pick<Candidate, "tech" | "countries" | "minYears">, f: JobFilters): boolean {
  return matchesRole(job.tech, f.role ?? "all") && matchesCountries(job.countries, f.countries ?? ALL) && matchesExperience(job.minYears, f.experience ?? "any");
}

export const jobKey = (companyId: string, jobId: string) => `${companyId}::${jobId}`;
