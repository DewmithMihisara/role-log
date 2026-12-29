"use client";

import { useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { settings } from "@config";
import { Button, timeAgo } from "@/components/ui";
import type { Candidate } from "@/scrapers/filter";

interface Props {
  name: string;
  careersUrl: string;
  jobs: Candidate[];
  /** Shown instead of the list when there are no jobs. */
  emptyText: string;
  isOn: (job: Candidate) => boolean;
  onSet: (jobs: Candidate[], on: boolean) => void;
}

/** One company with its new jobs, a few at a time. */
export function CompanySection({ name, careersUrl, jobs, emptyText, isOn, onSet }: Props) {
  const [count, setCount] = useState(settings.jobsPerSection);
  const shown = jobs.slice(0, count);
  const hidden = jobs.length - shown.length;
  const allOn = shown.every(isOn);

  return (
    <section aria-label={name} className="rounded-lg border border-line">
      <header className="flex items-center gap-3 rounded-t-lg border-b border-line bg-sunken px-3 py-2">
        {jobs.length > 0 && (
          <input type="checkbox" aria-label={`Select the ${name} jobs shown`} checked={allOn} onChange={() => onSet(shown, !allOn)} />
        )}
        <a href={careersUrl} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1.5 font-semibold">
          {name}
          <ExternalLink className="size-3 text-subtle opacity-0 group-hover:opacity-100" />
        </a>
        {jobs.length > 0 && (
          <span className="ml-auto text-xs text-subtle">
            {jobs.filter(isOn).length}/{jobs.length} selected
          </span>
        )}
      </header>
      {!jobs.length && <p className="px-3 py-4 text-center text-muted">{emptyText}</p>}
      <ul>
        {shown.map((job) => (
          <li key={job.jobId} className={`flex items-center border-b border-line last:border-b-0 ${isOn(job) ? "bg-selected" : "hover:bg-hover"}`}>
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-3">
              <input type="checkbox" checked={isOn(job)} onChange={(e) => onSet([job], e.target.checked)} />
              <span className="min-w-0 flex-1">{job.title}</span>
              {job.minYears != null && (
                <span className="shrink-0 text-muted max-sm:hidden" title="Fewest years of experience asked for">
                  {job.minYears ? `${job.minYears}+ yrs` : "Entry level"}
                </span>
              )}
              {job.salary && <span className="shrink-0 text-muted max-sm:hidden">{job.salary}</span>}
              <span className="w-20 shrink-0 text-right whitespace-nowrap text-muted" title={new Date(job.effectiveDate).toLocaleString()}>
                {timeAgo(job.effectiveDate)}
              </span>
            </label>
            <a href={job.url} target="_blank" rel="noreferrer" title="Open job" aria-label={`Open ${job.title}`} className="p-2 text-subtle hover:text-primary">
              <ExternalLink className="size-3.5" />
            </a>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <div className="border-t border-line p-1 text-center">
          <Button variant="ghost" onClick={() => setCount((n) => n + settings.jobsPerSection)}>
            <ChevronDown className="size-4" /> Load more roles ({hidden})
          </Button>
        </div>
      )}
    </section>
  );
}
