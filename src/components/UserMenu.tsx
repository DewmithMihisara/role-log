"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2, LogOut, X } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "./ui";

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  window.location.replace("/login");
}

/** Signed-in user + log out / change password (bottom of the sidebar). */
export function UserMenu() {
  const [username, setUsername] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { username: string } | null) => d && setUsername(d.username))
      .catch(() => {});
  }, []);

  return (
    <div className="border-t border-line p-2">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <span className="grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-white uppercase">
          {username.slice(0, 1) || "·"}
        </span>
        <span className="truncate font-medium">{username || "…"}</span>
      </div>
      <button onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-muted hover:bg-black/[0.03]">
        <KeyRound className="size-4" /> Change password
      </button>
      <button onClick={logout} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-muted hover:bg-black/[0.03]">
        <LogOut className="size-4" /> Log out
      </button>
      {open && <ChangePasswordDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) return setError("New passwords don't match");
    setBusy(true);
    setError("");
    const res = await api("/api/auth/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ current, next }),
    });
    setBusy(false);
    if (res.ok) return setDone(true);
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setError(data.error ?? "Could not change password");
  }

  const input = "mb-3 h-9 w-full rounded-md border border-control px-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="pw-title" className="w-full max-w-sm rounded-xl border border-line bg-surface p-5 shadow-lg">
        <div className="mb-4 flex items-center">
          <h2 id="pw-title" className="font-semibold">Change password</h2>
          <button onClick={onClose} aria-label="Close" className="ml-auto rounded p-1 text-muted hover:bg-black/[0.04]">
            <X className="size-4" />
          </button>
        </div>
        {done ? (
          <>
            <p className="mb-4 text-muted">Password changed. Other devices have been signed out.</p>
            <Button variant="primary" onClick={onClose} className="w-full justify-center">Done</Button>
          </>
        ) : (
          <form onSubmit={submit}>
            <label className="mb-1 block font-medium" htmlFor="pw-current">Current password</label>
            <input id="pw-current" type="password" autoComplete="current-password" required maxLength={128} value={current} onChange={(e) => setCurrent(e.target.value)} className={input} autoFocus />
            <label className="mb-1 block font-medium" htmlFor="pw-new">New password</label>
            <input id="pw-new" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} className={input} />
            <label className="mb-1 block font-medium" htmlFor="pw-confirm">Confirm new password</label>
            <input id="pw-confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
            <p className="mb-3 text-xs text-subtle">At least 8 characters.</p>
            {error && <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" onClick={onClose}>Cancel</Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" />}
                Change password
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
