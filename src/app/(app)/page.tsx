"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Briefcase, Check, Copy, Globe, ListFilter, Loader2, Plus, RefreshCw, Search, X } from "lucide-react";
import { companies, settings } from "@config";
import { buildCaption, LINKEDIN_LIMIT } from "@/caption/buildCaption";
import { fitSelection } from "@/caption/fitSelection";
import { CaptionPanel } from "@/components/generate/CaptionPanel";
import { CompanyFilter } from "@/components/generate/CompanyFilter";
import { CompanySection } from "@/components/generate/CompanySection";
import { Button, EmptyState, PageHeader, Toast, Toolbar } from "@/components/ui";
import { countries as allCountries } from "@/geo/countries";
import { api } from "@/lib/api";
import { EXPERIENCE_OPTIONS, type ExperienceFilter } from "@/scrapers/experience";
import type { Candidate } from "@/scrapers/filter";
import { jobKey, matchesFilters } from "@/scrapers/match";
import type { RoleFilter } from "@/scrapers/role";
import type { CompanyResult } from "@/scrapers/run";

/** Holds the map shapes, so it's only loaded when opened. */
const CountryPicker = dynamic(() => import("@/components/generate/CountryPicker"));

const DAY_OPTIONS = [1, 2, 3, 5, 7, 14];
const ROLE_OPTIONS: { value: RoleFilter; label: string }[] = [
  { value: "all", label: "All roles" },
  { value: "tech", label: "Tech" },
  { value: "non-tech", label: "Non-tech" },
];
const activeCompanies = companies.filter((c) => c.active !== false);
const keyOf = (c: Candidate) => jobKey(c.companyId, c.jobId);

export default function GeneratePage() {
  const [recentDays, setRecentDays] = useState(settings.recentDays);
  const [role, setRole] = useState<RoleFilter>("all");
  const [experience, setExperience] = useState<ExperienceFilter>("any");
  /** ISO codes. Empty = all countries. */
  const [countries, setCountries] = useState<ReadonlySet<string>>(new Set());
  const [mapOpen, setMapOpen] = useState(false);
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  /** Companies checked so far, and the day range they were checked with. Null before the first scrape. */
  const [loaded, setLoaded] = useState<{ days: number; results: CompanyResult[] } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ text: string } | null>(null);

  const isOn = (c: Candidate) => selected.has(keyOf(c));

  // What the filters let through. The caption only contains jobs from these sections.
  const results = loaded?.results ?? [];
  const matching = new Map(results.map((r) => [r.companyId, r.candidates.filter((c) => matchesFilters(c, { role, countries, experience }))]));
  /** The user picked specific companies, so each one gets a section even without jobs. */
  const picking = unticked.size > 0;
  const sections = results
    .filter((r) => !unticked.has(r.companyId))
    .map((r) => ({ ...r, jobs: matching.get(r.companyId)! }))
    .filter((r) => r.jobs.length || picking);
  const loadedJobs = results.filter((r) => !unticked.has(r.companyId)).flatMap((r) => r.candidates);
  /** Left out by one filter only because the job doesn't give that information. */
  const unplaced = countries.size ? loadedJobs.filter((c) => c.countries === null && matchesFilters(c, { role, experience })).length : 0;
  const noYears = experience === "any" ? 0 : loadedJobs.filter((c) => c.minYears == null && matchesFilters(c, { role, countries })).length;
  const countryLabel =
    countries.size === 0 ? "All countries" : countries.size === 1 ? allCountries.find((c) => countries.has(c.code))?.name : `${countries.size} countries`;
  const withJobs = sections.filter((s) => s.jobs.length).length;
  const failed = picking ? [] : results.filter((r) => r.error);
  const unchecked = activeCompanies.filter((c) => !unticked.has(c.id) && !matching.has(c.id));
  // Role, country or experience filter: checked companies without matching jobs drop out of the list, unless ticked.
  const filterCompanies = activeCompanies
    .filter((c) => (role === "all" && !countries.size && experience === "any") || !unticked.has(c.id) || matching.get(c.id)?.length !== 0)
    .map((c) => ({ id: c.id, name: c.name, jobs: matching.get(c.id)?.length }));
  const tickedCount = activeCompanies.filter((c) => !unticked.has(c.id)).length;

  function emptyText(r: CompanyResult) {
    if (r.error) return "We couldn't check this company right now. Please try again later.";
    if (!r.totalOpen) return "There are no jobs at this company at the moment.";
    return `There are no new ${role === "all" ? "" : `${role} `}jobs at this company${countries.size || experience !== "any" ? " matching your filters" : ""} at the moment.`;
  }

  const captionGroups = sections.map((s) => ({ companyName: s.companyName, jobs: s.jobs.filter(isOn) }));
  const chosen = captionGroups.flatMap((g) => g.jobs);
  const caption = buildCaption(captionGroups, settings);

  /** Load the next 10 companies with jobs. `fresh` starts over. */
  async function load(fresh: boolean) {
    const days = fresh || !loaded ? recentDays : loaded.days;
    const ids = (fresh ? activeCompanies.filter((c) => !unticked.has(c.id)) : unchecked).map((c) => c.id);
    if (fresh) {
      setLoaded(null);
      setSelected(new Set());
    }
    setLoading(true);
    setError("");
    try {
      const res = await api("/api/scrape", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ companyIds: ids, recentDays: days, role, countries: [...countries], experience }),
      });
      if (!res.ok) throw new Error(`Scraping failed (${res.status}). Please try again.`);
      const added = ((await res.json()) as { results: CompanyResult[] }).results;

      // Pre-tick the newest jobs of each new company while the caption still fits.
      const incoming = added.map((r) => ({ companyName: r.companyName, jobs: r.candidates.filter((c) => c.selected) }));
      const fits = fitSelection(fresh ? [] : captionGroups, incoming, settings);
      const preTicked = incoming.filter((_, i) => fits[i]).flatMap((g) => g.jobs.map(keyOf));
      setSelected((s) => new Set([...(fresh ? [] : s), ...preTicked]));
      setLoaded((l) => ({ days, results: [...(fresh || !l ? [] : l.results), ...added] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function setMany(jobs: Candidate[], on: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      for (const j of jobs) {
        if (on) next.add(keyOf(j));
        else next.delete(keyOf(j));
      }
      return next;
    });
  }

  const toggleCountry = useCallback((code: string) => {
    setCountries((s) => {
      const next = new Set(s);
      if (!next.delete(code)) next.add(code);
      return next.size === allCountries.length ? new Set() : next;
    });
  }, []);

  function toggleCompany(id: string) {
    setUnticked((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption);
      return true;
    } catch {
      setToast({ text: "Your browser blocked copying. Nothing was saved." });
      return false;
    }
  }

  async function copy() {
    if (await copyCaption()) setToast({ text: "Caption copied" });
  }

  async function copyAndMarkUsed() {
    if (!(await copyCaption())) return;
    const res = await api("/api/used-jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caption, jobs: chosen }),
    });
    if (!res.ok) {
      setToast({ text: "Copied, but saving failed. Try again." });
      return;
    }
    const used = new Set(chosen.map(keyOf));
    setLoaded((l) => l && { ...l, results: l.results.map((r) => ({ ...r, candidates: r.candidates.filter((c) => !used.has(keyOf(c))) })) });
    setMany(chosen, false);
    setToast({ text: `Copied · ${used.size} jobs moved to Used jobs` });
  }

  return (
    <>
      <PageHeader icon={Briefcase} color="bg-primary" title="Caption generator" />

      <Toolbar>
        <Button onClick={() => setFilterOpen((o) => !o)} aria-expanded={filterOpen} className="lg:hidden">
          <ListFilter className="size-4" /> Companies
        </Button>
        <div role="group" aria-label="Role" className="flex h-8 items-center rounded-md border border-control p-0.5">
          {ROLE_OPTIONS.map((o) => (
            <button
              key={o.value}
              onClick={() => setRole(o.value)}
              aria-pressed={role === o.value}
              disabled={loading}
              className={`h-full rounded px-2.5 disabled:opacity-50 ${role === o.value ? "bg-selected font-medium text-primary" : "text-muted hover:text-ink"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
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
        <label className="flex h-8 items-center gap-2 rounded-md border border-control px-2.5 text-muted">
          Experience
          <select
            value={experience}
            onChange={(e) => setExperience(e.target.value as ExperienceFilter)}
            disabled={loading}
            className="cursor-pointer bg-transparent font-medium text-ink outline-none disabled:opacity-50"
          >
            {EXPERIENCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {loaded && (
          <span className="px-2 text-muted">
            <b className="font-medium text-ink">{withJobs}</b> with jobs · {tickedCount - unchecked.length} of {tickedCount} checked
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button onClick={() => setMapOpen(true)} disabled={loading} aria-haspopup="dialog" title="Choose countries">
            <Globe className={`size-4 ${countries.size ? "text-primary" : ""}`} /> {countryLabel}
          </Button>
          <Button variant="primary" onClick={() => load(true)} disabled={loading || !tickedCount}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            {loading ? "Scraping…" : loaded ? "Scrape again" : "Scrape jobs"}
          </Button>
        </div>
      </Toolbar>

      {error && (
        <div role="alert" className="flex items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-2 text-danger">
          <AlertCircle className="size-4" /> {error}
        </div>
      )}

      <div className="flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-auto">
        <CompanyFilter
          companies={filterCompanies}
          unticked={unticked}
          onToggle={toggleCompany}
          onToggleAll={(on) => setUnticked(on ? new Set() : new Set(activeCompanies.map((c) => c.id)))}
          disabled={loading}
          open={filterOpen}
        />

        {!loaded ? (
          loading ? (
            <EmptyState icon={Loader2} title="Checking career pages…" text={`Looking for ${settings.companiesPerLoad} companies with new jobs.`} />
          ) : (
            <EmptyState
              icon={Search}
              title="Find new jobs to post"
              text={`Loads ${settings.companiesPerLoad} companies at a time that have jobs posted in the last ${recentDays} days you haven't used yet.`}
            >
              <Button variant="primary" onClick={() => load(true)} disabled={!tickedCount}>
                <RefreshCw className="size-4" /> Scrape jobs
              </Button>
            </EmptyState>
          )
        ) : (
          <>
            <div className="min-h-0 min-w-0 flex-1 space-y-3 overflow-auto p-3 max-lg:flex-none max-lg:overflow-visible">
              {sections.map((s) => (
                <CompanySection key={s.companyId} name={s.companyName} careersUrl={s.careersUrl} jobs={s.jobs} emptyText={emptyText(s)} isOn={isOn} onSet={setMany} />
              ))}

              {!sections.length && (
                <EmptyState
                  icon={Check}
                  title={unchecked.length ? "No matching jobs so far" : "You're all caught up"}
                  text={
                    unchecked.length
                      ? `${unchecked.length} companies haven't been checked yet.`
                      : "No new jobs match these filters. Try a longer time range, another role, any experience, more countries or more companies."
                  }
                />
              )}

              {unplaced > 0 && (
                <p className="px-3 text-center text-xs text-subtle">
                  {unplaced} {unplaced === 1 ? "job is" : "jobs are"} hidden because the location is unclear. Choose All countries to see {unplaced === 1 ? "it" : "them"}.
                </p>
              )}

              {noYears > 0 && (
                <p className="px-3 text-center text-xs text-subtle">
                  {noYears} {noYears === 1 ? "job is" : "jobs are"} hidden because {noYears === 1 ? "it doesn't" : "they don't"} say how many years of experience. Choose Any to see {noYears === 1 ? "it" : "them"}.
                </p>
              )}

              {failed.length > 0 && (
                <p className="px-3 text-center text-xs text-subtle" title={failed.map((r) => `${r.companyName}: ${r.error}`).join("\n")}>
                  Couldn&apos;t check right now: {failed.map((r) => r.companyName).join(", ")}
                </p>
              )}

              {unchecked.length > 0 ? (
                <Button onClick={() => load(false)} disabled={loading} className="h-10 w-full justify-center">
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {loading ? "Checking companies…" : `Load another ${Math.min(settings.companiesPerLoad, unchecked.length)} companies`}
                </Button>
              ) : (
                sections.length > 0 && <p className="py-2 text-center text-subtle">All selected companies are checked.</p>
              )}

              {chosen.length > 0 && (
                <div className="sticky bottom-3 mx-auto flex w-fit items-center gap-2 rounded-lg border border-line bg-white p-2 shadow-lg">
                  <span className="flex h-8 items-center gap-2 rounded-md border border-line bg-sunken pr-1 pl-2">
                    <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">{chosen.length}</span>
                    selected
                    <button onClick={() => setMany(chosen, false)} title="Clear selection" className="rounded p-0.5 text-subtle hover:text-ink">
                      <X className="size-3.5" />
                    </button>
                  </span>
                  <Button variant="primary" onClick={copyAndMarkUsed} disabled={loading || caption.length > LINKEDIN_LIMIT}>
                    <Copy className="size-3.5" /> Copy &amp; mark as used
                  </Button>
                </div>
              )}
            </div>

            <CaptionPanel caption={caption} onCopy={copy} />
          </>
        )}
      </div>

      {mapOpen && <CountryPicker selected={countries} onToggle={toggleCountry} onAll={() => setCountries(new Set())} onClose={() => setMapOpen(false)} />}
      <Toast message={toast} />
    </>
  );
}
