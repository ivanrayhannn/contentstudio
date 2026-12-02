"use client";

import type { ComponentProps } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/**
 * Tombol untuk aksi yang belum tersambung di fase data tiruan.
 * Menampilkan toast penjelasan, lalu diganti aksi asli oleh task berikutnya.
 */
export function StubButton({
  message,
  ...props
}: ComponentProps<typeof Button> & { message: string }) {
  return (
    <Button
      {...props}
      onClick={() => toast.info(message, { description: "Masih memakai data tiruan." })}
    />
  );
}
