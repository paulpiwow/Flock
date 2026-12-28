import type { Role } from "@/lib/roles";

export type FeatureTile = {
  label: string;
  href: string;
  icon: string;
  desc: string;
  /** external link (e.g. Beacon) opens in a new tab */
  external?: boolean;
};

// The launcher grid on Home — the friendly set of big tiles per role.
export const HOME_TILES: Record<Role, FeatureTile[]> = {
  ADMIN: [
    { label: "Prayer Requests", href: "/prayer", icon: "prayer", desc: "From your CGLs" },
    { label: "Attendance", href: "/attendance", icon: "check-square", desc: "All-hall roster" },
    { label: "Spiritual Summaries", href: "/care", icon: "heart-handshake", desc: "Per-guy notes" },
    { label: "More", href: "/more", icon: "grid", desc: "Everything else" },
  ],
  LEADER: [
    { label: "Prayer Requests", href: "/prayer", icon: "prayer", desc: "Your guys + send up" },
    { label: "Attendance", href: "/group", icon: "check-square", desc: "Your ~7 guys" },
    { label: "Spiritual Summaries", href: "/care", icon: "heart-handshake", desc: "Log check-ins" },
    { label: "More", href: "/more", icon: "grid", desc: "Everything else" },
  ],
  MEMBER: [
    { label: "Prayer Requests", href: "/prayer", icon: "prayer", desc: "Send to your CGL" },
    { label: "Memory Verse", href: "/verse", icon: "sparkle", desc: "Verse of the week" },
    { label: "More", href: "/more", icon: "grid", desc: "Resources & account" },
  ],
};

// Overflow grid behind the "More" tab (RS/CGL only).
export const MORE_TILES: Record<Role, FeatureTile[]> = {
  ADMIN: [
    { label: "CGL Picker", href: "/picker", icon: "disc", desc: "Spin the wheel" },
    { label: "People", href: "/people", icon: "user-round", desc: "Promote CGLs" },
    { label: "Group Maker", href: "/draft", icon: "shuffle", desc: "Assign groups" },
    { label: "Attendance History", href: "/history", icon: "calendar", desc: "Past weeks by group" },
    { label: "Verses", href: "/verse", icon: "sparkle", desc: "For your CGLs" },
    { label: "Resources", href: "/resources", icon: "link", desc: "Handy links" },
    { label: "Account", href: "/account", icon: "key", desc: "Change your password" },
  ],
  LEADER: [
    { label: "CGL Picker", href: "/picker", icon: "disc", desc: "Spin the wheel" },
    { label: "Verses", href: "/verse", icon: "sparkle", desc: "For you & your guys" },
    { label: "Resources", href: "/resources", icon: "link", desc: "Handy links" },
    { label: "Account", href: "/account", icon: "key", desc: "Change your password" },
  ],
  MEMBER: [
    { label: "Resources", href: "/resources", icon: "link", desc: "Handy links" },
    { label: "Account", href: "/account", icon: "key", desc: "Change your password" },
  ],
};
