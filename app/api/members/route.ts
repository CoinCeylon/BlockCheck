import { readDb, updateDb } from "../../../lib/db";
import { handleError, HttpError, json, requireSession } from "../../../lib/server";

// Rename a member (coordinator only). Names are off-chain, so no transaction is needed.
export async function POST(req: Request) {
  try {
    const s = await requireSession(req);
    const { projectId, memberPkh, name } = (await req.json()) as { projectId: string; memberPkh: string; name: string };
    const project = readDb().projects.find((p) => p.id === projectId);
    if (!project) throw new HttpError(404, "Project not found.");
    if (project.coordinatorPkh !== s.pkh) throw new HttpError(403, "Only the coordinator can rename members.");
    const clean = typeof name === "string" ? name.trim().slice(0, 60) : "";
    const changed = updateDb((d) => {
      let n = 0;
      for (const g of d.grants)
        if (g.projectId === projectId && g.memberPkh === memberPkh) {
          g.memberName = clean || undefined;
          n++;
        }
      return n;
    });
    if (!changed) throw new HttpError(404, "Member not found in this project.");
    return json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
