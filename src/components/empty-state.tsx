import type { LucideIcon } from "lucide-react";

/** Keadaan kosong di area utama halaman tahap: ikon, judul, penjelasan, aksi. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  children,
  status,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  /** Tombol/tautan aksi. */
  children?: React.ReactNode;
  /** Panel status job (progres / gagal) di bawah teks. */
  status?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-5 p-6 md:p-10">
      <span className="grid size-10 place-items-center rounded-xl border bg-muted text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <div className="space-y-2">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-balance">{title}</h2>
        <p className="text-sm text-muted-foreground text-pretty">{body}</p>
      </div>
      {status}
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
