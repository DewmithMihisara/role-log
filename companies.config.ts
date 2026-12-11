import type { CompanyConfig } from "./src/scrapers/types";

/**
 * ============================================================
 *  COMPANIES — add one line per company.
 *  Find the ats + slug with:  npm run detect -- <careers url>
 * ============================================================
 */
export const companies: CompanyConfig[] = [
  { id: "thinking-machines", name: "Thinking Machines Lab", careersUrl: "https://thinkingmachines.ai/careers", ats: "ashby", slug: "thinkingmachines" },
  { id: "e2b", name: "E2B", careersUrl: "https://e2b.dev/careers", ats: "ashby", slug: "e2b" },
  { id: "render", name: "Render", careersUrl: "https://render.com/careers", ats: "ashby", slug: "render" },
  { id: "netic", name: "Netic", careersUrl: "https://www.netic.ai/careers", ats: "ashby", slug: "netic" },
  { id: "imprint", name: "Imprint", careersUrl: "https://www.imprint.co/careers", ats: "ashby", slug: "imprint" },
  { id: "humanoid", name: "Humanoid", careersUrl: "https://thehumanoid.ai/careers", ats: "ashby", slug: "humanoid" },
  { id: "tensorwave", name: "TensorWave", careersUrl: "https://tensorwave.com/careers", ats: "ashby", slug: "tensorwave" },
  { id: "hadrian", name: "Hadrian", careersUrl: "https://www.hadrian.co/careers", ats: "ashby", slug: "hadrian-automation" },
  { id: "armada", name: "Armada", careersUrl: "https://www.armada.ai/careers", ats: "greenhouse", slug: "armada" },
  { id: "convex", name: "Convex", careersUrl: "https://jobs.ashbyhq.com/convex-dev", ats: "ashby", slug: "convex-dev" },
  { id: "writer", name: "Writer", careersUrl: "https://jobs.ashbyhq.com/writer", ats: "ashby", slug: "writer" },
  { id: "pinecone", name: "Pinecone", careersUrl: "https://jobs.ashbyhq.com/pinecone", ats: "ashby", slug: "pinecone" },
  { id: "collective", name: "Collective", careersUrl: "https://jobs.ashbyhq.com/collective", ats: "ashby", slug: "collective" },
];

/**
 * ============================================================
 *  CAPTION / RUN SETTINGS
 * ============================================================
 */
export const settings = {
  /** Jobs posted within this many days count as "recent". Can be changed in the UI per run. */
  recentDays: 3,
  /** Jobs pre-selected per company (you can tick more in the UI). */
  maxJobsPerCompany: 2,
  /** Add "(salary)" after the title when the ATS publishes it. */
  showSalary: true,
  /** How many companies are scraped at the same time. */
  concurrency: 5,

  /** Caption first line. `n` = number of companies in the post. */
  header: (n: number) => `${n >= 10 ? `${Math.floor(n / 5) * 5}+` : n} Companies Hiring Across Multiple Roles`,

  hashtags: ["#Hiring", "#NowHiring", "#JobOpening", "#TechJobs", "#TechCareers", "#JobSearch", "#Careers"],

  /** Applied to every company (on top of per-company include/exclude). Empty = keep all. */
  globalExclude: [] as string[],
};
