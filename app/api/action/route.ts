import { runAction, type ActionInput } from "../../../lib/actions";
import { handleError, json, requireSession } from "../../../lib/server";

export async function POST(req: Request) {
  try {
    const session = await requireSession(req);
    const input = (await req.json()) as ActionInput;
    return json(await runAction(input, session));
  } catch (e) {
    return handleError(e);
  }
}
