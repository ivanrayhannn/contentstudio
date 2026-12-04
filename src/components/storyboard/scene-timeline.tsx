import { formatDuration, formatTimecode } from "@/lib/format";
import type { Scene, SceneStatus } from "@/lib/types";
import { isSceneIncomplete } from "@/lib/storyboard";
import { cn } from "@/lib/utils";

const segmentTone: Record<SceneStatus, string> = {
  pending: "bg-muted-foreground/25",
  queued: "bg-muted-foreground/45",
  rendered: "bg-primary",
  failed: "bg-destructive",
};

/** Garis waktu adegan: lebar tiap segmen sebanding dengan durasinya. */
export function SceneTimeline({ scenes, target }: { scenes: Scene[]; target: number }) {
  const total = scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
  const scale = Math.max(total, target);
  const over = total > target;

  return (
    <div className="space-y-1.5">
      <ol aria-label="Garis waktu adegan" className="flex h-6 gap-0.5 overflow-hidden rounded-md bg-muted">
        {scenes.map((scene) => (
          <li
            key={scene.id}
            className={cn(
              "grid h-full min-w-0 place-items-center text-[10px] font-medium tabular-nums transition-[width] duration-200 motion-reduce:transition-none",
              segmentTone[scene.status],
              isSceneIncomplete(scene) &&
                "bg-transparent outline-1 -outline-offset-1 outline-muted-foreground/60 outline-dashed",
              scene.status === "rendered" || scene.status === "failed"
                ? "text-primary-foreground"
                : "text-foreground/70",
            )}
            style={{ width: `${(scene.durationSeconds / scale) * 100}%` }}
            title={`Adegan ${scene.orderIndex + 1} · ${formatDuration(scene.durationSeconds)}${
              isSceneIncomplete(scene) ? " · belum lengkap" : ""
            }`}
          >
            {scene.orderIndex + 1}
          </li>
        ))}
      </ol>
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{formatTimecode(0)}</span>
        <span className={cn(over && "text-destructive")}>
          {formatDuration(total)} dari target {formatDuration(target)}
          {over && " — melebihi target"}
        </span>
      </div>
    </div>
  );
}
