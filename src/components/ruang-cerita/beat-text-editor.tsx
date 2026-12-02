"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { updateBeatContentAction } from "@/app/actions/storyline";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { BEAT_CONTENT_MAX, validateBeatContent } from "@/lib/validation/storyline";
import type { StoryBeat } from "@/lib/types";

export type BeatSaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

const AUTOSAVE_MS = 700;

/**
 * Textarea teks satu babak dengan simpan otomatis: disimpan 0,7 detik
 * setelah berhenti mengetik, dan langsung saat fokus berpindah.
 * `registerFlush` memberi induk cara memaksa simpan (mis. saat "Selesai").
 */
export function BeatTextEditor({
  beat,
  label,
  onStatusChange,
  registerFlush,
  autoFocus,
}: {
  beat: StoryBeat;
  autoFocus?: boolean;
  /** Label aksesibel, mis. "Teks poin #2 (Konflik)". */
  label: string;
  onStatusChange: (beatId: string, status: BeatSaveStatus) => void;
  registerFlush: (beatId: string, flush: (() => Promise<boolean>) | null) => void;
}) {
  const [value, setValue] = useState(beat.content);
  const [error, setError] = useState<string>();
  const saved = useRef(beat.content.trim());
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    const content = latest.current;
    if (content.trim() === saved.current) {
      setError(undefined);
      onStatusChange(beat.id, "idle");
      return true;
    }
    const invalid = validateBeatContent(content);
    if (invalid) {
      setError(invalid);
      onStatusChange(beat.id, "error");
      return false;
    }

    onStatusChange(beat.id, "saving");
    const result = await updateBeatContentAction(beat.id, content);
    if (!result.ok) {
      setError(result.error);
      onStatusChange(beat.id, "error");
      return false;
    }
    saved.current = content.trim();
    setError(undefined);
    // Teks berubah lagi saat menunggu? Biarkan timer berikutnya yang menyimpan.
    onStatusChange(beat.id, latest.current.trim() === saved.current ? "saved" : "dirty");
    return true;
  }, [beat.id, onStatusChange]);

  useEffect(() => {
    registerFlush(beat.id, flush);
    return () => {
      registerFlush(beat.id, null);
      clearTimeout(timer.current);
      // Pindah proyek / keluar sebelum debounce selesai: tetap simpan perubahan terakhir.
      const content = latest.current;
      if (content.trim() !== saved.current && !validateBeatContent(content)) {
        void updateBeatContentAction(beat.id, content);
      }
    };
  }, [beat.id, flush, registerFlush]);

  const errorId = `beat-${beat.id}-error`;

  return (
    <div className="space-y-1">
      <Textarea
        value={value}
        aria-label={label}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        maxLength={BEAT_CONTENT_MAX}
        autoFocus={autoFocus}
        placeholder="Tulis isi poin ini…"
        onChange={(e) => {
          setValue(e.target.value);
          latest.current = e.target.value;
          onStatusChange(beat.id, "dirty");
          clearTimeout(timer.current);
          timer.current = setTimeout(() => void flush(), AUTOSAVE_MS);
        }}
        onBlur={() => void flush()}
        className={cn("min-h-12 text-sm leading-relaxed md:text-sm")}
      />
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
