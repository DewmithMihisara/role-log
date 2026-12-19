# Job-board scraper: guide for reuse

How RoleLog collects job listings from 239 companies, and how to use the same scraper in another project. Written so an AI coding assistant (or a developer) can pick it up with no other context.

## The files

| File | What it is |
|---|---|
| `jobboards.ts` | The whole scraper in one TypeScript file. No dependencies; needs global `fetch` (Node 18+, Bun, Deno, edge runtimes). |
| `companies.json` | The 239 companies: `id`, `name`, `ats`, `slug`, `careersUrl`, `group` (`rolelog` = hand-picked tech companies, `fintech` = fintech companies). |
| `scraper-guide.md` | This guide. |

Copy all three into the new project. Everything below is explained against `jobboards.ts`.

## The core idea: read the ATS, not the website

Almost every company careers page is a front end over a hosted **applicant tracking system (ATS)**. These systems expose a **public JSON API with no login**, the same one the careers page itself loads. So the scraper never parses HTML. It:

1. knows each company's ATS and its **board slug** (the company's name on that ATS, e.g. `stripe` in `job-boards.greenhouse.io/stripe`),
2. calls that ATS's API,
3. maps the response to one common `Job` shape.

That's why each company is one line of data, and the reusable part is **one small adapter per ATS** (six in total). The JSON APIs are stable, fast (about 0.2–2 s per board) and don't trigger bot protection.

## Data model

```ts
interface Company { id: string; name: string; ats: Ats; slug: string; careersUrl?: string }

interface Job {
  companyId: string;     // Company.id
  companyName: string;
  jobId: string;         // the ATS's own id; (companyId, jobId) is unique and stable
  title: string;
  url: string;           // public job page, ready to link to
  postedAt: string | null; // ISO 8601
  salary: string | null;   // "$140K – $165K", only when the board publishes a yearly range
}
```

Use `(companyId, jobId)` as the key anywhere you store jobs, for example to remember which ones you've already shown or posted.

## The six APIs

All are `GET`, public, and return JSON. `{slug}` is the company's slug from `companies.json`. The slug can be case-sensitive (Ashby `ElevenLabs`, `Antares`), so keep it exactly as stored.

| ATS | Endpoint | id | title | url | posted date | salary |
|---|---|---|---|---|---|---|
| Greenhouse | `https://boards-api.greenhouse.io/v1/boards/{slug}/jobs` | `id` (number, stringify it) | `title` | `absolute_url` | `first_published` | — |
| Lever | `https://api.lever.co/v0/postings/{slug}?mode=json` (returns a bare array) | `id` | `text` | `hostedUrl` | `createdAt` (epoch ms) | `salaryRange{min,max,currency,interval}`, only if `interval` is yearly |
| Ashby | `https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true` | `id` | `title` | `jobUrl` | `publishedAt` | `compensation.compensationTierSummary`, text before `•` |
| Workable | `https://apply.workable.com/api/v1/widget/accounts/{slug}` | `shortcode` | `title` | `url` | `published_on` | — |
| SmartRecruiters | `https://api.smartrecruiters.com/v1/companies/{slug}/postings?limit=100&offset=N` (paged) | `id` | `name` | build it: `https://jobs.smartrecruiters.com/{slug}/{id}` | `releasedDate` | — |
| Recruitee | `https://{slug}.recruitee.com/api/offers/` | `id` | `title` | `careers_url` | `published_at` | `salary{min,max,currency,period}`, only if `period` is yearly |

Rules each adapter follows (already in `jobboards.ts`):
- **Greenhouse:** use `first_published`, never `updated_at`. `updated_at` changes on every edit, which makes old jobs look new.
- **Ashby:** skip jobs with `isListed: false`; they're hidden on the real careers page. Only show salary when `shouldDisplayCompensationOnJobPostings` isn't `false`.
- **SmartRecruiters:** page with `offset += 100` until `offset + 100 >= totalFound`, capped at 1,000 jobs.
- **All:** `trim()` titles (some boards add leading spaces). Normalize every date with `toIso()`, which handles ISO strings, `"2026-12-08 09:00:31 UTC"` and epoch milliseconds.
- **All:** send a normal browser `User-Agent` and use a 20 s timeout per request.

## Using it

```ts
import data from "./companies.json";
import { scrapeMany, recentJobs, isTechRole, firstCompaniesWithJobs, type Company, type Job } from "./jobboards";

const companies = data.companies as Company[];

// 1. Everything: ~11 s for all 239 companies at 10 boards at a time (measured Dec 2026).
const results = await scrapeMany(companies, 10);
const failed = results.filter((r) => r.error); // never throws; failures come back here

// 2. Only recent jobs, newest first.
const fresh = results.flatMap((r) => recentJobs(r.jobs, 3)); // posted in the last 3 days

// 3. Only tech roles (engineering, data, AI, IT, security, product, design).
const tech = fresh.filter((j) => isTechRole(j.title));

// 4. Paging: check companies in order until 10 have matching jobs (~3 s).
const keep = (j: Job) => recentJobs([j], 3).length > 0 && isTechRole(j.title);
const page1 = await firstCompaniesWithJobs(companies, keep, 10);
const checked = new Set(page1.map((r) => r.company.id));
const page2 = await firstCompaniesWithJobs(companies.filter((c) => !checked.has(c.id)), keep, 10);
```

`firstCompaniesWithJobs` returns **every company it checked**, including empty ones and failures. The next page starts with the companies not in that result. It fetches in parallel rounds but stops counting at the 10th company with jobs, so no company is skipped.

**Not TypeScript?** The table above is the whole contract. Port the six adapters (about 15 lines each) and keep the rules listed under it.

## What RoleLog adds on top (optional, copy what you need)

These live in the RoleLog repo, not in `jobboards.ts`:

- **Never show a job twice:** RoleLog stores jobs it has posted in a `used_jobs` table keyed by `(company_id, job_id)`, and filters them out before showing results. Load all used keys for the companies being checked in **one query**, not one per company.
- **Boards without dates:** every company in the list has dates. If you add a source without dates, store the first time you saw each job and use that as `postedAt`. Treat the very first scrape as a baseline, stored with a very old date, so a new source doesn't flood you with "new" jobs.
- **Role filter accuracy:** `isTechRole` agrees with fintechjobs.app's hand labels on 95.4% of 8,690 jobs. Differences are mostly judgement calls, such as "Product Marketing Manager", which counts as non-tech here.
- **Serverless:** a full run (~11 s) fits Vercel's 60 s limit, but paging 10 companies at a time keeps each request around 2–3 s. If you write to Supabase from many parallel scrapes, use the transaction pooler (port 6543) with `prepare: false`. Keep at most about 5 concurrent queries; piling many queries onto one connection stalls.

## Adding a company

1. Open its careers page, or a job on it, and look at the URL or the page source for one of these:
   `boards.greenhouse.io/{slug}`, `job-boards.greenhouse.io/{slug}` (also `.eu.`), `jobs.lever.co/{slug}`, `jobs.ashbyhq.com/{slug}`, `apply.workable.com/{slug}`, `jobs.smartrecruiters.com/{slug}`, `{slug}.recruitee.com`.
2. **Not visible** (the jobs load by JavaScript, as on Vast's Webflow page)? Try likely slugs straight against the APIs: the company name, without hyphens, plus suffixes such as `-dev` or `-automation`. Vast turned out to be Greenhouse `vast`.
3. **Verify before adding:**
   - The API returns jobs, and the first job URL belongs to that company. A slug can belong to a different company with the same name.
   - Greenhouse's `GET /v1/boards/{slug}` returns the board's display name. For example, `cssmerge` is "ATOMS".
   - Some ATSs return 200 with an empty list for unknown slugs, so an empty board from a guess proves nothing.
4. Add a line to `companies.json`. Keep `id` lowercase-with-hyphens, unique, and never change it later: stored jobs are keyed by it.

The RoleLog repo automates steps 1–3 in `src/scrapers/detect.ts` (`npm run detect -- <careers url>`).

**Not on any of these ATSs?** You need a custom scraper:
- If the jobs are in the HTML, fetch the page and parse it with cheerio.
- If they're rendered by JavaScript, use Playwright.
- Take `jobId` from the job URL's last path segment, and make it return the same `Job` shape.

## Where the company list came from

- The 31 `rolelog` companies were picked by hand.
- The 208 `fintech` companies come from the public feed at `https://fintechjobs.app/fintechjobs/jobs.json`, read once in December 2026. Each entry there has an `ats` field like `"ashby:bastion"`, giving the ATS and slug.
- That feed has 20 more companies on ATSs not supported here (Teamtailor, BambooHR, Personio, Oracle, Lever EU, Gem, Deel), and 24 link-only companies. To support one, add an adapter.
- Re-read the feed occasionally for new companies. Jobs themselves always come straight from each company's board, never from that site.

## Checks after copying

1. Run `scrapeMany` on two companies per ATS: each should return jobs with an `https` URL and an ISO date.
2. Run all 239: expect roughly 10,000–12,000 jobs, about 11 s, and zero or very few errors.
   - **Error `HTTP 404`:** the company moved or renamed its board. Re-find the slug.
   - **Error `5xx` or timeout:** usually temporary.
3. Open a few job URLs in a browser to confirm they're real, current listings.
