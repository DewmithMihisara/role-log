"use client";

import { useEffect, useState } from "react";
import type { UsedJobsPage } from "@/db/usedJobsRepo";

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "—");

export default function HistoryPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<UsedJobsPage | null>(null);
  const [loading, setLoading] = useState(false);

  // Debounce search input.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    fetch(`/api/used-jobs?page=${page}&pageSize=${pageSize}&q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: UsedJobsPage) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [page, pageSize, query]);

  const totalPages = data?.totalPages ?? 1;
  const btn = "rounded border bg-white px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-40";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Used jobs {data && <span className="text-slate-500">({data.total})</span>}</h1>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company or title…"
          className="w-72 rounded-md border px-3 py-1.5 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Company</th>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Job ID</th>
              <th className="px-3 py-2">Posted</th>
              <th className="px-3 py-2">Used</th>
              <th className="px-3 py-2">Post #</th>
            </tr>
          </thead>
          <tbody className={loading ? "opacity-50" : ""}>
            {data?.rows.map((r) => (
              <tr key={`${r.companyId}::${r.jobId}`} className="border-b last:border-0">
                <td className="px-3 py-2 font-medium">{r.companyName}</td>
                <td className="px-3 py-2">
                  <a href={r.url} target="_blank" className="text-blue-700 hover:underline">
                    {r.title}
                  </a>
                  {r.salary && <span className="text-slate-500"> ({r.salary})</span>}
                </td>
                <td className="max-w-40 truncate px-3 py-2 font-mono text-xs text-slate-500" title={r.jobId}>
                  {r.jobId}
                </td>
                <td className="px-3 py-2 text-slate-600">{fmt(r.postedAt)}</td>
                <td className="px-3 py-2 text-slate-600">{fmt(r.usedAt)}</td>
                <td className="px-3 py-2 text-slate-600">{r.batchId}</td>
              </tr>
            ))}
            {data && data.rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                  No jobs yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <label className="text-slate-600">
          Rows per page{" "}
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border px-2 py-1"
          >
            {[10, 20, 50, 100].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button className={btn} disabled={page <= 1} onClick={() => setPage(1)}>
            First
          </button>
          <button className={btn} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Prev
          </button>
          <span className="px-2 text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button className={btn} disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
          <button className={btn} disabled={page >= totalPages} onClick={() => setPage(totalPages)}>
            Last
          </button>
        </div>
      </div>
    </div>
  );
}
