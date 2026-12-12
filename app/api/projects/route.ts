import { readDb } from "../../../lib/db";
import { roleIn } from "../../../lib/access";
import { handleError, json, requireSession } from "../../../lib/server";

// Projects visible to the signed-in wallet, with its role in each.
export async function GET(req: Request) {
  try {
    const session = await requireSession(req);
    const db = readDb();
    return json(
      db.projects.map((p) => ({ id: p.id, name: p.name, role: roleIn(p, db, session) })),
    );
  } catch (e) {
    return handleError(e);
  }
}
