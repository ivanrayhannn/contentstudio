import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ProjectActionsMenu } from "@/components/ruang-cerita/project-actions-menu";
import { ProjectStyleSettings } from "@/components/ruang-cerita/project-style-settings";
import { ProjectSteps } from "@/components/ruang-cerita/project-steps";
import { StorylinePanel } from "@/components/ruang-cerita/storyline-panel";
import { formatDateTime, platformLabel, projectStatusLabel } from "@/lib/format";
import type { ProjectDetail as ProjectDetailData } from "@/lib/types";
import { describeEngine } from "@/lib/worker/ai-engine";

export function ProjectDetail({ detail }: { detail: ProjectDetailData }) {
  const { project, storyline, latestJob } = detail;
  const engine = describeEngine(project.modelProvider);

  return (
    <article className="mx-auto w-full max-w-3xl space-y-8 p-4 md:p-8">
      <header className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Diperbarui {formatDateTime(project.updatedAt)}
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance">
              {project.title}
            </h2>
          </div>
          <ProjectActionsMenu project={project} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{platformLabel[project.platform]}</Badge>
          <Badge variant="outline">{projectStatusLabel[project.status]}</Badge>
          <Badge variant="outline">Model: {engine.label}</Badge>
        </div>
        {engine.note && (
          <p className="-mt-2 text-xs text-muted-foreground">{engine.note}</p>
        )}

        <ProjectSteps storyline={storyline} job={latestJob} />

        <blockquote className="rounded-xl bg-muted/60 p-4 text-sm leading-relaxed text-pretty">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">
            Ide cerita
          </span>
          {project.idea}
        </blockquote>

        <ProjectStyleSettings
          key={project.id}
          projectId={project.id}
          tone={project.tone}
          targetDuration={project.targetDuration}
          hasStoryline={!!storyline}
        />
      </header>

      <Separator />

      <StorylinePanel project={project} storyline={storyline} latestJob={latestJob} />

      {storyline && (
        <>
          <Separator />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
            <div>
              <p className="text-sm font-medium">Cerita sudah pas?</p>
              <p className="text-xs text-muted-foreground">
                Lanjut pecah jadi adegan 5–10 detik di Storyboard.
              </p>
            </div>
            <Button asChild>
              <Link href={`/storyboard?proyek=${project.id}`}>
                Ke Storyboard
                <ArrowRightIcon />
              </Link>
            </Button>
          </div>
        </>
      )}
    </article>
  );
}
