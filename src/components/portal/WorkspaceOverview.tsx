import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { ProjectCard } from "@/components/portal/ProjectCard";
import type { ApprovalCardData } from "@/components/portal/ApprovalCard";
import { deriveProgress, nextMilestone, type ProjectWithMilestones } from "@/lib/portal/projects";
import { formatDate, relativeDate } from "@/lib/portal/format";

/**
 * The workspace dashboard body. Shared by the live page and the design preview
 * so the two can never drift apart.
 *
 * `addProjectSlot` is where the agency's "add a project" control goes — the
 * caller decides whether to pass one, which is how the control stays absent
 * from a client's response entirely. `awaitingApprovals` is the same idea for
 * the "awaiting you" slot: passed only when the viewer can act on it.
 */
export function WorkspaceOverview({
  workspaceName,
  firstName,
  workspaceSlug,
  projects,
  kickoffSlot,
  addProjectSlot,
  awaitingApprovals = [],
}: {
  workspaceName: string;
  firstName: string;
  workspaceSlug: string;
  projects: ProjectWithMilestones[];
  kickoffSlot?: React.ReactNode;
  addProjectSlot?: React.ReactNode;
  awaitingApprovals?: ApprovalCardData[];
}) {
  const active = projects.filter((p) => p.status !== "delivered");

  // One number across the workspace, from every milestone rather than an
  // average of averages — a project with 12 milestones shouldn't weigh the
  // same as one with 2.
  const allMilestones = projects.flatMap((p) => p.milestones);
  const overall = deriveProgress(allMilestones);

  const upcoming = active
    .map((p) => ({ project: p, milestone: nextMilestone(p.milestones) }))
    .filter((x): x is { project: ProjectWithMilestones; milestone: NonNullable<ReturnType<typeof nextMilestone>> } =>
      Boolean(x.milestone),
    )
    .sort((a, b) => {
      const aDue = a.milestone.dueAt ? Date.parse(a.milestone.dueAt) : Infinity;
      const bDue = b.milestone.dueAt ? Date.parse(b.milestone.dueAt) : Infinity;
      return aDue - bDue;
    })
    .slice(0, 3);

  return (
    <div className="py-2 md:py-4">
      <header>
        {/* The mobile header already names the workspace — no need to say it twice. */}
        <p className="text-muted-foreground hidden text-[13px] font-medium tracking-[0.16em] uppercase md:block">
          {workspaceName}
        </p>
        <h1 className="font-heading text-foreground text-3xl leading-[1.05] font-bold tracking-[-0.025em] md:mt-2 md:text-4xl">
          Welcome, {firstName}.
        </h1>
      </header>
      {kickoffSlot}

      {projects.length === 0 ? (
        <section className="border-border bg-card mt-8 max-w-xl rounded-2xl border p-6 md:p-8">
          <h2 className="font-heading text-foreground text-lg font-semibold">
            Nothing to review yet
          </h2>
          <p className="text-muted-foreground mt-2 text-[15px] leading-relaxed">
            Once your first project is underway, this is where you&apos;ll see progress,
            anything waiting on your approval, and the latest activity from the studio.
          </p>
          {addProjectSlot && <div className="mt-6 max-w-sm">{addProjectSlot}</div>}
        </section>
      ) : (
        <>
          <section
            aria-labelledby="overview-progress"
            className="border-border bg-card mt-8 rounded-2xl border p-6"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="overview-progress" className="text-muted-foreground text-sm font-medium">
                Overall progress
              </h2>
              <span className="font-heading text-foreground text-2xl font-bold tabular-nums">
                {overall}%
              </span>
            </div>
            <Progress value={overall} className="mt-3" aria-label="Overall workspace progress" />
            <p className="text-muted-foreground mt-3 text-xs">
              {active.length} active {active.length === 1 ? "project" : "projects"} ·{" "}
              {allMilestones.filter((m) => m.status === "done").length} of{" "}
              {allMilestones.length} milestones complete
            </p>
          </section>

          {awaitingApprovals.length > 0 && (
            <section aria-labelledby="overview-awaiting" className="mt-8">
              <h2 id="overview-awaiting" className="text-muted-foreground mb-3 text-sm font-medium">
                Awaiting you
              </h2>
              <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border">
                {awaitingApprovals.map((approval) => (
                  <li key={approval.id}>
                    <Link
                      href={`/portal/${workspaceSlug}/approvals`}
                      className="hover:bg-muted/60 focus-visible:ring-primary/50 flex items-center gap-3 p-4 transition-colors focus-visible:ring-3 focus-visible:outline-none focus-visible:-outline-offset-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-foreground truncate text-sm font-medium">
                          {approval.targetLabel}
                        </p>
                        <p className="text-muted-foreground mt-0.5 truncate text-xs">
                          {approval.contextLabel ? `${approval.contextLabel} · ` : ""}
                          requested {relativeDate(approval.requestedAt)}
                        </p>
                      </div>
                      <ArrowRight
                        size={15}
                        className="text-muted-foreground shrink-0"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {upcoming.length > 0 && (
            <section aria-labelledby="overview-next" className="mt-8">
              <h2 id="overview-next" className="text-muted-foreground mb-3 text-sm font-medium">
                Coming up
              </h2>
              <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border">
                {upcoming.map(({ project, milestone }) => (
                  <li key={milestone.id}>
                    <Link
                      href={`/portal/${workspaceSlug}/projects/${project.id}`}
                      className="hover:bg-muted/60 focus-visible:ring-primary/50 flex items-center gap-3 p-4 transition-colors focus-visible:ring-3 focus-visible:outline-none focus-visible:-outline-offset-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-foreground truncate text-sm font-medium">
                          {milestone.title}
                        </p>
                        <p className="text-muted-foreground mt-0.5 truncate text-xs">
                          {project.name}
                          {milestone.dueAt
                            ? ` · ${formatDate(milestone.dueAt)} (${relativeDate(milestone.dueAt)})`
                            : ""}
                        </p>
                      </div>
                      <ArrowRight
                        size={15}
                        className="text-muted-foreground shrink-0"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="overview-projects" className="mt-8">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 id="overview-projects" className="text-muted-foreground text-sm font-medium">
                Projects
              </h2>
              <Link
                href={`/portal/${workspaceSlug}/projects`}
                className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 transition-colors hover:underline"
              >
                See all
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {projects.slice(0, 4).map((project) => (
                <ProjectCard key={project.id} project={project} workspaceSlug={workspaceSlug} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
