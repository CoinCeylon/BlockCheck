import { auditProject } from "../../../../../lib/audit";
import { handleError, json } from "../../../../../lib/server";

// Public on purpose: anyone can verify a project's history without logging in.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return json(await auditProject(id));
  } catch (e) {
    return handleError(e);
  }
}
