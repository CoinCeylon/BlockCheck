// The audit rebuilds a project's history from the Cardano chain ONLY, then
// compares it to our database. It does not trust the app: an event written
// to the chain by anyone, bypassing the app, is checked against the same rules.
import { projectHash, readDb, sha256, taskHash } from "./db";
import { blockfrost, HttpError, pkhOf } from "./server";
import { APP_TAG, METADATA_LABEL, partUnit, type ChainEvent, type TaskStatus } from "./shared";

interface BfAmount {
  unit: string;
  quantity: string;
}
interface BfUtxos {
  inputs: { address: string; amount: BfAmount[]; reference?: boolean; collateral?: boolean }[];
  outputs: { address: string; amount: BfAmount[] }[];
}

export interface AuditEvent {
  txHash: string;
  time: number; // unix seconds
  ev: string;
  part?: string;
  task?: string;
  actorPkh: string;
  valid: boolean;
  reason?: string;
  tokenProof?: boolean; // the signer spent the part token in this tx
}

export interface AuditTask {
  taskId: string;
  title: string;
  part: string;
  chainStatus: TaskStatus | "missing";
  dbStatus: TaskStatus | "missing";
  claimerPkh?: string;
  contentOk: boolean | null; // null = cannot check (missing on one side)
  deliverableOk: boolean | null; // null = task not completed on-chain yet
  ok: boolean; // false = the database disagrees with the chain in some way
  statusOk: boolean;
  problems: string[];
}

export interface AuditReport {
  projectId: string;
  checkedAt: string;
  coordinatorPkh?: string;
  policyId?: string;
  events: AuditEvent[];
  tasks: AuditTask[];
  members: { pkh: string; part: string; active: boolean }[];
  pendingTxs: string[];
  /** Project name + parts vs the hash in the on-chain "project" event. null = registered without a hash. */
  project: { name: string; partsOk: boolean | null; problems: string[] };
  summary: { events: number; invalidEvents: number; tampered: number; ok: boolean };
}

/** This project's transactions, each with its events (one tx may carry several, in order). */
async function projectTxs(projectId: string) {
  const rows: { tx_hash: string; json_metadata: ChainEvent | ChainEvent[] }[] = [];
  for (let page = 1; page < 50; page++) {
    const batch = await blockfrost<{ tx_hash: string; json_metadata: ChainEvent | ChainEvent[] }[]>(
      `/metadata/txs/labels/${METADATA_LABEL}?count=100&page=${page}&order=asc`,
    );
    if (!batch || batch.length === 0) break;
    rows.push(...batch);
    if (batch.length < 100) break;
  }
  return rows
    .map((r) => ({
      tx_hash: r.tx_hash,
      events: (Array.isArray(r.json_metadata) ? r.json_metadata : [r.json_metadata]).filter(
        (m) => m && m.app === APP_TAG && m.p === projectId,
      ),
    }))
    .filter((r) => r.events.length > 0);
}

export async function auditProject(projectId: string): Promise<AuditReport> {
  const db = readDb();
  const dbProject = db.projects.find((p) => p.id === projectId);
  const rows = await projectTxs(projectId);
  if (!dbProject && rows.length === 0) throw new HttpError(404, "No TaskChain project with this id, in the database or on-chain.");

  // Fetch tx details (cached forever: confirmed txs never change).
  const details = await Promise.all(
    rows.map(async (r) => {
      const [tx, utxos] = await Promise.all([
        blockfrost<{ block_time: number; block_height: number; index: number }>(`/txs/${r.tx_hash}`, { cacheable: true }),
        blockfrost<BfUtxos>(`/txs/${r.tx_hash}/utxos`, { cacheable: true }),
      ]);
      return { ...r, tx: tx!, utxos: utxos! };
    }),
  );
  details.sort((a, b) => a.tx.block_height - b.tx.block_height || a.tx.index - b.tx.index);

  let coordinator: string | undefined;
  let policy: string | undefined;
  let projectHashOnChain: string | undefined;
  const grants = new Map<string, boolean>(); // `${part}:${pkh}` -> active
  const chainTasks = new Map<string, { part: string; hash: string; status: TaskStatus; claimer?: string; deliverable?: string; reason?: string }>();
  const events: AuditEvent[] = [];

  for (const d of details) for (const m of d.events) {
    const inputs = d.utxos.inputs.filter((i) => !i.reference && !i.collateral);
    const signers = new Set(inputs.map((i) => pkhOf(i.address)).filter(Boolean));
    const actor = [...signers][0] ?? "";
    const e: AuditEvent = { txHash: d.tx_hash, time: d.tx.block_time, ev: m.ev, part: m.part, task: m.t, actorPkh: actor, valid: true };
    const fail = (reason: string) => {
      e.valid = false;
      e.reason = reason;
    };
    const isCoord = coordinator !== undefined && signers.has(coordinator);
    // For task events, the token that counts is the one for the task's own part (not whatever part the metadata claims).
    const taskPart = m.t ? chainTasks.get(m.t)?.part : undefined;
    const unitPart = taskPart ?? m.part;
    const unit = policy && unitPart ? partUnit(policy, projectId, unitPart) : "";
    const spentToken = (pkh: string) =>
      !!unit && inputs.some((i) => pkhOf(i.address) === pkh && i.amount.some((a) => a.unit === unit && a.quantity !== "0"));

    switch (m.ev) {
      case "project":
        if (coordinator) fail("Project was already registered.");
        else if (!m.c || !signers.has(m.c)) fail("Not signed by the declared coordinator.");
        else {
          coordinator = m.c;
          policy = m.pol;
          projectHashOnChain = m.h;
          e.actorPkh = m.c;
        }
        break;
      case "granted": {
        if (!isCoord) { fail("Only the coordinator can grant access."); break; }
        e.actorPkh = coordinator!;
        const delivered = d.utxos.outputs.some((o) => pkhOf(o.address) === m.m && o.amount.some((a) => a.unit === unit));
        if (!delivered) { fail("Access token was not delivered to the member."); break; }
        grants.set(`${m.part}:${m.m}`, true);
        break;
      }
      case "revoked":
        if (!isCoord) { fail("Only the coordinator can revoke access."); break; }
        e.actorPkh = coordinator!;
        grants.set(`${m.part}:${m.m}`, false);
        break;
      case "created":
        if (!isCoord) { fail("Only the coordinator can create tasks."); break; }
        e.actorPkh = coordinator!;
        if (!m.t || chainTasks.has(m.t)) { fail("Duplicate or missing task id."); break; }
        chainTasks.set(m.t, { part: m.part ?? "", hash: m.h ?? "", status: "open" });
        break;
      case "claimed":
      case "completed": {
        const t = m.t ? chainTasks.get(m.t) : undefined;
        if (!t) { fail("Task was never created on-chain."); break; }
        const member = [...signers].find((pkh) => grants.get(`${t.part}:${pkh}`));
        if (!member) { fail("Signer had no active access grant for this part."); break; }
        e.actorPkh = member;
        e.tokenProof = spentToken(member);
        if (!e.tokenProof) { fail("Signer did not prove possession of the part token."); break; }
        if (m.ev === "claimed") {
          if (t.status !== "open") { fail("Task was not open."); break; }
          t.status = "claimed";
          t.claimer = member;
        } else {
          if (t.status !== "claimed") { fail("Task was not claimed."); break; }
          if (t.claimer !== member) { fail("Only the claimer can complete the task."); break; }
          t.status = "completed";
          t.deliverable = m.d ?? ""; // "" = completed with no deliverable
          t.reason = undefined;
        }
        break;
      }
      case "confirmed": {
        const t = m.t ? chainTasks.get(m.t) : undefined;
        if (!t) { fail("Task was never created on-chain."); break; }
        if (!isCoord) { fail("Only the coordinator can confirm."); break; }
        e.actorPkh = coordinator!;
        if (t.status !== "completed") { fail("Task was not completed."); break; }
        t.status = "confirmed";
        break;
      }
      case "rejected": {
        const t = m.t ? chainTasks.get(m.t) : undefined;
        if (!t) { fail("Task was never created on-chain."); break; }
        if (!isCoord) { fail("Only the coordinator can send work back."); break; }
        e.actorPkh = coordinator!;
        if (t.status !== "completed") { fail("Task was not completed."); break; }
        t.status = "claimed"; // back to the same member
        t.deliverable = undefined;
        t.reason = m.r ?? "";
        break;
      }
      case "reopened": {
        const t = m.t ? chainTasks.get(m.t) : undefined;
        if (!t) { fail("Task was never created on-chain."); break; }
        if (!isCoord) { fail("Only the coordinator can reopen a task."); break; }
        e.actorPkh = coordinator!;
        if (t.status !== "claimed" && t.status !== "completed") { fail("Task was not claimed or completed."); break; }
        Object.assign(t, { status: "open", claimer: undefined, deliverable: undefined, reason: undefined });
        break;
      }
      case "unclaimed": {
        const t = m.t ? chainTasks.get(m.t) : undefined;
        if (!t) { fail("Task was never created on-chain."); break; }
        if (t.status !== "claimed" || !t.claimer) { fail("Task was not claimed."); break; }
        if (!signers.has(t.claimer)) { fail("Only the claimer can give the task up."); break; }
        e.actorPkh = t.claimer;
        Object.assign(t, { status: "open", claimer: undefined, deliverable: undefined, reason: undefined });
        break;
      }
      default:
        fail("Unknown event type.");
    }
    events.push(e);
  }

  // Compare chain state with the database.
  const tasks: AuditTask[] = [];
  const dbTasks = db.tasks.filter((t) => t.projectId === projectId);
  const ids = new Set([...chainTasks.keys(), ...dbTasks.map((t) => t.id)]);
  const onChain = new Set(details.map((d) => d.tx_hash));
  const pendingTxs: string[] = [];
  // A tx not on-chain counts as "pending" only if the server submitted it in the last 10 minutes.
  // Anything older, or never submitted by the server, is a recorded event the chain doesn't have.
  const PENDING_MS = 10 * 60_000;
  const isPending = (h: string) => {
    const at = db.submittedAt?.[h];
    return !!at && Date.now() - Date.parse(at) < PENDING_MS;
  };

  for (const id of ids) {
    const c = chainTasks.get(id);
    const t = dbTasks.find((x) => x.id === id);
    const problems: string[] = [];
    const missing = t ? (Object.values(t.txs).filter((h) => h && !onChain.has(h)) as string[]) : [];
    const pending = missing.filter(isPending);
    const neverConfirmed = missing.filter((h) => !isPending(h));
    pendingTxs.push(...pending);
    if (neverConfirmed.length)
      problems.push(
        `The database cites ${neverConfirmed.length} transaction(s) that never reached the chain (e.g. ${neverConfirmed[0].slice(0, 10)}…).`,
      );

    let contentOk: boolean | null = null;
    let deliverableOk: boolean | null = null;
    let otherTamper = false; // reason / part / claimer mismatches
    if (c && t) {
      contentOk = taskHash(t) === c.hash;
      if (!contentOk) problems.push("Task content in the database does not match the hash recorded on-chain (tampered).");
      if (c.deliverable !== undefined) {
        const dbDeliverable = t.deliverable ? sha256(t.deliverable) : "";
        deliverableOk = dbDeliverable === c.deliverable;
        if (!deliverableOk)
          problems.push(
            c.deliverable ? "Deliverable in the database does not match the hash recorded at completion (tampered)." : "A deliverable was added after the task was completed.",
          );
      }
      if (c.reason !== undefined && (t.rejectReason ? sha256(t.rejectReason) : "") !== c.reason) {
        problems.push("Rejection reason in the database does not match the on-chain record (tampered).");
        otherTamper = true;
      }
      if (t.partId !== c.part) {
        problems.push("Task was moved to a different part.");
        otherTamper = true;
      }
      if (!pending.length && (t.claimedBy ?? "") !== (c.claimer ?? "")) {
        problems.push("Database shows a different claimer than the chain.");
        otherTamper = true;
      }
    } else if (!c && t) {
      problems.push(pending.length ? "Waiting for the creation tx to confirm." : "Task exists in the database but was never anchored on-chain.");
    } else if (c && !t) {
      problems.push("Task is on-chain but was deleted from the database.");
    }
    const chainStatus = c?.status ?? "missing";
    const dbStatus = t?.status ?? "missing";
    const statusOk = (chainStatus === dbStatus || pending.length > 0) && neverConfirmed.length === 0;
    if (!statusOk) problems.push(`Database says "${dbStatus}" but the chain says "${chainStatus}".`);
    tasks.push({
      taskId: id,
      title: t?.title ?? "(deleted)",
      part: t?.partId ?? c?.part ?? "",
      chainStatus,
      dbStatus,
      claimerPkh: c?.claimer,
      contentOk,
      deliverableOk,
      ok: contentOk !== false && deliverableOk !== false && statusOk && !otherTamper && !!t,
      statusOk,
      problems,
    });
  }

  if (dbProject && coordinator && dbProject.coordinatorPkh !== coordinator)
    events.unshift({ txHash: "", time: 0, ev: "project", actorPkh: "", valid: false, reason: "Database coordinator differs from the chain." });

  const invalidEvents = events.filter((e) => !e.valid).length;
  // Project name and parts.
  const projectProblems: string[] = [];
  let partsOk: boolean | null = null;
  if (!dbProject) projectProblems.push("Project is on-chain but missing from the database.");
  else if (projectHashOnChain) {
    partsOk = projectHash(dbProject) === projectHashOnChain;
    if (!partsOk) projectProblems.push("Project name or parts in the database do not match the on-chain record (tampered).");
  }

  const tampered =
    tasks.filter((t) => !t.ok).length +
    (partsOk === false || !dbProject ? 1 : 0);
  return {
    projectId,
    checkedAt: new Date().toISOString(),
    coordinatorPkh: coordinator,
    policyId: policy,
    project: { name: dbProject?.name ?? "(missing)", partsOk, problems: projectProblems },
    events,
    tasks,
    members: [...grants.entries()].map(([k, active]) => {
      const [part, pkh] = k.split(":");
      return { part, pkh, active };
    }),
    pendingTxs,
    summary: { events: events.length, invalidEvents, tampered, ok: tampered === 0 },
  };
}
