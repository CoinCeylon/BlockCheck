// Server-only helpers: wallet login check, address parsing, Demeter Cardano API access.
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

// ---------- Demeter (Blockfrost-compatible Cardano API) ----------

export const DEMETER_API_URL = process.env.DEMETER_API_URL || "https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0";
const cache = new Map<string, unknown>(); // confirmed tx data never changes, so cache forever

export function getDemeterApiKey(): string {
  const key = process.env.DEMETER_API_KEY;
  if (!key) throw new HttpError(500, "DEMETER_API_KEY is not set. Copy .env.example to .env.local.");
  return key;
}

export async function demeter<T>(pathname: string, { cacheable = false } = {}): Promise<T | null> {
  const key = getDemeterApiKey();
  if (cacheable && cache.has(pathname)) return cache.get(pathname) as T;

  const res = await fetch(DEMETER_API_URL + pathname, { headers: { "dmtr-api-key": key }, cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new HttpError(502, `Demeter ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as T;
  if (cacheable) cache.set(pathname, data);
  return data;
}

/** Addresses that currently hold a token (unit = policyId + hex name). */
export async function holdersOf(unit: string): Promise<string[]> {
  const rows = await demeter<{ address: string; quantity: string }[]>(`/assets/${unit}/addresses`);
  return (rows ?? []).filter((r) => r.quantity !== "0").map((r) => r.address);
}
