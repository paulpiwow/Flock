import Link from "next/link";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/cn";
import type { FeatureTile } from "@/lib/features";

export function FeatureGrid({
  tiles,
  cols = 2,
}: {
  tiles: FeatureTile[];
  cols?: 1 | 2 | 3;
}) {
  const colClass =
    cols === 1 ? "grid-cols-1" : cols === 3 ? "grid-cols-3" : "grid-cols-2";
  // Single-column tiles read better as a horizontal row (icon beside text).
  const horizontal = cols === 1;
  return (
    <div className={cn("grid gap-3", colClass)}>
      {tiles.map((tile) => {
        const inner = horizontal ? (
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-flock-100 text-flock-700">
              <Icon name={tile.icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground">
                {tile.label}
              </span>
              <span className="block text-xs text-muted">{tile.desc}</span>
            </span>
          </div>
        ) : (
          <>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-flock-100 text-flock-700">
              <Icon name={tile.icon} className="h-5 w-5" />
            </span>
            <span className="mt-3 block text-sm font-semibold text-foreground">
              {tile.label}
            </span>
            <span className="mt-0.5 block text-xs text-muted">{tile.desc}</span>
          </>
        );

        const cls =
          "group rounded-card border border-border bg-surface p-4 shadow-sm transition-colors hover:border-flock-300 hover:bg-flock-50 active:bg-flock-100";

        return tile.external ? (
          <a
            key={tile.label}
            href={tile.href}
            target="_blank"
            rel="noopener noreferrer"
            className={cls}
          >
            {inner}
          </a>
        ) : (
          <Link key={tile.label} href={tile.href} className={cls}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}
