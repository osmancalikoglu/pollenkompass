"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, MapIcon, BookIcon, BellIcon } from "./icons";

const TABS = [
  { href: "/dashboard", label: "Start", Icon: HomeIcon },
  { href: "/map", label: "Erkunden", Icon: MapIcon },
  { href: "/diary", label: "Tagebuch", Icon: BookIcon },
  { href: "/notifications", label: "Erinnerungen", Icon: BellIcon },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="sticky bottom-0 left-0 right-0 z-10 flex border-t border-white/10 bg-navy-900 px-1.5 pt-2.5"
      style={{ paddingBottom: "calc(var(--safe-bottom) + 12px)" }}
    >
      {TABS.map(({ href, label, Icon }) => {
        const active = pathname?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex flex-1 flex-col items-center gap-1 text-[10.5px] font-semibold ${
              active ? "text-amber-300" : "text-cream-50/45"
            }`}
          >
            <Icon size={20} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
