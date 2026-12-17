import { fintechCompanies } from "./companies.fintech";
import type { CompanyConfig } from "./src/scrapers/types";

/**
 * ============================================================
 *  COMPANIES — add one line per company.
 *  Find the ats + slug with:  npm run detect -- <careers url>
 *  Checked in this order. Fintech companies are in companies.fintech.ts.
 * ============================================================
 */
export const companies: CompanyConfig[] = [
  { id: "thinking-machines", name: "Thinking Machines Lab", careersUrl: "https://thinkingmachines.ai/careers", ats: "ashby", slug: "thinkingmachines", domain: "thinkingmachines.ai", tag: "AI lab", industry: "ai" },
  { id: "e2b", name: "E2B", careersUrl: "https://e2b.dev/careers", ats: "ashby", slug: "e2b", domain: "e2b.dev", tag: "AI agents", industry: "ai" },
  { id: "render", name: "Render", careersUrl: "https://render.com/careers", ats: "ashby", slug: "render" },
  { id: "netic", name: "Netic", careersUrl: "https://www.netic.ai/careers", ats: "ashby", slug: "netic", domain: "netic.ai", tag: "Customer service AI", industry: "ai" },
  { id: "imprint", name: "Imprint", careersUrl: "https://www.imprint.co/careers", ats: "ashby", slug: "imprint", domain: "imprint.co", tag: "Credit cards", industry: "fintech" },
  { id: "humanoid", name: "Humanoid", careersUrl: "https://thehumanoid.ai/careers", ats: "ashby", slug: "humanoid", domain: "thehumanoid.ai", tag: "Humanoid robots", industry: "ai" },
  { id: "tensorwave", name: "TensorWave", careersUrl: "https://tensorwave.com/careers", ats: "ashby", slug: "tensorwave", domain: "tensorwave.com", tag: "AI cloud", industry: "ai" },
  { id: "hadrian", name: "Hadrian", careersUrl: "https://www.hadrian.co/careers", ats: "ashby", slug: "hadrian-automation" },
  { id: "armada", name: "Armada", careersUrl: "https://www.armada.ai/careers", ats: "greenhouse", slug: "armada" },
  { id: "convex", name: "Convex", careersUrl: "https://jobs.ashbyhq.com/convex-dev", ats: "ashby", slug: "convex-dev" },
  { id: "writer", name: "Writer", careersUrl: "https://jobs.ashbyhq.com/writer", ats: "ashby", slug: "writer", domain: "writer.com", tag: "Enterprise AI", industry: "ai" },
  { id: "pinecone", name: "Pinecone", careersUrl: "https://jobs.ashbyhq.com/pinecone", ats: "ashby", slug: "pinecone", domain: "pinecone.io", tag: "Vector database", industry: "ai" },
  { id: "collective", name: "Collective", careersUrl: "https://jobs.ashbyhq.com/collective", ats: "ashby", slug: "collective", domain: "collective.com", tag: "Freelancer accounting", industry: "fintech" },
  { id: "atoms", name: "ATOMS", careersUrl: "https://job-boards.greenhouse.io/cssmerge", ats: "greenhouse", slug: "cssmerge" },
  { id: "stoke-space", name: "Stoke Space", careersUrl: "https://job-boards.greenhouse.io/stokespacetechnologies", ats: "greenhouse", slug: "stokespacetechnologies" },
  { id: "lumafield", name: "Lumafield", careersUrl: "https://jobs.lever.co/lumafield", ats: "lever", slug: "lumafield" },
  { id: "factory", name: "Factory", careersUrl: "https://jobs.ashbyhq.com/factory", ats: "ashby", slug: "factory", domain: "factory.ai", tag: "AI coding", industry: "ai" },
  { id: "pacific-fusion", name: "Pacific Fusion", careersUrl: "https://job-boards.greenhouse.io/pacificfusion", ats: "greenhouse", slug: "pacificfusion", domain: "pacificfusion.com", tag: "Fusion", industry: "climate" },
  { id: "fingerprint", name: "Fingerprint", careersUrl: "https://fingerprint.com/careers/jobs/", ats: "greenhouse", slug: "fingerprint" },
  { id: "tennr", name: "Tennr", careersUrl: "https://jobs.ashbyhq.com/tennr", ats: "ashby", slug: "tennr", domain: "tennr.com", tag: "Healthcare AI", industry: "healthtech" },
  { id: "vapi", name: "Vapi", careersUrl: "https://jobs.ashbyhq.com/vapi", ats: "ashby", slug: "vapi", domain: "vapi.ai", tag: "Voice AI", industry: "ai" },
  { id: "snorkel-ai", name: "Snorkel AI", careersUrl: "https://job-boards.greenhouse.io/snorkelai", ats: "greenhouse", slug: "snorkelai", domain: "snorkel.ai", tag: "AI data", industry: "ai" },
  { id: "antares", name: "Antares", careersUrl: "https://jobs.ashbyhq.com/Antares", ats: "ashby", slug: "Antares", domain: "antaresindustries.com", tag: "Nuclear", industry: "climate" },
  { id: "bland", name: "Bland", careersUrl: "https://jobs.ashbyhq.com/bland", ats: "ashby", slug: "bland", domain: "bland.com", tag: "Voice AI", industry: "ai" },
  { id: "tailscale", name: "Tailscale", careersUrl: "https://job-boards.greenhouse.io/tailscale", ats: "greenhouse", slug: "tailscale" },
  { id: "elevenlabs", name: "ElevenLabs", careersUrl: "https://jobs.ashbyhq.com/ElevenLabs", ats: "ashby", slug: "ElevenLabs", domain: "elevenlabs.io", tag: "Voice AI", industry: "ai" },
  { id: "olipop", name: "OLIPOP", careersUrl: "https://job-boards.greenhouse.io/olipop", ats: "greenhouse", slug: "olipop" },
  { id: "mural", name: "Mural", careersUrl: "https://jobs.ashbyhq.com/mural", ats: "ashby", slug: "mural" },
  { id: "ashby", name: "Ashby", careersUrl: "https://jobs.ashbyhq.com/Ashby", ats: "ashby", slug: "Ashby" },
  { id: "vast", name: "Vast", careersUrl: "https://www.vastspace.com/careers#openings", ats: "greenhouse", slug: "vast" },
  { id: "lila-sciences", name: "Lila Sciences", careersUrl: "https://job-boards.greenhouse.io/lilasciences", ats: "greenhouse", slug: "lilasciences", domain: "lila.ai", tag: "AI for science", industry: "ai" },
  ...fintechCompanies,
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
  concurrency: 10,
  /** "Scrape jobs" and "Load another" stop after finding this many companies with jobs. */
  companiesPerLoad: 10,
  /** Jobs shown per company before "Load more roles". */
  jobsPerSection: 3,

  /** Caption first line. `n` = number of companies in the post. */
  header: (n: number) => `${n >= 10 ? `${Math.floor(n / 5) * 5}+` : n} Companies Hiring Across Multiple Roles`,

  hashtags: ["#Hiring", "#NowHiring", "#JobOpening", "#TechJobs", "#TechCareers", "#JobSearch", "#Careers"],

  /** Applied to every company (on top of per-company include/exclude). Empty = keep all. */
  globalExclude: [] as string[],
};
