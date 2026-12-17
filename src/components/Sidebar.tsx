"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, History, LayoutDashboard } from "lucide-react";
import { companies } from "@config";
import { logout, UserMenu } from "./UserMenu";

const NAV = [
  { href: "/", label: "Caption generator", icon: Briefcase, color: "bg-primary" },
  { href: "/posts", label: "Post generator", icon: LayoutDashboard, color: "bg-green" },
  { href: "/history", label: "Used jobs", icon: History, color: "bg-orange" },
];

export function Sidebar() {
  const pathname = usePathname();
  const active = companies.filter((c) => c.active !== false).length;

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-sunken max-md:hidden">
      <div className="flex h-12 items-center gap-3 border-b border-line px-3">
        <Image src="/logo.png" alt="RoleLog logo" width={28} height={28} className="rounded-md border border-line" priority />
        <span className="text-base font-semibold">RoleLog</span>
      </div>

      <nav className="space-y-0.5 p-2">
        {NAV.map(({ href, label, icon: Icon, color }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${
              pathname === href ? "bg-black/5 font-medium" : "text-muted hover:bg-black/[0.03]"
            }`}
          >
            <span className={`grid size-4 place-items-center rounded ${color}`}>
              <Icon className="size-2.5 text-white" strokeWidth={3} />
            </span>
            {label}
          </Link>
        ))}
      </nav>

      <p className="mt-auto border-t border-line px-4 py-3 text-xs text-subtle">
        Tracking <span className="font-medium text-ink">{active}</span> companies
      </p>
      <UserMenu />
    </aside>
  );
}

/** Compact top nav for small screens (sidebar is hidden there). */
export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-4 border-b border-line px-4 py-2 md:hidden">
      {NAV.map(({ href, label }) => (
        <Link key={href} href={href} className={pathname === href ? "font-medium" : "text-muted"}>
          {label}
        </Link>
      ))}
      <button onClick={logout} className="ml-auto text-muted">
        Log out
      </button>
    </nav>
  );
}
