"use client";

import { useState } from "react";
import { Search } from "lucide-react";

export interface FilterCompany {
  id: string;
  name: string;
  /** New jobs matching the role filter, or undefined if not checked yet. */
  jobs?: number;
}

interface Props {
  companies: FilterCompany[];
  unticked: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: (ticked: boolean) => void;
  disabled: boolean;
  /** Small screens: the panel is hidden until opened from the toolbar. */
  open: boolean;
}

/** Side panel: "All companies" by default. Untick it to pick companies from a list. */
export function CompanyFilter({ companies, unticked, onToggle, onToggleAll, disabled, open }: Props) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const shown = q ? companies.filter((c) => c.name.toLowerCase().includes(q)) : companies;
  const ticked = companies.filter((c) => !unticked.has(c.id)).length;
  const all = unticked.size === 0;

  return (
    <aside
      aria-label="Company filter"
      className={`flex w-56 shrink-0 flex-col border-r border-line max-lg:max-h-72 max-lg:w-full max-lg:border-r-0 max-lg:border-b ${open ? "" : "max-lg:hidden"}`}
    >
      <fieldset disabled={disabled} className="flex min-h-0 min-w-0 flex-1 flex-col disabled:opacity-50">
        <label className="flex cursor-pointer items-center gap-2 border-b border-line px-4 py-2 font-medium hover:bg-hover">
          <input
            type="checkbox"
            checked={all}
            ref={(el) => {
              if (el) el.indeterminate = !all && ticked > 0;
            }}
            onChange={(e) => onToggleAll(e.target.checked)}
          />
          All companies
          <span className="ml-auto text-xs font-normal text-subtle">
            {all ? companies.length : `${ticked}/${companies.length}`}
          </span>
        </label>
        {all ? (
          <p className="px-4 py-3 text-xs text-subtle">Untick to choose specific companies.</p>
        ) : (
          <>
            <div className="border-b border-line p-2">
              <label className="flex h-8 items-center gap-2 rounded-md border border-control px-2 focus-within:border-primary">
                <Search className="size-3.5 shrink-0 text-subtle" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find company" aria-label="Find company" className="min-w-0 flex-1 outline-none" />
              </label>
            </div>
            <div className="min-h-0 flex-1 overflow-auto py-1">
              {shown.map((c) => (
                <label key={c.id} className="flex cursor-pointer items-center gap-2 px-4 py-1 hover:bg-hover">
                  <input type="checkbox" checked={!unticked.has(c.id)} onChange={() => onToggle(c.id)} />
                  <span className="truncate">{c.name}</span>
                  {c.jobs !== undefined && <span className="ml-auto text-xs text-subtle">{c.jobs}</span>}
                </label>
              ))}
              {!shown.length && <p className="px-4 py-2 text-muted">No companies found.</p>}
            </div>
          </>
        )}
      </fieldset>
    </aside>
  );
}
