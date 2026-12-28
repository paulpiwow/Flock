"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TASKBAR, type NavItem, type Role } from "@/lib/roles";
import { Icon } from "@/components/Icon";
import { SheepMark } from "@/components/SheepMark";
import { cn } from "@/lib/cn";

/**
 * Role-aware bottom taskbar. Because the app changes per role, the taskbar
 * changes too — a few thumb-friendly icons, everything else under "More".
 * The student bar carries the Flock mark in the middle.
 */
export function Taskbar({ role }: { role: Role }) {
  const pathname = usePathname();
  const items = TASKBAR[role];
  const withLogo = role === "MEMBER";
  const mid = Math.floor(items.length / 2);

  const renderItem = (item: NavItem) => {
    const active =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <li key={item.href} className="flex-1">
        <Link
          href={item.href}
          className={cn(
            "flex flex-col items-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-medium transition-colors",
            active ? "text-flock-700" : "text-muted hover:text-flock-600",
          )}
          aria-current={active ? "page" : undefined}
        >
          <Icon
            name={item.icon}
            className={cn("h-5 w-5", active && "stroke-[2.5]")}
          />
          {item.label}
        </Link>
      </li>
    );
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur">
      <ul className="safe-bottom mx-auto flex max-w-md items-center justify-around px-2 pt-1.5">
        {withLogo ? (
          <>
            {items.slice(0, mid).map(renderItem)}
            <li className="flex shrink-0 items-center justify-center px-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-flock-700 text-white shadow-sm">
                <SheepMark className="h-5 w-5" />
              </span>
            </li>
            {items.slice(mid).map(renderItem)}
          </>
        ) : (
          items.map(renderItem)
        )}
      </ul>
    </nav>
  );
}
