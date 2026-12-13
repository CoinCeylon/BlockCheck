// Every state change is a two-step "action":
//   prepare -> server checks permission and returns the on-chain metadata to put in the tx
//   commit  -> after the wallet submitted the tx, server re-checks and saves it with the tx hash
// The audit page later verifies the same rules against the chain itself.
import { ForgeScript, resolveScriptHash } from "@meshsdk/core";
import { projectHash, readDb, sha256, taskHash, updateDb, type DB } from "./db";
import { accessibleParts } from "./access";
import { HttpError, pkhOf, type Session } from "./server";
import { submitTx, verifySignedTx } from "./verifyTx";
import {
  APP_TAG,
  partUnit,
  shortId,
  type ChainEvent,
  type Project,
  type Task,
} from "./shared";

export interface ActionInput {
  action: "createProject" | "grant" | "revoke" | "createTasks" | "claim" | "complete" | "confirm" | "reject" | "reopen" | "unclaim";
  /** reject: optional reason shown to the member (hashed on-chain). */
  reason?: string;
  step: "prepare" | "commit";
  /** commit: the signed transaction (CBOR hex). The server checks it and submits it. */
  signedTx?: string;
  draft?: Record<string, unknown>;
  // inputs
  name?: string;
  parts?: string[];
  projectId?: string;
  partId?: string;
  memberAddress?: string;
  memberPkh?: string;
  title?: string;
  description?: string;
  taskId?: string;
  deliverable?: string;
  /** createProject / createTasks: several tasks in one transaction. partId may be a part letter (A, B...). */
  tasks?: { partId: string; title: string; description?: string }[];
  /** grant: several member/part pairs in one transaction. */
  grants?: { memberAddress: string; partId: string; memberName?: string }[];
}

export interface MintSpec {
  unit: string;
  tokenNameHex: string;
  recipient: string;
}

export interface Prepared {
  /** One event, or several events in the same transaction. */
  metadata: ChainEvent | ChainEvent[];
  draft: Record<string, unknown>;
  /** Extra instructions for building the tx in the browser. */
  tx: {
    kind: "plain" | "mint" | "withToken";
    unit?: string; // part token unit (withToken)
    mints?: MintSpec[]; // one token per receiver (mint)
  };
}

const ev = (e: Omit<ChainEvent, "app" | "v">): ChainEvent => ({ app: APP_TAG, v: 1, ...e });

function policyFor(address: string): string {
  return resolveScriptHash(ForgeScript.withOneSignature(address));
}

function getProject(db: DB, id?: string): Project {
  const p = db.projects.find((x) => x.id === id);
  if (!p) throw new HttpError(404, "Project not found.");
  return p;
}

function getTask(db: DB, id?: string): Task {
  const t = db.tasks.find((x) => x.id === id);
  if (!t) throw new HttpError(404, "Task not found.");
  return t;
}

function requireCoordinator(p: Project, s: Session) {
  if (s.pkh !== p.coordinatorPkh) throw new HttpError(403, "Only the project coordinator can do this.");
}

/**
 * Commit step: check the signed tx carries exactly the prepared metadata and is signed by
 * the logged-in wallet, submit it to Cardano, and remember when (the audit flags txs that
 * never confirm). Only then is the database updated.
 */
async function verifyAndSubmit(
  input: ActionInput,
  s: Session,
  metadata: ChainEvent | ChainEvent[],
  deliveries?: { unit: string; recipient: string }[],
): Promise<string> {
  const expectedHash = verifySignedTx(input.signedTx, { metadata, signerPkh: s.pkh, deliveries });
  const txHash = await submitTx(input.signedTx!);
  if (txHash !== expectedHash) throw new HttpError(500, "Submitted tx hash mismatch.");
  updateDb((d) => {
    d.submittedAt = { ...(d.submittedAt ?? {}), [txHash]: new Date().toISOString() };
  });
  return txHash;
}

function clean(s: unknown, max: number, label: string): string {
  const v = typeof s === "string" ? s.trim() : "";
  if (!v) throw new HttpError(400, `${label} is required.`);
  if (v.length > max) throw new HttpError(400, `${label} is too long (max ${max}).`);
  return v;
}

const MAX_BATCH = 10;

/** Parts echoed back by the browser must look exactly like the ones prepare made (A, B, C… with short names). */
function validParts(parts: unknown): Project["parts"] {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 8) throw new HttpError(400, "Bad draft.");
  return parts.map((p, i) => {
    const name = typeof p?.name === "string" ? p.name.trim() : "";
    if (p?.id !== String.fromCharCode(65 + i) || !name || name.length > 40) throw new HttpError(400, "Bad draft.");
    return { id: p.id, name };
  });
}

/** Validate a list of new tasks and give them ids. */
function newTasks(p: Pick<Project, "id" | "parts">, raw: ActionInput["tasks"]): Task[] {
  const list = (raw ?? []).filter((t) => t && typeof t.title === "string" && t.title.trim());
  if (list.length > MAX_BATCH) throw new HttpError(400, `At most ${MAX_BATCH} tasks per transaction.`);
  return list.map((t) => {
    if (!p.parts.some((x) => x.id === t.partId)) throw new HttpError(400, `Unknown part "${t.partId}".`);
    return {
      id: shortId(),
      projectId: p.id,
      partId: t.partId,
      title: clean(t.title, 120, "Title"),
      description: typeof t.description === "string" ? t.description.trim().slice(0, 2000) : "",
      status: "open",
      txs: {},
      createdAt: new Date().toISOString(),
    };
  });
}

/** Re-check tasks echoed back by the browser at commit time. */
function checkDraftTasks(p: Pick<Project, "id" | "parts">, tasks: unknown, db: DB): Task[] {
  if (!Array.isArray(tasks) || tasks.length > MAX_BATCH) throw new HttpError(400, "Bad draft.");
  return (tasks as Task[]).map((t) => {
    if (t.projectId !== p.id || !p.parts.some((x) => x.id === t.partId) || db.tasks.some((x) => x.id === t.id))
      throw new HttpError(400, "Bad draft.");
    return {
      id: String(t.id),
      projectId: p.id,
      partId: t.partId,
      title: clean(t.title, 120, "Title"),
      description: String(t.description ?? "").slice(0, 2000),
      status: "open",
      txs: {},
      createdAt: String(t.createdAt),
    };
  });
}

const createdEvent = (t: Task) => ev({ ev: "created", p: t.projectId, part: t.partId, t: t.id, h: taskHash(t) });

// Commits run one at a time. Otherwise two members claiming the same task at the same
// moment could both pass the "task is open" check before either is saved.
let commitQueue: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(fn: () => Promise<T>): Promise<T> {
  const run = commitQueue.then(fn, fn);
  commitQueue = run.catch(() => undefined);
  return run;
}

export function runAction(input: ActionInput, s: Session): Promise<Prepared | { ok: true; txHash: string }> {
  return input.step === "commit" ? oneAtATime(() => runActionNow(input, s)) : runActionNow(input, s);
}

async function runActionNow(input: ActionInput, s: Session): Promise<Prepared | { ok: true; txHash: string }> {
  const db = readDb();
  const commit = input.step === "commit";

  switch (input.action) {
    case "createProject": {
      let draft: Project;
      let tasks: Task[];
      if (!commit) {
        const name = clean(input.name, 80, "Project name");
        const partNames = (input.parts ?? []).map((x) => x.trim()).filter(Boolean);
        if (partNames.length < 1 || partNames.length > 8) throw new HttpError(400, "Give 1 to 8 parts.");
        draft = {
          id: shortId(),
          name,
          coordinatorPkh: s.pkh,
          coordinatorAddress: s.address,
          policyId: policyFor(s.address),
          parts: partNames.map((n, i) => ({ id: String.fromCharCode(65 + i), name: n.slice(0, 40).trim() })),
          txHash: "",
          createdAt: new Date().toISOString(),
        };
        tasks = newTasks(draft, input.tasks);
      } else {
        const raw = input.draft as unknown as Project & { tasks?: Task[] };
        draft = {
          id: String(raw.id),
          name: clean(raw.name, 80, "Project name"),
          coordinatorPkh: raw.coordinatorPkh,
          coordinatorAddress: s.address,
          policyId: raw.policyId,
          parts: validParts(raw.parts),
          txHash: "",
          createdAt: String(raw.createdAt),
        };
        if (draft.coordinatorPkh !== s.pkh || draft.policyId !== policyFor(s.address))
          throw new HttpError(400, "Draft does not match your wallet.");
        if (!/^[a-z0-9]{6}$/.test(draft.id)) throw new HttpError(400, "Bad draft.");
        if (db.projects.some((p) => p.id === draft.id)) throw new HttpError(409, "Project already exists.");
        tasks = checkDraftTasks(draft, raw.tasks ?? [], db);
      }
      // Project registration first, then its tasks, all in one transaction.
      const metadata = [ev({ ev: "project", p: draft.id, c: s.pkh, pol: draft.policyId, h: projectHash(draft) }), ...tasks.map(createdEvent)];
      if (!commit)
        return { metadata, draft: { ...draft, tasks } as unknown as Record<string, unknown>, tx: { kind: "plain" } };
      const txHash = await verifyAndSubmit(input, s, metadata);
      updateDb((d) => {
        d.projects.push({ ...draft, txHash });
        d.tasks.push(...tasks.map((t) => ({ ...t, txs: { created: txHash } })));
      });
      return { ok: true, txHash };
    }

    case "grant": {
      const p = getProject(db, input.projectId);
      requireCoordinator(p, s);
      const rows = input.grants ?? (input.memberAddress ? [{ memberAddress: input.memberAddress, partId: input.partId ?? "" }] : []);
      if (rows.length === 0) throw new HttpError(400, "Add at least one member and part.");
      if (rows.length > MAX_BATCH) throw new HttpError(400, `At most ${MAX_BATCH} grants per transaction.`);
      const seen = new Set<string>();
      const grants = rows.map((r) => {
        if (!p.parts.some((x) => x.id === r.partId)) throw new HttpError(400, `Unknown part "${r.partId}".`);
        const memberAddress = clean(r.memberAddress, 200, "Member address");
        const memberPkh = pkhOf(memberAddress);
        if (!memberPkh || !memberAddress.startsWith("addr_test1"))
          throw new HttpError(400, `Not a valid preprod wallet address: ${memberAddress.slice(0, 20)}…`);
        if (memberPkh === p.coordinatorPkh) throw new HttpError(400, "The coordinator already has full access.");
        const key = `${r.partId}:${memberPkh}`;
        if (seen.has(key)) throw new HttpError(400, "The same member and part is listed twice.");
        seen.add(key);
        if (db.grants.some((g) => g.projectId === p.id && g.partId === r.partId && g.memberPkh === memberPkh && g.active))
          throw new HttpError(409, `${memberAddress.slice(0, 16)}… already has access to part ${r.partId}.`);
        // Reuse the name given earlier for this member if none is typed now.
        const typed = typeof r.memberName === "string" ? r.memberName.trim().slice(0, 60) : "";
        const earlier = db.grants.find((g) => g.projectId === p.id && g.memberPkh === memberPkh && g.memberName)?.memberName;
        const memberName = typed || earlier || "";
        return { partId: r.partId, memberAddress, memberPkh, memberName, unit: partUnit(p.policyId, p.id, r.partId) };
      });
      const metadata = grants.map((g) => ev({ ev: "granted", p: p.id, part: g.partId, m: g.memberPkh }));
      if (!commit)
        return {
          metadata,
          draft: {},
          tx: { kind: "mint", mints: grants.map((g) => ({ unit: g.unit, tokenNameHex: g.unit.slice(56), recipient: g.memberAddress })) },
        };
      const txHash = await verifyAndSubmit(
        input,
        s,
        metadata,
        grants.map((g) => ({ unit: g.unit, recipient: g.memberAddress })),
      );
      updateDb((d) =>
        d.grants.push(
          ...grants.map((g) => ({
            projectId: p.id,
            partId: g.partId,
            memberPkh: g.memberPkh,
            memberAddress: g.memberAddress,
            memberName: g.memberName || undefined,
            active: true,
            txHash,
          })),
        ),
      );
      return { ok: true, txHash };
    }

    case "revoke": {
      const p = getProject(db, input.projectId);
      requireCoordinator(p, s);
      const g = db.grants.find(
        (x) => x.projectId === p.id && x.partId === input.partId && x.memberPkh === input.memberPkh && x.active,
      );
      if (!g) throw new HttpError(404, "No active grant to revoke.");
      const metadata = ev({ ev: "revoked", p: p.id, part: g.partId, m: g.memberPkh });
      if (!commit) return { metadata, draft: {}, tx: { kind: "plain" } };
      const txHash = await verifyAndSubmit(input, s, metadata);
      updateDb((d) => {
        const gg = d.grants.find((x) => x.projectId === p.id && x.partId === g.partId && x.memberPkh === g.memberPkh && x.active);
        if (gg) Object.assign(gg, { active: false, revokeTxHash: txHash });
      });
      return { ok: true, txHash };
    }

    case "createTasks": {
      const p = getProject(db, input.projectId);
      requireCoordinator(p, s);
      const tasks = commit ? checkDraftTasks(p, (input.draft as { tasks?: unknown })?.tasks, db) : newTasks(p, input.tasks);
      if (tasks.length === 0) throw new HttpError(400, "Add at least one task with a title.");
      const metadata = tasks.map(createdEvent);
      if (!commit) return { metadata, draft: { tasks } as unknown as Record<string, unknown>, tx: { kind: "plain" } };
      const txHash = await verifyAndSubmit(input, s, metadata);
      updateDb((d) => d.tasks.push(...tasks.map((t) => ({ ...t, txs: { created: txHash } }))));
      return { ok: true, txHash };
    }

    case "claim":
    case "complete":
    case "confirm":
    case "reject":
    case "reopen":
    case "unclaim": {
      const t = getTask(db, input.taskId);
      const p = getProject(db, t.projectId);
      const unit = partUnit(p.policyId, p.id, t.partId);
      let deliverable = "";
      let reason = "";

      switch (input.action) {
        case "claim": {
          if (t.status !== "open") throw new HttpError(409, "Task is not open.");
          if (s.pkh === p.coordinatorPkh) throw new HttpError(403, "Coordinators confirm work; members claim it.");
          const parts = await accessibleParts(p, db, s);
          if (!parts.includes(t.partId)) throw new HttpError(403, "You do not hold the access token for this part.");
          break;
        }
        case "complete": {
          if (t.status !== "claimed") throw new HttpError(409, "Task is not claimed.");
          if (t.claimedBy !== s.pkh) throw new HttpError(403, "Only the member who claimed this task can complete it.");
          deliverable = typeof input.deliverable === "string" ? input.deliverable.trim().slice(0, 500) : "";
          const parts = await accessibleParts(p, db, s);
          if (!parts.includes(t.partId)) throw new HttpError(403, "Your access to this part was revoked.");
          break;
        }
        case "confirm":
          requireCoordinator(p, s);
          if (t.status !== "completed") throw new HttpError(409, "Task is not completed yet.");
          break;
        case "reject":
          requireCoordinator(p, s);
          if (t.status !== "completed") throw new HttpError(409, "Only completed work can be sent back.");
          reason = typeof input.reason === "string" ? input.reason.trim().slice(0, 300) : "";
          break;
        case "reopen":
          requireCoordinator(p, s);
          if (t.status !== "claimed" && t.status !== "completed") throw new HttpError(409, "Only claimed or completed tasks can be reopened.");
          break;
        case "unclaim":
          if (t.status !== "claimed") throw new HttpError(409, "Task is not claimed.");
          if (t.claimedBy !== s.pkh) throw new HttpError(403, "Only the member who claimed this task can give it up.");
          break;
      }

      const name = (
        { claim: "claimed", complete: "completed", confirm: "confirmed", reject: "rejected", reopen: "reopened", unclaim: "unclaimed" } as const
      )[input.action];
      const metadata = ev({
        ev: name,
        p: p.id,
        part: t.partId,
        t: t.id,
        h: taskHash(t),
        ...(deliverable ? { d: sha256(deliverable) } : {}),
        ...(reason ? { r: sha256(reason) } : {}),
      });
      // Members spend and return their part token when doing work (claim/complete): on-chain proof
      // they held access. Giving a task up needs no proof of access, so a revoked member can still do it.
      const tx: Prepared["tx"] =
        input.action === "claim" || input.action === "complete" ? { kind: "withToken", unit } : { kind: "plain" };
      if (!commit) return { metadata, draft: {}, tx };

      const txHash = await verifyAndSubmit(input, s, metadata);
      updateDb((d) => {
        const tt = getTask(d, t.id);
        switch (input.action) {
          case "claim":
            tt.status = "claimed";
            tt.claimedBy = s.pkh;
            break;
          case "complete":
            tt.status = "completed";
            if (deliverable) tt.deliverable = deliverable;
            else delete tt.deliverable;
            delete tt.rejectReason;
            break;
          case "confirm":
            tt.status = "confirmed";
            break;
          case "reject":
            tt.status = "claimed";
            delete tt.deliverable;
            tt.rejectReason = reason; // "" = sent back without a reason (still shows the "sent back" note)
            break;
          case "reopen":
          case "unclaim":
            tt.status = "open";
            delete tt.claimedBy;
            delete tt.deliverable;
            delete tt.rejectReason;
            break;
        }
        tt.txs[name] = txHash;
      });
      return { ok: true, txHash };
    }

    default:
      throw new HttpError(400, "Unknown action.");
  }
}
