import { readDb } from "../../../../lib/db";
import { accessibleParts, roleIn } from "../../../../lib/access";
import { handleError, HttpError, json, requireSession } from "../../../../lib/server";

// The board: only tasks in parts this wallet can access.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession(req);
    const { id } = await params;
    const db = readDb();
    const project = db.projects.find((p) => p.id === id);
    if (!project) throw new HttpError(404, "Project not found.");
    const role = roleIn(project, db, session);
    const parts = await accessibleParts(project, db, session);
    const grantedParts = db.grants
      .filter((g) => g.projectId === id && g.memberPkh === session.pkh && g.active)
      .map((g) => g.partId);
    // Display names (off-chain) for project members, keyed by payment key hash.
    const names: Record<string, string> = { [project.coordinatorPkh]: "Coordinator" };
    for (const g of db.grants) if (g.projectId === id && g.memberName) names[g.memberPkh] = g.memberName;
    return json({
      names,
      project,
      role,
      me: session.pkh,
      accessibleParts: parts,
      // Granted in our records but token not seen on-chain yet (e.g. mint tx still confirming).
      waitingForToken: grantedParts.filter((p) => !parts.includes(p)),
      tasks: db.tasks.filter((t) => t.projectId === id && parts.includes(t.partId)),
      grants: role === "coordinator" ? db.grants.filter((g) => g.projectId === id) : [],
    });
  } catch (e) {
    return handleError(e);
  }
}
