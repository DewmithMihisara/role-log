"use client";

import { useState } from "react";
import { Check, Pipette } from "lucide-react";
import { markOn, parseHex, PRESET_COLORS } from "@/post/static/options";

interface Props {
  label: string;
  /** "#RRGGBB" in capitals. */
  value: string;
  onChange: (color: string) => void;
}

/** Ready-made colors, plus any other one through the color picker or its code. */
export function ColorField({ label, value, onChange }: Props) {
  /** What is being typed, or null while the field just shows the color. */
  const [draft, setDraft] = useState<string | null>(null);
  const custom = !PRESET_COLORS.some((p) => p.color === value);
  const ring = "ring-2 ring-primary ring-offset-2";

  return (
    <section role="group" aria-label={label}>
      <h2 className="mb-1.5 text-xs text-subtle">{label}</h2>
      <div className="flex gap-2">
        {PRESET_COLORS.map((p) => (
          <button
            key={p.color}
            onClick={() => onChange(p.color)}
            aria-label={p.name}
            aria-pressed={p.color === value}
            title={`${p.name} ${p.color}`}
            style={{ backgroundColor: p.color }}
            className={`grid h-9 flex-1 place-items-center rounded-md text-white ${p.color === value ? ring : ""}`}
          >
            {p.color === value && <Check className="size-4" strokeWidth={3} />}
          </button>
        ))}
        <label
          title="Custom color"
          style={custom ? { backgroundColor: value, color: markOn(value) } : undefined}
          className={`relative grid h-9 flex-1 cursor-pointer place-items-center rounded-md border border-control focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 ${custom ? ring : "hover:bg-hover"}`}
        >
          <Pipette className="size-4" />
          <input
            type="color"
            aria-label={`Custom ${label.toLowerCase()}`}
            value={value.toLowerCase()}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <input
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value);
          const color = parseHex(e.target.value);
          if (color) onChange(color);
        }}
        onBlur={() => setDraft(null)}
        maxLength={7}
        spellCheck={false}
        aria-label={`${label} code`}
        className="mt-2 h-8 w-full rounded-md border border-control bg-white px-2.5 text-sm text-ink outline-none focus:border-primary"
      />
    </section>
  );
}
