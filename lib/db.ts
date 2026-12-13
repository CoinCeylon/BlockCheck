// Off-chain store: a plain JSON file (data/db.json).
// Deliberately simple and editable by hand — the audit page uses the chain to
// detect when someone edits it (the "tamper" demo).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Grant, Project, Task } from "./shared";

export interface DB {
  projects: Project[];
  tasks: Task[];
  grants: Grant[];
  /** When the server submitted each tx (hash -> ISO time). Used to flag txs that never confirm. */
  submittedAt?: Record<string, string>;
}

const FILE = path.join(process.cwd(), "data", "db.json");

export function readDb(): DB {
  if (!fs.existsSync(FILE)) return { projects: [], tasks: [], grants: [] };
  return JSON.parse(fs.readFileSync(FILE, "utf8")) as DB;
}

export function writeDb(db: DB): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

/** Run a read-modify-write on the DB. Requests are handled one at a time in dev, so this is enough for a demo. */
export function updateDb<T>(fn: (db: DB) => T): T {
  const db = readDb();
  const result = fn(db);
  writeDb(db);
  return result;
}

/**
 * Hash of the parts of a task that must not change silently.
 * Keys are listed explicitly so the hash is stable regardless of JSON key order.
 */
export function taskHash(t: Pick<Task, "id" | "projectId" | "partId" | "title" | "description">): string {
  const canonical = JSON.stringify([t.id, t.projectId, t.partId, t.title, t.description]);
  return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
}

/** Hash of the project's name and parts, anchored in the on-chain "project" event. */
export function projectHash(p: { id: string; name: string; parts: { id: string; name: string }[] }): string {
  const canonical = JSON.stringify([p.id, p.name, p.parts.map((x) => [x.id, x.name])]);
  return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
}

export function sha256(text: string): string {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}
