// Shared by the browser and the server. No secrets in here.

/** Transaction metadata label that marks every TaskChain transaction on Cardano. */
export const METADATA_LABEL = 6729;
export const APP_TAG = "taskchain";
export const NETWORK = "preprod" as const;
export const EXPLORER_TX = "https://preprod.cardanoscan.io/transaction/";

export type EventType =
  | "project" // coordinator registers a project (and its token policy)
  | "granted" // coordinator mints a part-access token to a member
  | "revoked" // coordinator revokes a member's access to a part
  | "created" // coordinator creates a task (hash anchors its content)
  | "claimed" // member with the part token claims a task
  | "completed" // the claimer marks it complete
  | "confirmed" // coordinator confirms completion
  | "rejected" // coordinator sends completed work back (completed -> claimed)
  | "reopened" // coordinator frees a task (claimed/completed -> open)
  | "unclaimed"; // the claimer gives the task up (claimed -> open)

/**
 * What goes on-chain. Cardano metadata strings must be <= 64 bytes, so we keep
 * short keys and store key hashes (56 hex chars) instead of full addresses.
 */
export interface ChainEvent {
  app: typeof APP_TAG;
  v: 1;
  ev: EventType;
  p: string; // project id
  part?: string; // part id
  t?: string; // task id
  h?: string; // sha256 of the task record, or of the project name + parts for "project" (64 hex chars)
  d?: string; // sha256 of the deliverable (completed only)
  r?: string; // sha256 of the rejection reason (rejected only)
  m?: string; // member payment key hash (granted / revoked)
  c?: string; // coordinator payment key hash (project)
  pol?: string; // token policy id (project)
}

export type TaskStatus = "open" | "claimed" | "completed" | "confirmed";

export interface Part {
  id: string;
  name: string;
}

export interface Project {
  id: string;
  name: string;
  coordinatorPkh: string;
  coordinatorAddress: string;
  policyId: string;
  parts: Part[];
  txHash: string;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  partId: string;
  title: string;
  description: string;
  status: TaskStatus;
  claimedBy?: string; // payment key hash
  deliverable?: string;
  /** Why the coordinator sent the work back (shown until the task is completed again). */
  rejectReason?: string;
  /** Latest tx for each event type. */
  txs: Partial<Record<EventType, string>>;
  createdAt: string;
}

export interface Grant {
  projectId: string;
  partId: string;
  memberPkh: string;
  memberAddress: string;
  /** Display name. Off-chain only: personal data never goes on the public chain. */
  memberName?: string;
  active: boolean;
  txHash: string;
  revokeTxHash?: string;
}

/** Token name for a part, e.g. "TC.ab12cd.A". Must be <= 32 bytes. */
export function partTokenName(projectId: string, partId: string): string {
  return `TC.${projectId}.${partId}`;
}

export function utf8ToHex(s: string): string {
  return Array.from(new TextEncoder().encode(s))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function partUnit(policyId: string, projectId: string, partId: string): string {
  return policyId + utf8ToHex(partTokenName(projectId, partId));
}

export function shortId(len = 6): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/** The message a wallet signs to log in. Valid for one day. */
export function loginMessage(address: string, issuedAt: string): string {
  return `TaskChain login\naddress: ${address}\nissued: ${issuedAt}`;
}
