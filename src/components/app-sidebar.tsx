import Link from "next/link";
import {
  BookOpenTextIcon,
  ClapperboardIcon,
  FilmIcon,
  LayoutGridIcon,
  PlugIcon,
  ScissorsIcon,
} from "lucide-react";

import { SimulationPanel } from "@/components/simulation-panel";
import type { SimulationSettings } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Ruang Cerita", icon: BookOpenTextIcon, ready: true },
  { href: "/storyboard", label: "Storyboard", icon: LayoutGridIcon, ready: true },
  { href: "/video", label: "Video", icon: ClapperboardIcon, ready: true },
  { href: "/editor", label: "Editor", icon: ScissorsIcon, ready: true },
  { href: "#", label: "Library", icon: FilmIcon, ready: false },
  { href: "#", label: "Koneksi MCP", icon: PlugIcon, ready: false },
];

export function AppSidebar({
  active,
  simulation,
}: {
  active: string;
  /** Pengaturan panel "Data tiruan". */
  simulation: SimulationSettings;
}) {
  return (
    <aside className="flex shrink-0 flex-col border-b bg-sidebar text-sidebar-foreground md:h-dvh md:w-56 md:border-r md:border-b-0">
      <div className="flex items-center gap-2 px-4 py-3 md:py-5">
        <span className="grid size-7 place-items-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
          SC
        </span>
        <span className="font-heading text-sm font-semibold tracking-tight">
          Studio Cerita
        </span>
      </div>

      <nav
        aria-label="Navigasi utama"
        className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible md:pb-0"
      >
        {navItems.map(({ href, label, icon: Icon, ready }) =>
          ready ? (
            <Link
              key={label}
              href={href}
              aria-current={active === label ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent",
                active === label && "bg-sidebar-accent font-medium",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ) : (
            <span
              key={label}
              aria-disabled="true"
              title="Tersedia di fase berikutnya"
              className="flex shrink-0 cursor-not-allowed items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground/70"
            >
              <Icon className="size-4" />
              {label}
              <span className="ml-auto hidden text-[10px] uppercase tracking-wide md:inline">
                Segera
              </span>
            </span>
          ),
        )}
      </nav>

      {process.env.KOTAK_TANYA_STUDIO_URL && (
        <a
          href={process.env.KOTAK_TANYA_STUDIO_URL}
          target="_blank"
          rel="noreferrer"
          title="Editor suara & subtitle episode KOTAK TANYA (Flask, folder kotak-tanya/studio)"
          className="mx-3 mb-2 flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
        >
          <ClapperboardIcon className="size-4" />
          Video Studio · Kotak Tanya
          <span className="ml-auto text-[10px] uppercase tracking-wide">↗</span>
        </a>
      )}

      <div className="mt-auto hidden space-y-3 p-3 md:block">
        <SimulationPanel settings={simulation} />
        <p className="px-1 text-xs text-muted-foreground">Berjalan lokal · tanpa akun</p>
      </div>
    </aside>
  );
}
