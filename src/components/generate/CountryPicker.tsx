"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui";
import { countries } from "@/geo/countries";
import { MAP_SIZE, shapes } from "@/geo/world";

interface Props {
  /** ISO codes. Empty = all countries. */
  selected: ReadonlySet<string>;
  onToggle: (code: string) => void;
  onAll: () => void;
  onClose: () => void;
}

const NAMES = new Map(countries.map((c) => [c.code, c.name]));
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Popup with a world map and a country list. Both show and change the same selection. */
export default function CountryPicker({ selected, onToggle, onAll, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const q = plain(search.trim());
  const shown = q ? countries.filter((c) => plain(c.name).includes(q) || c.code.toLowerCase() === q) : countries;
  const all = selected.size === 0;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="country-picker-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      className="m-auto h-[min(640px,90dvh)] w-[min(1120px,94vw)] max-w-none overflow-hidden rounded-lg border border-line bg-white text-ink shadow-lg backdrop:bg-black/40"
    >
      <div className="flex h-full flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4">
          <h2 id="country-picker-title" className="font-medium">
            Countries
          </h2>
          <span className="text-muted" aria-live="polite">
            {all ? "All countries" : `${selected.size} selected`}
          </span>
          <button onClick={() => dialog.current?.close()} aria-label="Close" className="ml-auto rounded p-1 text-subtle hover:text-ink">
            <X className="size-4" />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 max-md:flex-col">
          <div className="grid min-w-0 flex-1 place-items-center bg-sunken p-4 max-md:flex-none max-md:p-2">
            <WorldMap selected={selected} onToggle={onToggle} />
          </div>

          <aside aria-label="Country list" className="flex min-h-0 w-64 shrink-0 flex-col border-l border-line max-md:w-full max-md:flex-1 max-md:border-t max-md:border-l-0">
            <label className="flex cursor-pointer items-center gap-2 border-b border-line px-4 py-2 font-medium hover:bg-hover">
              <input type="checkbox" checked={all} onChange={onAll} />
              All countries
              <span className="ml-auto text-xs font-normal text-subtle">{countries.length}</span>
            </label>
            <div className="border-b border-line p-2">
              <label className="flex h-8 items-center gap-2 rounded-md border border-control px-2 focus-within:border-primary">
                <Search className="size-3.5 shrink-0 text-subtle" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find country" aria-label="Find country" className="min-w-0 flex-1 outline-none" />
              </label>
            </div>
            <div className="min-h-0 flex-1 overflow-auto py-1">
              {shown.map((c) => (
                <label key={c.code} className="flex cursor-pointer items-center gap-2 px-4 py-1 hover:bg-hover">
                  <input type="checkbox" checked={selected.has(c.code)} onChange={() => onToggle(c.code)} />
                  <span className="truncate">{c.name}</span>
                </label>
              ))}
              {!shown.length && <p className="px-4 py-2 text-muted">No countries found.</p>}
            </div>
            <div className="border-t border-line p-2">
              <Button variant="primary" onClick={() => dialog.current?.close()} className="w-full justify-center">
                Done
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </dialog>
  );
}

/** Mouse and touch only: the list next to it does the same for keyboards and screen readers. */
const WorldMap = memo(function WorldMap({ selected, onToggle }: Pick<Props, "selected" | "onToggle">) {
  const color = (code: string) => (selected.has(code) ? "fill-primary hover:fill-primary-hover" : "fill-[#d5d9e0] hover:fill-[#b4bbc7]");
  return (
    <svg
      viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
      aria-hidden="true"
      className="max-h-full w-full cursor-pointer"
      onClick={(e) => {
        const code = (e.target as Element).closest("[data-code]")?.getAttribute("data-code");
        if (code) onToggle(code);
      }}
    >
      {shapes.map((s) => (
        <path key={s.code} data-code={s.code} d={s.d} className={`stroke-white [stroke-width:0.5] ${color(s.code)}`}>
          <title>{NAMES.get(s.code)}</title>
        </path>
      ))}
      {/* After the shapes, so tiny countries stay clickable on top of their neighbors. */}
      {shapes.map(
        (s) =>
          s.dot && (
            <circle key={s.code} data-code={s.code} cx={s.dot[0]} cy={s.dot[1]} r={2.5} className={`stroke-white [stroke-width:0.5] ${color(s.code)}`}>
              <title>{NAMES.get(s.code)}</title>
            </circle>
          ),
      )}
    </svg>
  );
});
