// Server-only helpers: wallet login check, address parsing, Blockfrost access.
import { checkSignature, deserializeAddress } from "@meshsdk/core";
import { loginMessage } from "./shared";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function handleError(e: unknown): Response {
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  console.error(e);
  return json({ error: e instanceof Error ? e.message : "Server error" }, 500);
}

/** Payment key hash of an address. Identifies a wallet across its addresses' stake parts. */
export function pkhOf(address: string): string {
  try {
    return deserializeAddress(address).pubKeyHash;
  } catch {
    return "";
  }
}

export interface Session {
  address: string;
  pkh: string;
}

/**
 * Every request carries the wallet's login signature (CIP-30 signData) in headers.
 * We verify it each time, so the server keeps no session state.
 */
export async function requireSession(req: Request): Promise<Session> {
  const address = req.headers.get("x-address");
  const issued = req.headers.get("x-issued");
  const key = req.headers.get("x-key");
  const signature = req.headers.get("x-signature");
  if (!address || !issued || !key || !signature) throw new HttpError(401, "Connect your wallet and sign in first.");

  const age = Date.now() - Date.parse(issued);
  if (!(age >= -60_000 && age < 24 * 3600_000)) throw new HttpError(401, "Login expired. Sign in again.");

  const ok = await checkSignature(loginMessage(address, issued), { key, signature }, address);
  if (!ok) throw new HttpError(401, "Invalid wallet signature.");
  return { address, pkh: pkhOf(address) };
}

// ---------- Blockfrost ----------

const BF_URL = "https://cardano-preprod.blockfrost.io/api/v0";
const cache = new Map<string, unknown>(); // confirmed tx data never changes, so cache forever

export async function blockfrost<T>(pathname: string, { cacheable = false } = {}): Promise<T | null> {
  const key = process.env.BLOCKFROST_PROJECT_ID;
  if (!key) throw new HttpError(500, "BLOCKFROST_PROJECT_ID is not set. Copy .env.example to .env.local.");
  if (cacheable && cache.has(pathname)) return cache.get(pathname) as T;

  const res = await fetch(BF_URL + pathname, { headers: { project_id: key }, cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new HttpError(502, `Blockfrost ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as T;
  if (cacheable) cache.set(pathname, data);
  return data;
}

/** Addresses that currently hold a token (unit = policyId + hex name). */
export async function holdersOf(unit: string): Promise<string[]> {
  const rows = await blockfrost<{ address: string; quantity: string }[]>(`/assets/${unit}/addresses`);
  return (rows ?? []).filter((r) => r.quantity !== "0").map((r) => r.address);
}
