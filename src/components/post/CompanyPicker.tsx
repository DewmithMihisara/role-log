"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui";
import { MAX_PICKED, PICK_SIZES } from "@/post/settings";

export interface PickerCompany {
  id: string;
  name: string;
  tag: string;
  count: number;
}

interface Props {
  /** Checked companies, most open roles first. */
  companies: PickerCompany[];
  /** Names of companies whose job board didn't answer. */
  failed: string[];
  picked: Set<string>;
  onToggle: (id: string) => void;
  onPickTop: (n: number) => void;
  onClear: () => void;
  onRetry: () => void;
  disabled: boolean;
}

/** Side panel: counted companies with a checkbox each, plus "Top N" buttons. */
export function CompanyPicker({ companies, failed, picked, onToggle, onPickTop, onClear, onRetry, disabled }: Props) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const shown = q ? companies.filter((c) => c.name.toLowerCase().includes(q)) : companies;
  const available = companies.filter((c) => c.count > 0);
  const full = picked.size >= MAX_PICKED;

  return (
    <aside
      aria-label="Companies"
      className="flex w-72 shrink-0 flex-col border-r border-line max-lg:max-h-96 max-lg:w-full max-lg:border-r-0 max-lg:border-b"
    >
      <fieldset disabled={disabled} className="flex min-h-0 min-w-0 flex-1 flex-col disabled:opacity-50">
        <div className="space-y-2 border-b border-line p-2">
          <div className="flex gap-1">
            {PICK_SIZES.map((n) => {
              const on = available.length >= n && picked.size === n && available.slice(0, n).every((c) => picked.has(c.id));
              return (
                <button
                  key={n}
                  onClick={() => onPickTop(n)}
                  aria-pressed={on}
                  className={`h-8 flex-1 rounded-md border ${on ? "border-primary bg-selected font-medium text-primary" : "border-control hover:bg-hover"}`}
                >
                  Top {n}
                </button>
              );
            })}
          </div>
          <label className="flex h-8 items-center gap-2 rounded-md border border-control px-2 focus-within:border-primary">
            <Search className="size-3.5 shrink-0 text-subtle" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find company" aria-label="Find company" className="min-w-0 flex-1 outline-none" />
          </label>
          <p className="flex items-center px-1 text-xs text-subtle">
            {picked.size} picked{full && ` (the maximum)`}
            {picked.size > 0 && (
              <button onClick={onClear} className="ml-auto hover:text-ink">
                Clear
              </button>
            )}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-auto py-1">
          {shown.map((c) => {
            const on = picked.has(c.id);
            const off = !on && (full || !c.count);
            return (
              <label key={c.id} className={`flex items-center gap-2 px-3 py-1 ${off ? "opacity-45" : "cursor-pointer hover:bg-hover"}`}>
                <input type="checkbox" checked={on} disabled={off} onChange={() => onToggle(c.id)} />
                <span className="truncate">{c.name}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-subtle">{c.tag}</span>
                <span className="font-medium tabular-nums">{c.count.toLocaleString("en-US")}</span>
              </label>
            );
          })}
          {!shown.length && <p className="px-4 py-2 text-muted">No companies found.</p>}
        </div>

        {failed.length > 0 && (
          <div className="border-t border-line p-3 text-xs text-subtle">
            <p className="mb-2 max-h-24 overflow-auto">
              Couldn&apos;t check {failed.length}, so they are not in the ranking: {failed.join(", ")}
            </p>
            <Button onClick={onRetry}>Retry failed</Button>
          </div>
        )}
      </fieldset>
    </aside>
  );
}
