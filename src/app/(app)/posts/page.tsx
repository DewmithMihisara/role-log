"use client";

import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { MetricsPost } from "@/components/post/MetricsPost";
import { StaticPost } from "@/components/post/StaticPost";
import { PageHeader } from "@/components/ui";

const TYPES = [
  { id: "metrics", label: "Metrics post", Editor: MetricsPost },
  { id: "static", label: "Static post", Editor: StaticPost },
] as const;

export default function PostsPage() {
  const [type, setType] = useState<(typeof TYPES)[number]["id"]>("metrics");
  return (
    <>
      <PageHeader icon={LayoutDashboard} color="bg-green" title="Post generator">
        <div role="group" aria-label="Post type" className="flex rounded-md bg-black/[0.05] p-0.5">
          {TYPES.map((t) => (
            <button
              key={t.id}
              onClick={() => setType(t.id)}
              aria-pressed={type === t.id}
              className={`h-7 rounded px-3 whitespace-nowrap max-sm:px-2 ${type === t.id ? "bg-white font-medium shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </PageHeader>
      {/* Both stay on the page, so switching keeps counts and edits. */}
      {TYPES.map(({ id, Editor }) => (
        <div key={id} className={type === id ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
          <Editor />
        </div>
      ))}
    </>
  );
}
