"use client";

import { Copy } from "lucide-react";
import { LINKEDIN_LIMIT } from "@/caption/buildCaption";
import { Button } from "@/components/ui";

/** Live caption preview with a character counter. */
export function CaptionPanel({ caption, onCopy }: { caption: string; onCopy: () => void }) {
  const tooLong = caption.length > LINKEDIN_LIMIT;
  return (
    <aside aria-label="Caption" className="flex w-[380px] shrink-0 flex-col border-l border-line bg-sunken max-lg:w-full max-lg:border-t max-lg:border-l-0">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4">
        <span className="font-medium">Caption</span>
        <span className={`text-xs ${tooLong ? "text-danger" : "text-subtle"}`}>
          {caption.length.toLocaleString()} / {LINKEDIN_LIMIT.toLocaleString()}
        </span>
        <Button onClick={onCopy} disabled={!caption} className="ml-auto">
          <Copy className="size-3.5" /> Copy
        </Button>
      </div>
      {tooLong && <p className="border-b border-line px-4 py-2 text-xs text-danger">Too long for LinkedIn. Unselect a few jobs.</p>}
      {caption ? (
        <pre className="min-h-60 flex-1 overflow-auto p-4 font-sans text-[13px] leading-relaxed whitespace-pre-wrap">{caption}</pre>
      ) : (
        <p className="flex-1 p-4 text-muted">Select jobs on the left to build your caption.</p>
      )}
    </aside>
  );
}
