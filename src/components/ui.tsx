"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Top bar of a page: small colored icon + title (like the ResumeLog app shell). */
export function PageHeader({ icon: Icon, color, title, children }: { icon: LucideIcon; color: string; title: string; children?: ReactNode }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4">
      <span className={`grid size-4 place-items-center rounded ${color}`}>
        <Icon className="size-2.5 text-white" strokeWidth={3} />
      </span>
      <h1 className="font-medium">{title}</h1>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </header>
  );
}

/** Row under the header holding filters and actions. */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2">{children}</div>;
}

type Variant = "primary" | "outline" | "ghost" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover",
  outline: "border border-control bg-white hover:bg-black/[0.03]",
  ghost: "text-muted hover:bg-black/[0.04] hover:text-ink",
  danger: "border border-control bg-white text-danger hover:bg-red-50",
};

export function Button({ variant = "outline", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    />
  );
}

/** Centered message for empty pages. */
export function EmptyState({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center">
      <span className="mb-1 grid size-10 place-items-center rounded-xl border border-line bg-sunken">
        <Icon className="size-5 text-muted" />
      </span>
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-muted">{text}</p>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Small message that disappears after a moment. Pass a new object to show it again. */
export function Toast({ message }: { message: { text: string } | null }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!message) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2500);
    return () => clearTimeout(t);
  }, [message]);
  if (!message || !visible) return null;
  return (
    <div className="fixed top-4 right-4 z-50 rounded-lg bg-ink px-4 py-2 text-sm text-white shadow-lg">{message.text}</div>
  );
}

export function timeAgo(iso: string): string {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}
