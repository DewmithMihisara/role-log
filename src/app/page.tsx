"use client";

import { useMemo, useState } from "react";
import { settings } from "@config";
import { buildCaption } from "@/caption/buildCaption";
import type { Candidate } from "@/scrapers/filter";
import { jobKey } from "@/scrapers/filter";
import type { RunResult } from "@/scrapers/run";

function ago(iso: string): string {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000);
  return h < 24 ? `${Math.max(h, 0)}h ago` : `${Math.round(h / 24)}d ago`;
}

export default function GeneratePage() {
  const [recentDays, setRecentDays] = useState(settings.recentDays);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<string>("");

  async function start() {
    setLoading(true);
    setStatus("");
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recentDays }),
      });
      if (!res.ok) throw new Error(`Scrape failed (${res.status})`);
      const data = (await res.json()) as RunResult;
      setResult(data);
      const sel: Record<string, boolean> = {};
      data.results.forEach((r) => r.candidates.forEach((c) => (sel[jobKey(c.companyId, c.jobId)] = c.selected)));
      setSelected(sel);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  const withJobs = result?.results.filter((r) => r.candidates.length) ?? [];
  const empty = result?.results.filter((r) => !r.candidates.length && !r.error) ?? [];
  const failed = result?.results.filter((r) => r.error) ?? [];

  const chosen: Candidate[] = useMemo(
    () => withJobs.flatMap((r) => r.candidates.filter((c) => selected[jobKey(c.companyId, c.jobId)])),
    [withJobs, selected],
  );

  const caption = useMemo(
    () =>
      buildCaption(
        withJobs.map((r) => ({
          companyName: r.companyName,
          jobs: r.candidates.filter((c) => selected[jobKey(c.companyId, c.jobId)]),
        })),
        settings,
      ),
    [withJobs, selected],
  );

  const toggle = (key: string) => setSelected((s) => ({ ...s, [key]: !s[key] }));
  const setCompany = (cands: Candidate[], value: boolean) =>
    setSelected((s) => ({ ...s, ...Object.fromEntries(cands.map((c) => [jobKey(c.companyId, c.jobId), value])) }));

  async function copy() {
    await navigator.clipboard.writeText(caption);
    setStatus("Caption copied.");
  }

  async function copyAndSave() {
    await navigator.clipboard.writeText(caption);
    const res = await fetch("/api/used-jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caption, jobs: chosen }),
    });
    if (!res.ok) {
      setStatus(`Copied, but saving failed (${res.status}).`);
      return;
    }
    const { saved } = (await res.json()) as { saved: number };
    // Remove the used jobs from the list so they can't be posted twice.
    const usedKeys = new Set(chosen.map((c) => jobKey(c.companyId, c.jobId)));
    setResult((r) =>
      r && {
        ...r,
        results: r.results.map((x) => ({
          ...x,
          candidates: x.candidates.filter((c) => !usedKeys.has(jobKey(c.companyId, c.jobId))),
        })),
      },
    );
    setStatus(`Caption copied and ${saved} jobs saved as used.`);
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end gap-4 rounded-lg border bg-white p-4">
        <button
          onClick={start}
          disabled={loading}
          className="rounded-md bg-blue-600 px-6 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? "Scraping…" : "Start"}
        </button>
        <label className="text-sm text-slate-600">
          Posted in last{" "}
          <input
            type="number"
            min={1}
            max={60}
            value={recentDays}
            onChange={(e) => setRecentDays(Number(e.target.value))}
            className="w-16 rounded border px-2 py-1"
          />{" "}
          days
        </label>
        {result && (
          <p className="text-sm text-slate-600">
            {result.results.length} companies scraped · {withJobs.length} with new jobs ·{" "}
            {withJobs.reduce((n, r) => n + r.candidates.length, 0)} new jobs
            {failed.length > 0 && <span className="text-red-600"> · {failed.length} failed</span>}
          </p>
        )}
      </section>

      {status && <p className="rounded-md bg-green-50 px-4 py-2 text-sm text-green-800">{status}</p>}

      {result && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Job picker */}
          <section className="space-y-4">
            <h2 className="font-semibold">New jobs ({chosen.length} selected)</h2>
            {withJobs.length === 0 && <p className="text-sm text-slate-500">No new jobs in this window.</p>}
            {withJobs.map((r) => {
              const all = r.candidates.every((c) => selected[jobKey(c.companyId, c.jobId)]);
              return (
                <div key={r.companyId} className="rounded-lg border bg-white p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <a href={r.careersUrl} target="_blank" className="font-medium hover:underline">
                      {r.companyName}
                    </a>
                    <button onClick={() => setCompany(r.candidates, !all)} className="text-xs text-blue-600">
                      {all ? "Unselect all" : "Select all"}
                    </button>
                  </div>
                  <ul className="space-y-1">
                    {r.candidates.map((c) => {
                      const key = jobKey(c.companyId, c.jobId);
                      return (
                        <li key={key} className="flex items-start gap-2 text-sm">
                          <input type="checkbox" checked={!!selected[key]} onChange={() => toggle(key)} className="mt-1" />
                          <div className="min-w-0">
                            <a href={c.url} target="_blank" className="hover:underline">
                              {c.title}
                            </a>
                            {c.salary && <span className="text-slate-500"> ({c.salary})</span>}
                            <div className="text-xs text-slate-400">
                              {c.dateSource === "posted" ? "posted" : "first seen"} {ago(c.effectiveDate)}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}

            {empty.length > 0 && (
              <p className="text-xs text-slate-500">No new jobs: {empty.map((r) => r.companyName).join(", ")}</p>
            )}
            {failed.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <p className="mb-1 font-medium">Failed</p>
                {failed.map((r) => (
                  <p key={r.companyId}>
                    {r.companyName}: {r.error}
                  </p>
                ))}
              </div>
            )}
          </section>

          {/* Caption */}
          <section className="space-y-3 lg:sticky lg:top-6 lg:self-start">
            <h2 className="font-semibold">Caption</h2>
            <textarea
              readOnly
              value={caption}
              placeholder="Select jobs to build the caption"
              className="h-[60vh] w-full resize-none rounded-lg border bg-white p-3 font-mono text-xs"
            />
            <div className="flex gap-3">
              <button
                onClick={copy}
                disabled={!caption}
                className="rounded-md border bg-white px-4 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
              >
                Copy caption
              </button>
              <button
                onClick={copyAndSave}
                disabled={!caption}
                className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
              >
                Copy &amp; mark as used
              </button>
            </div>
            <p className="text-xs text-slate-500">
              &quot;Copy &amp; mark as used&quot; saves the selected jobs so they never show up again.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
