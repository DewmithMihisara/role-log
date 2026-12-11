"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Briefcase, Check, Copy, ExternalLink, Loader2, RefreshCw, Search, X } from "lucide-react";
import { companies, settings } from "@config";
import { buildCaption } from "@/caption/buildCaption";
import { jobKey, type Candidate } from "@/scrapers/filter";
import type { RunResult } from "@/scrapers/run";
import { Button, EmptyState, PageHeader, Toast, Toolbar, timeAgo } from "@/components/ui";
import { api } from "@/lib/api";

const LINKEDIN_LIMIT = 3000;
const DAY_OPTIONS = [1, 2, 3, 5, 7, 14];
const companyCount = companies.filter((c) => c.active !== false).length;

export default function GeneratePage() {
  const [recentDays, setRecentDays] = useState(settings.recentDays);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ text: string } | null>(null);

  async function scrape() {
    setLoading(true);
    setError("");
    try {
      const res = await api("/api/scrape", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recentDays }),
      });
      if (!res.ok) throw new Error(`Scraping failed (${res.status}). Please try again.`);
      const data = (await res.json()) as RunResult;
      const sel: Record<string, boolean> = {};
      data.results.forEach((r) => r.candidates.forEach((c) => (sel[jobKey(c.companyId, c.jobId)] = c.selected)));
      setSelected(sel);
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  const withJobs = useMemo(() => result?.results.filter((r) => r.candidates.length) ?? [], [result]);
  const noJobs = result?.results.filter((r) => !r.candidates.length && !r.error) ?? [];
  const failed = result?.results.filter((r) => r.error) ?? [];
  const allCandidates = withJobs.flatMap((r) => r.candidates);

  const isOn = (c: Candidate) => !!selected[jobKey(c.companyId, c.jobId)];
  const chosen = allCandidates.filter(isOn);

  const caption = useMemo(
    () =>
      buildCaption(
        withJobs.map((r) => ({ companyName: r.companyName, jobs: r.candidates.filter((c) => selected[jobKey(c.companyId, c.jobId)]) })),
        settings,
      ),
    [withJobs, selected],
  );

  const setMany = (cands: Candidate[], value: boolean) =>
    setSelected((s) => ({ ...s, ...Object.fromEntries(cands.map((c) => [jobKey(c.companyId, c.jobId), value])) }));

  async function copy() {
    await navigator.clipboard.writeText(caption);
    setToast({ text: "Caption copied" });
  }

  async function copyAndMarkUsed() {
    await navigator.clipboard.writeText(caption);
    const res = await api("/api/used-jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caption, jobs: chosen }),
    });
    if (!res.ok) {
      setToast({ text: "Copied, but saving failed — try again" });
      return;
    }
    const used = new Set(chosen.map((c) => jobKey(c.companyId, c.jobId)));
    setResult((r) => r && { ...r, results: r.results.map((x) => ({ ...x, candidates: x.candidates.filter((c) => !used.has(jobKey(c.companyId, c.jobId))) })) });
    setToast({ text: `Copied · ${used.size} jobs moved to Used jobs` });
  }

  return (
    <>
      <PageHeader icon={Briefcase} color="bg-primary" title="Generate post" />

      <Toolbar>
        <label className="flex h-8 items-center gap-2 rounded-md border border-control px-2.5 text-muted">
          Posted in last
          <select
            value={recentDays}
            onChange={(e) => setRecentDays(Number(e.target.value))}
            className="cursor-pointer bg-transparent font-medium text-ink outline-none"
          >
            {DAY_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d} {d === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
        </label>
        {result && !loading && (
          <span className="px-2 text-muted">
            <b className="font-medium text-ink">{allCandidates.length}</b> new jobs from{" "}
            <b className="font-medium text-ink">{withJobs.length}</b> of {result.results.length} companies
          </span>
        )}
        <Button variant="primary" onClick={scrape} disabled={loading} className="ml-auto">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          {loading ? "Scraping…" : result ? "Scrape again" : "Scrape jobs"}
        </Button>
      </Toolbar>

      {error && (
        <div className="flex items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-2 text-danger">
          <AlertCircle className="size-4" /> {error}
        </div>
      )}

      {/* ---------- First visit / loading ---------- */}
      {!result && (
        loading ? (
          <EmptyState icon={Loader2} title={`Checking ${companyCount} companies…`} text="This usually takes a few seconds." />
        ) : (
          <EmptyState
            icon={Search}
            title="Find new jobs to post"
            text={`Checks ${companyCount} companies for jobs posted in the last ${recentDays} days that you haven't posted yet.`}
          >
            <Button variant="primary" onClick={scrape}>
              <RefreshCw className="size-4" /> Scrape jobs
            </Button>
          </EmptyState>
        )
      )}

      {/* ---------- Results ---------- */}
      {result && (
        <div className={`flex min-h-0 flex-1 max-lg:flex-col ${loading ? "pointer-events-none opacity-50" : ""}`}>
          {/* Job table */}
          <div className="min-h-0 flex-1 overflow-auto">
            {withJobs.length === 0 ? (
              <EmptyState
                icon={Check}
                title="You're all caught up"
                text={`No new jobs in the last ${recentDays} days. Try a longer time range or check back later.`}
              />
            ) : (
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10 bg-white text-left text-muted">
                  <tr className="border-b border-line">
                    <th className="w-10 py-2 pl-4">
                      <input
                        type="checkbox"
                        aria-label="Select all"
                        checked={chosen.length === allCandidates.length}
                        onChange={(e) => setMany(allCandidates, e.target.checked)}
                      />
                    </th>
                    <th className="py-2 font-normal">Job</th>
                    <th className="w-36 py-2 font-normal max-sm:hidden">Salary</th>
                    <th className="w-28 py-2 pr-4 font-normal">Posted</th>
                  </tr>
                </thead>
                {withJobs.map((r) => {
                  const all = r.candidates.every(isOn);
                  return (
                    <tbody key={r.companyId}>
                      <tr className="border-b border-line bg-sunken">
                        <td className="py-2 pl-4">
                          <input
                            type="checkbox"
                            aria-label={`Select all ${r.companyName} jobs`}
                            checked={all}
                            onChange={() => setMany(r.candidates, !all)}
                          />
                        </td>
                        <td colSpan={3} className="py-2 pr-4">
                          <a href={r.careersUrl} target="_blank" className="group inline-flex items-center gap-1.5 font-semibold">
                            {r.companyName}
                            <ExternalLink className="size-3 text-subtle opacity-0 group-hover:opacity-100" />
                          </a>
                          <span className="ml-2 text-xs text-subtle">
                            {r.candidates.filter(isOn).length}/{r.candidates.length} selected
                          </span>
                        </td>
                      </tr>
                      {r.candidates.map((c) => {
                        const key = jobKey(c.companyId, c.jobId);
                        const on = isOn(c);
                        return (
                          <tr
                            key={key}
                            onClick={() => setSelected((s) => ({ ...s, [key]: !s[key] }))}
                            className={`cursor-pointer border-b border-line ${on ? "bg-selected" : "hover:bg-hover"}`}
                          >
                            <td className="py-2 pl-4">
                              <input type="checkbox" checked={on} readOnly aria-label={c.title} />
                            </td>
                            <td className="py-2 pr-3">
                              <span className="group inline-flex items-center gap-1.5">
                                {c.title}
                                <a
                                  href={c.url}
                                  target="_blank"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Open job"
                                  className="text-subtle opacity-0 group-hover:opacity-100 hover:text-primary"
                                >
                                  <ExternalLink className="size-3.5" />
                                </a>
                              </span>
                            </td>
                            <td className="py-2 text-muted max-sm:hidden">{c.salary ?? "—"}</td>
                            <td className="py-2 pr-4 text-muted" title={new Date(c.effectiveDate).toLocaleString()}>
                              {timeAgo(c.effectiveDate)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  );
                })}
              </table>
            )}

            {(noJobs.length > 0 || failed.length > 0) && (
              <div className="space-y-2 px-4 py-4 text-xs">
                {noJobs.length > 0 && (
                  <p className="text-subtle">No new jobs from: {noJobs.map((r) => r.companyName).join(", ")}</p>
                )}
                {failed.map((r) => (
                  <p key={r.companyId} className="flex items-start gap-1.5 text-danger">
                    <AlertCircle className="mt-px size-3.5 shrink-0" />
                    <span>
                      <b className="font-medium">{r.companyName}</b> couldn&apos;t be checked: {r.error}
                    </span>
                  </p>
                ))}
              </div>
            )}

            {/* Floating selection bar (from the ResumeLog design) */}
            {chosen.length > 0 && !loading && (
              <div className="sticky bottom-6 z-20 mx-auto flex w-fit items-center gap-2 rounded-xl border border-line bg-white p-1.5 shadow-lg">
                <span className="flex h-8 items-center gap-2 rounded-md border border-line bg-sunken pr-1 pl-2">
                  <span className="grid h-4 min-w-4 place-items-center rounded-full px-1 bg-primary text-[10px] font-semibold text-white">
                    {chosen.length}
                  </span>
                  selected
                  <button onClick={() => setMany(allCandidates, false)} title="Clear selection" className="rounded p-0.5 text-subtle hover:text-ink">
                    <X className="size-3.5" />
                  </button>
                </span>
                <Button variant="primary" onClick={copyAndMarkUsed} disabled={caption.length > LINKEDIN_LIMIT}>
                  <Copy className="size-3.5" /> Copy &amp; mark as used
                </Button>
              </div>
            )}
          </div>

          {/* Caption panel */}
          <aside className="flex w-[420px] shrink-0 flex-col border-l border-line bg-sunken max-lg:w-full max-lg:border-t max-lg:border-l-0">
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4">
              <span className="font-medium">Caption</span>
              <span className={`text-xs ${caption.length > LINKEDIN_LIMIT ? "text-danger" : "text-subtle"}`}>
                {caption.length.toLocaleString()} / {LINKEDIN_LIMIT.toLocaleString()}
              </span>
              <Button onClick={copy} disabled={!caption} className="ml-auto">
                <Copy className="size-3.5" /> Copy
              </Button>
            </div>
            {caption.length > LINKEDIN_LIMIT && (
              <p className="border-b border-line px-4 py-2 text-xs text-danger">
                Too long for LinkedIn — unselect a few jobs.
              </p>
            )}
            {caption ? (
              <pre className="min-h-60 flex-1 overflow-auto p-4 font-sans text-[13px] leading-relaxed whitespace-pre-wrap">{caption}</pre>
            ) : (
              <p className="flex-1 p-4 text-muted">Select jobs on the left to build your caption.</p>
            )}
          </aside>
        </div>
      )}

      <Toast message={toast} />
    </>
  );
}
