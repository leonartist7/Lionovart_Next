import { Kickoff } from "@/components/portal/Kickoff";
import { emptyBrief, type Brief } from "@/lib/portal/kickoff";
import type { Metadata } from "next";
import { DemoShell } from "@/components/portal/DemoShell";
import { WorkspaceOverview } from "@/components/portal/WorkspaceOverview";
import { DemoAddProject } from "@/components/portal/DemoAddProject";
import {
  DEMO_AGENCY,
  DEMO_CLIENT,
  DEMO_WORKSPACE,
  demoApprovals,
  demoProjects,
  resolveDemoView,
} from "@/lib/portal/demo-data";

export const metadata: Metadata = {
  title: "Portal preview",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DemoOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const view = resolveDemoView((await searchParams).view);
  const who = view === "studio" ? DEMO_AGENCY : DEMO_CLIENT;

  const sample: Brief = view === "studio" ? {
    ...emptyBrief, stage: "submitted", revision: 1, service: "Website",
    goal: "Increase bookings from mobile visitors.", audience: "Local first-time visitors",
    direction: "Warm photography and a clear booking button.",
  } : emptyBrief;

  return (
    <DemoShell view={view} path="/portal/demo">
      <WorkspaceOverview
        workspaceName={DEMO_WORKSPACE.name}
        firstName={who.name.split(" ")[0]}
        kickoffSlot={<Kickoff initial={sample} mode={view === "studio" ? "studio" : "client"} demo={view === "studio" ? "studio" : "client"} slug="demo" hasProjects={false} />}
        workspaceSlug="demo"
        projects={demoProjects(view)}
        addProjectSlot={view === "studio" ? <DemoAddProject /> : undefined}
        awaitingApprovals={demoApprovals()}
      />
    </DemoShell>
  );
}
