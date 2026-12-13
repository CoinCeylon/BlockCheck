// Server-side check of a signed transaction BEFORE it reaches the chain.
// The browser no longer submits transactions itself: it hands the signed tx to the
// server, which checks it carries exactly the event(s) the server prepared, is signed
// by the logged-in wallet, and (for mints) delivers the tokens, then submits it.
import { Ed25519PublicKey, Transaction } from "@meshsdk/core-cst";
import { HttpError, pkhOf } from "./server";
import { METADATA_LABEL, type ChainEvent } from "./shared";

/** Convert Cardano metadata (Maps, bigints, bytes) into plain JSON values. */
function toJs(m: unknown): unknown {
  if (typeof m === "bigint") return Number(m);
  if (m instanceof Map) return Object.fromEntries([...m.entries()].map(([k, v]) => [String(k), toJs(v)]));
  if (Array.isArray(m)) return m.map(toJs);
  if (m instanceof Uint8Array) return Buffer.from(m).toString("hex");
  return m;
}

/** JSON with sorted keys and no undefined fields, so two objects compare by content. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v);
}

export interface Expect {
  metadata: ChainEvent | ChainEvent[];
  signerPkh: string;
  /** For mints: each receiver must get one unit of the token. */
  deliveries?: { unit: string; recipient: string }[];
}

/** Returns the tx hash if the signed tx matches what we expect; throws otherwise. */
export function verifySignedTx(signedTx: unknown, expect: Expect): string {
  if (typeof signedTx !== "string" || !/^[0-9a-f]+$/i.test(signedTx) || signedTx.length > 32_000)
    throw new HttpError(400, "Missing or malformed signed transaction.");

  let tx: Transaction;
  try {
    tx = Transaction.fromCbor(signedTx as never);
  } catch {
    throw new HttpError(400, "Could not read the signed transaction.");
  }
  const core = tx.toCore();

  // 1. Metadata must be exactly what the server prepared.
  const onTx = toJs(core.auxiliaryData?.blob?.get(BigInt(METADATA_LABEL)));
  if (canonical(onTx) !== canonical(expect.metadata))
    throw new HttpError(400, "The transaction's TaskChain record doesn't match what the server prepared.");

  // 2. The logged-in wallet must have signed it.
  const signers = [...(tx.witnessSet().vkeys()?.values() ?? [])].map((w) => Ed25519PublicKey.fromHex(w.vkey()).hash().hex());
  if (!signers.includes(expect.signerPkh as never))
    throw new HttpError(403, "The transaction is not signed by the logged-in wallet.");

  // 3. Mints must actually deliver each access token to its member.
  for (const d of expect.deliveries ?? []) {
    const ok = core.body.outputs.some(
      (o) => pkhOf(o.address) === pkhOf(d.recipient) && (o.value.assets?.get(d.unit as never) ?? 0n) >= 1n,
    );
    if (!ok) throw new HttpError(400, "The transaction doesn't deliver the access token to the member.");
  }

  return tx.getId();
}

/** Submit through Blockfrost. Returns the tx hash. */
export async function submitTx(signedTx: string): Promise<string> {
  const key = process.env.BLOCKFROST_PROJECT_ID;
  if (!key) throw new HttpError(500, "BLOCKFROST_PROJECT_ID is not set.");
  const res = await fetch("https://cardano-preprod.blockfrost.io/api/v0/tx/submit", {
    method: "POST",
    headers: { project_id: key, "Content-Type": "application/cbor" },
    body: Buffer.from(signedTx, "hex"),
  });
  const text = await res.text();
  if (!res.ok) throw new HttpError(400, `Cardano rejected the transaction: ${text}`);
  return JSON.parse(text) as string;
}
