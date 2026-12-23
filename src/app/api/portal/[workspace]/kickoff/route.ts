import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { requireWorkspace } from "@/lib/portal-auth";
import { privatePortalResponse } from "@/lib/portal/private-response";
import { emptyBrief, transition, type Brief } from "@/lib/portal/kickoff";

function reply(data: object, status = 200) {
  return privatePortalResponse(NextResponse.json(data, { status }));
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ workspace: string }> }) {
  if (req.headers.get("origin") !== req.nextUrl.origin ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ error: "Use the workspace form to save this brief." }, 403);
  }
  const { workspace } = await params;
  const access = await requireWorkspace(req, workspace, "collaborator");
  if (access instanceof NextResponse) return privatePortalResponse(access);
  if (!adminDb || access.workspace.status !== "active") return reply({ error: "Workspace unavailable." }, 403);
  const input = await req.json().catch(() => null);
  if (!input || !Number.isSafeInteger(input.revision)) return reply({ error: "Invalid brief." }, 400);
  const ref = adminDb.collection("workspaces").doc(access.workspace.id);
  const brief = ref.collection("onboarding").doc("kickoff");
  try {
    return await adminDb.runTransaction(async tx => {
      const ws = (await tx.get(ref)).data();
      const role = access.session.isAgency ? "agency" : ws?.members?.[access.session.uid]?.role;
      if (ws?.status !== "active" || role !== access.membership.role) return reply({ error: "Access changed. Reload this page." }, 403);
      const current = ((await tx.get(brief)).data() as Brief | undefined) ?? emptyBrief;
      if (input.revision !== current.revision) return reply({ error: "Someone updated the brief. Copy your changes and reload before saving." }, 409);
      const next = transition(current, input, role === "agency");
      if (!next) return reply({ error: "Check the required fields and your review permissions." }, 400);
      tx.set(brief, next);
      return reply({ brief: next });
    });
  } catch {
    return reply({ error: "Could not confirm the save. Reload to check the latest version." }, 503);
  }
}
