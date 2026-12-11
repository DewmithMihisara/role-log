"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, History, Inbox, Search } from "lucide-react";
import type { UsedJobsPage } from "@/db/usedJobsRepo";
import { Button, EmptyState, PageHeader, Toolbar } from "@/components/ui";
import { api } from "@/lib/api";

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

export default function HistoryPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<UsedJobsPage | null>(null);
  const [loading, setLoading] = useState(true);

  // Wait until typing stops before searching.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    api(`/api/used-jobs?page=${page}&pageSize=${pageSize}&q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: UsedJobsPage) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [page, pageSize, query]);

  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);

  return (
    <>
      <PageHeader icon={History} color="bg-orange" title="Used jobs" />

      <Toolbar>
        <label className="flex h-8 w-72 items-center gap-2 rounded-md border border-control px-2.5 focus-within:border-primary">
          <Search className="size-4 text-subtle" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company or job title"
            className="flex-1 bg-transparent outline-none placeholder:text-subtle"
          />
        </label>
        <span className="ml-auto px-2 text-muted">
          {total.toLocaleString()} {total === 1 ? "job" : "jobs"} posted
        </span>
      </Toolbar>

      {data && data.rows.length === 0 ? (
        query ? (
          <EmptyState icon={Search} title="No matches" text={`Nothing found for "${query}".`} />
        ) : (
          <EmptyState icon={Inbox} title="No posts yet" text='Jobs you post with "Copy & mark as used" will show up here.' />
        )
      ) : (
        <div className={`min-h-0 flex-1 overflow-auto ${loading ? "opacity-60" : ""}`}>
          <table className="w-full border-collapse">
            <thead className="sticky top-0 bg-white text-left text-muted">
              <tr className="border-b border-line">
                <th className="py-2 pl-4 font-normal">Job</th>
                <th className="py-2 font-normal">Company</th>
                <th className="py-2 font-normal max-md:hidden">Salary</th>
                <th className="py-2 font-normal max-md:hidden">Posted</th>
                <th className="py-2 pr-3 font-normal">Used by</th>
                <th className="py-2 pr-4 font-normal">Used on</th>
              </tr>
            </thead>
            <tbody>
              {data?.rows.map((r) => (
                <tr key={`${r.companyId}::${r.jobId}`} className="group border-b border-line hover:bg-hover">
                  <td className="py-2 pr-3 pl-4">
                    <a href={r.url} target="_blank" className="inline-flex items-center gap-1.5 hover:text-primary">
                      {r.title}
                      <ExternalLink className="size-3 text-subtle opacity-0 group-hover:opacity-100" />
                    </a>
                  </td>
                  <td className="py-2 pr-3 font-medium">{r.companyName}</td>
                  <td className="py-2 pr-3 text-muted max-md:hidden">{r.salary ?? "—"}</td>
                  <td className="py-2 pr-3 text-muted max-md:hidden">{date(r.postedAt)}</td>
                  <td className="py-2 pr-3">
                    {r.usedByUsername ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-white uppercase">
                          {r.usedByUsername.slice(0, 1)}
                        </span>
                        {r.usedByUsername}
                      </span>
                    ) : (
                      <span className="text-subtle">—</span>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-muted">{date(r.usedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination (done in the database) */}
      {total > 0 && (
        <footer className="flex h-12 shrink-0 items-center gap-3 border-t border-line px-4 text-muted">
          <label className="flex items-center gap-2">
            Rows
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="cursor-pointer rounded-md border border-control px-1.5 py-1 text-ink outline-none"
            >
              {[10, 20, 50, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span className="ml-auto">
            {from}–{to} of {total.toLocaleString()}
          </span>
          <Button variant="ghost" className="px-2" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
            <ChevronLeft className="size-4" />
          </Button>
          <span className="text-ink">
            {page} / {totalPages}
          </span>
          <Button variant="ghost" className="px-2" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
            <ChevronRight className="size-4" />
          </Button>
        </footer>
      )}
    </>
  );
}
