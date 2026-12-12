// Who may see / act on which part of a project.
// A member has access to a part only if BOTH are true:
//   1. the coordinator granted it and has not revoked it (grant log), and
//   2. one of the member's addresses currently holds the part token on-chain.
import type { DB } from "./db";
import { holdersOf, pkhOf, type Session } from "./server";
import { partUnit, type Project } from "./shared";

export type Role = "coordinator" | "member" | "observer";

export function roleIn(project: Project, db: DB, session: Session): Role {
  if (session.pkh === project.coordinatorPkh) return "coordinator";
  const hasGrant = db.grants.some((g) => g.projectId === project.id && g.memberPkh === session.pkh && g.active);
  return hasGrant ? "member" : "observer";
}

export async function holdsPartToken(project: Project, partId: string, pkh: string): Promise<boolean> {
  const holders = await holdersOf(partUnit(project.policyId, project.id, partId));
  return holders.some((a) => pkhOf(a) === pkh);
}

/** Part ids this session may access. */
export async function accessibleParts(project: Project, db: DB, session: Session): Promise<string[]> {
  if (session.pkh === project.coordinatorPkh) return project.parts.map((p) => p.id);
  const granted = project.parts.filter((p) =>
    db.grants.some((g) => g.projectId === project.id && g.partId === p.id && g.memberPkh === session.pkh && g.active),
  );
  const checks = await Promise.all(granted.map((p) => holdsPartToken(project, p.id, session.pkh)));
  return granted.filter((_, i) => checks[i]).map((p) => p.id);
}
