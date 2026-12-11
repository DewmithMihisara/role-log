"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { refreshSession } from "@/lib/api";

/** Only allow redirects to our own pages (no open redirect). */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

function LoginForm() {
  const next = safeNext(useSearchParams().get("next"));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  // Still have a valid refresh token? Skip the form.
  useEffect(() => {
    refreshSession().then((ok) => (ok ? window.location.replace(next) : setChecking(false)));
  }, [next]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        window.location.replace(next);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Sign in failed");
      setPassword("");
    } catch {
      setError("Network error. Check your connection.");
    }
    setBusy(false);
  }

  if (checking) return <Loader2 className="size-5 animate-spin text-subtle" />;

  return (
    <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-sm">
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <Image src="/logo.png" alt="RoleLog logo" width={44} height={44} className="rounded-lg border border-line" priority />
        <div>
          <h1 className="text-base font-semibold">Sign in to RoleLog</h1>
          <p className="text-muted">Enter your username and password.</p>
        </div>
      </div>

      <label className="mb-1 block font-medium" htmlFor="username">Username</label>
      <input
        id="username"
        autoComplete="username"
        autoFocus
        required
        maxLength={32}
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        className="mb-4 h-9 w-full rounded-md border border-control px-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />

      <label className="mb-1 block font-medium" htmlFor="password">Password</label>
      <input
        id="password"
        type="password"
        autoComplete="current-password"
        required
        maxLength={128}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="mb-4 h-9 w-full rounded-md border border-control px-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />

      {error && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-danger">{error}</p>}

      <Button variant="primary" type="submit" disabled={busy} className="h-9 w-full justify-center">
        {busy && <Loader2 className="size-4 animate-spin" />}
        Sign in
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="grid h-full place-items-center bg-sunken p-4">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
