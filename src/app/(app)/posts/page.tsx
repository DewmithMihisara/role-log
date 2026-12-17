"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Download, LayoutDashboard, Loader2, RefreshCw, type LucideIcon } from "lucide-react";
import { CompanyPicker } from "@/components/post/CompanyPicker";
import { PostPreview } from "@/components/post/PostPreview";
import { Button, EmptyState, PageHeader, Toast, Toolbar } from "@/components/ui";
import { industries } from "@/industries";
import { api } from "@/lib/api";
import { fallbackColor } from "@/post/colors";
import { templates, type PostContent, type PostIcon } from "@/post/draw";
import { loadIcon, loadLogo } from "@/post/icons";
import { DEFAULT_PICK, MAX_PER_REQUEST, MAX_PICKED } from "@/post/settings";
import { byCount, subtitleFor } from "@/post/text";
import type { RoleCount } from "@/scrapers/counts";

const FIELD = "h-8 w-full rounded-md border border-control bg-white px-2.5 text-sm text-ink outline-none focus:border-primary";

/** Open roles per company id, null = couldn't be checked. */
type Counts = Map<string, number | null>;

const topIds = (counts: Counts, n: number) =>
  new Set(
    [...counts]
      .flatMap(([id, count]) => (count ? [{ id, count }] : []))
      .sort(byCount)
      .slice(0, n)
      .map((c) => c.id),
  );

export default function PostsPage() {
  const [industryId, setIndustryId] = useState(industries[0].id);
  /** Result of the last "Get counts". Null before the first one. */
  const [result, setResult] = useState<{ at: Date; counts: Counts } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [icons, setIcons] = useState<Map<string, PostIcon | null>>(new Map());
  const [logo, setLogo] = useState<CanvasImageSource | null>(null);
  const [templateIndex, setTemplateIndex] = useState(0);
  const [headline, setHeadline] = useState(industries[0].headline);
  /** Null = written automatically. */
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [footer, setFooter] = useState("RoleLog");
  /** The finished drawing, or null while it is out of date. */
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ text: string } | null>(null);

  const industry = industries.find((i) => i.id === industryId)!;
  const template = templates[templateIndex];
  const loading = progress !== null;

  const checked = useMemo(
    () =>
      industry.companies
        .flatMap((c) => {
          const count = result?.counts.get(c.id);
          return typeof count === "number" ? [{ id: c.id, name: c.name, tag: c.tag ?? "", color: c.color, count }] : [];
        })
        .sort(byCount),
    [industry, result],
  );
  const failed = industry.companies.filter((c) => result?.counts.get(c.id) === null);
  const autoSubtitle = picked.size ? subtitleFor(checked, picked) : "";

  useEffect(() => void loadLogo().then(setLogo, () => {}), []);

  // Only companies in the post need an icon.
  useEffect(() => {
    for (const id of picked) void loadIcon(id).then((icon) => setIcons((m) => (m.has(id) && m.get(id) === icon ? m : new Map(m).set(id, icon))));
  }, [picked]);
  const iconsReady = [...picked].every((id) => icons.has(id));

  const content = useMemo<PostContent>(
    () => ({
      headline,
      subtitle: subtitle ?? autoSubtitle,
      date: result?.at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) ?? "",
      source: `From ${checked.length} companies`,
      total: `${checked.reduce((a, c) => a + c.count, 0).toLocaleString("en-US")} across ${checked.length} companies`.toUpperCase(),
      footer,
      logo,
      tiles: checked
        .filter((c) => picked.has(c.id))
        .map((c) => {
          const icon = icons.get(c.id) ?? null;
          return { name: c.name, tag: c.tag, count: c.count, icon, color: c.color ?? icon?.color ?? fallbackColor(c.id) };
        }),
    }),
    [headline, subtitle, autoSubtitle, result, footer, logo, checked, picked, icons],
  );

  /** Previous / next template, going around at the ends. */
  const moveTemplate = (by: number) => setTemplateIndex((i) => (i + by + templates.length) % templates.length);

  function reset() {
    setResult(null);
    setPicked(new Set());
    setError("");
  }

  function changeIndustry(id: string) {
    const next = industries.find((i) => i.id === id)!;
    reset();
    setIndustryId(next.id);
    setHeadline(next.headline);
    setSubtitle(null);
  }

  /** Check these companies' job boards now, two requests at a time. */
  async function scrape(ids: string[]): Promise<Counts> {
    const counts: Counts = new Map(ids.map((id) => [id, null]));
    const parts: string[][] = [];
    for (let i = 0; i < ids.length; i += MAX_PER_REQUEST) parts.push(ids.slice(i, i + MAX_PER_REQUEST));
    let done = 0;
    setProgress({ done, total: ids.length });
    const worker = async () => {
      for (let part = parts.shift(); part; part = parts.shift()) {
        try {
          const res = await api("/api/counts", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ companyIds: part }),
          });
          if (res.ok) for (const r of ((await res.json()) as { results: RoleCount[] }).results) counts.set(r.companyId, r.count);
        } catch {
          // These stay "couldn't check" and can be retried.
        }
        done += part.length;
        setProgress({ done, total: ids.length });
      }
    };
    await Promise.all([worker(), worker()]);
    setProgress(null);
    return counts;
  }

  async function getCounts() {
    reset();
    const counts = await scrape(industry.companies.map((c) => c.id));
    if ([...counts.values()].every((n) => n === null)) {
      setError("Couldn't check any company. Please try again.");
      return;
    }
    setResult({ at: new Date(), counts });
    setPicked(topIds(counts, DEFAULT_PICK));
  }

  async function retryFailed() {
    const counts = await scrape(failed.map((c) => c.id));
    setResult((r) => r && { ...r, counts: new Map([...r.counts, ...counts]) });
    const ok = [...counts.values()].filter((n) => n !== null).length;
    setToast({ text: ok ? `${ok} more ${ok === 1 ? "company" : "companies"} checked` : "Still couldn't check them" });
  }

  function toggle(id: string) {
    setPicked((s) => {
      const next = new Set(s);
      if (!next.delete(id) && next.size < MAX_PICKED) next.add(id);
      return next;
    });
  }

  function download() {
    canvas?.toBlob((blob) => {
      if (!blob) {
        setToast({ text: "Couldn't create the image. Try again." });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      // sv-SE formats the local date as 2026-12-17.
      a.download = `hiring-${industry.id}-${template.id}-${result!.at.toLocaleDateString("sv-SE")}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, "image/png");
  }

  return (
    <>
      <PageHeader icon={LayoutDashboard} color="bg-green" title="Post generator" />

      <Toolbar>
        <label className="flex h-8 items-center gap-2 rounded-md border border-control px-2.5 text-muted">
          Industry
          <select
            value={industryId}
            onChange={(e) => changeIndustry(e.target.value)}
            disabled={loading}
            className="cursor-pointer bg-transparent font-medium text-ink outline-none"
          >
            {industries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <span className="px-2 text-muted" aria-live="polite">
          {progress
            ? `${progress.done} of ${progress.total} checked`
            : result
              ? `${checked.length} of ${industry.companies.length} companies checked`
              : `${industry.companies.length} companies`}
        </span>
        <div className="ml-auto flex gap-2">
          <Button variant={result ? "outline" : "primary"} onClick={getCounts} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            {loading ? "Counting…" : "Get counts"}
          </Button>
          {result && (
            <Button variant="primary" onClick={download} disabled={loading || !picked.size || !canvas || !iconsReady}>
              <Download className="size-4" /> Download PNG
            </Button>
          )}
        </div>
      </Toolbar>

      {error && (
        <div role="alert" className="flex items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-2 text-danger">
          <AlertCircle className="size-4" /> {error}
        </div>
      )}

      {!result ? (
        <EmptyState
          icon={loading ? Loader2 : LayoutDashboard}
          title={loading ? "Counting open roles…" : industry.headline + "?"}
          text={
            progress
              ? `${progress.done} of ${progress.total} companies checked.`
              : `Counts the open roles of all ${industry.companies.length} companies. Then you pick which ones go in the post.`
          }
        >
          {!loading && (
            <Button variant="primary" onClick={getCounts}>
              <RefreshCw className="size-4" /> Get counts
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className="flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-auto">
          <CompanyPicker
            companies={checked}
            failed={failed.map((c) => c.name)}
            picked={picked}
            onToggle={toggle}
            onPickTop={(n) => setPicked(topIds(result.counts, n))}
            onClear={() => setPicked(new Set())}
            onRetry={retryFailed}
            disabled={loading}
          />
          <div className="min-h-0 min-w-0 flex-1 overflow-auto bg-sunken p-4 max-lg:flex-none max-lg:overflow-visible">
            <div className="mx-auto mb-4 grid max-w-[640px] gap-2 sm:grid-cols-3">
              <label className="space-y-1 text-xs text-subtle">
                Headline
                <input value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={60} className={FIELD} />
              </label>
              <label className="space-y-1 text-xs text-subtle">
                Subtitle
                <input
                  value={subtitle ?? autoSubtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  // Left empty: back to the automatic text.
                  onBlur={() => !subtitle?.trim() && setSubtitle(null)}
                  maxLength={60}
                  className={FIELD}
                />
              </label>
              <label className="space-y-1 text-xs text-subtle">
                Footer
                <input value={footer} onChange={(e) => setFooter(e.target.value)} maxLength={60} placeholder="Your name or link" className={FIELD} />
              </label>
            </div>
            {picked.size ? (
              <div className="mx-auto max-w-[760px]">
                <p className="mb-3 text-center text-muted" aria-live="polite">
                  <span className="font-medium text-ink">{template.name}</span> · {templateIndex + 1} of {templates.length}
                </p>
                <div className="flex items-center justify-center gap-3">
                  <TemplateArrow label="Previous template" icon={ChevronLeft} onClick={() => moveTemplate(-1)} />
                  <div className="min-w-0 max-w-[640px] flex-1">
                    <PostPreview template={template} content={content} onDrawn={setCanvas} />
                  </div>
                  <TemplateArrow label="Next template" icon={ChevronRight} onClick={() => moveTemplate(1)} />
                </div>
              </div>
            ) : (
              <EmptyState icon={LayoutDashboard} title="No companies picked" text="Tick companies in the list, or use one of the Top buttons." />
            )}
          </div>
        </div>
      )}

      <Toast message={toast} />
    </>
  );
}

function TemplateArrow({ label, icon: Icon, onClick }: { label: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-control bg-white shadow-sm transition-colors hover:bg-hover max-sm:size-8"
    >
      <Icon className="size-5" />
    </button>
  );
}
