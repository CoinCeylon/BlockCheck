"use client";
// Browser-side Cardano code: connect a CIP-30 wallet (Lace, Eternl...), sign in,
// and build/sign/submit the TaskChain transactions.
import { BrowserWallet, ForgeScript, MeshTxBuilder, deserializeAddress } from "@meshsdk/core";
import { METADATA_LABEL, loginMessage, type ChainEvent } from "./shared";

export interface Login {
  address: string;
  issued: string;
  key: string;
  signature: string;
}

let wallet: BrowserWallet | null = null;

export function installedWallets() {
  return BrowserWallet.getInstalledWallets();
}

export async function connect(name: string): Promise<{ address: string; networkId: number }> {
  wallet = await BrowserWallet.enable(name);
  const networkId = await wallet.getNetworkId();
  const address = await wallet.getChangeAddress();
  return { address, networkId };
}

/** Sign a login message (no transaction, no fee). The server checks this signature on every request. */
export async function signIn(address: string): Promise<Login> {
  if (!wallet) throw new Error("Connect a wallet first.");
  const issued = new Date().toISOString();
  const sig = await wallet.signData(loginMessage(address, issued), address);
  return { address, issued, key: sig.key, signature: sig.signature };
}

export interface TxPlan {
  kind: "plain" | "mint" | "withToken";
  unit?: string;
  mints?: { unit: string; tokenNameHex: string; recipient: string }[];
}

/**
 * Build and sign one TaskChain transaction. The server verifies and submits it.
 * - plain:     metadata only (sends 1 ADA back to yourself so the tx has an output)
 * - mint:      coordinator mints part-access tokens (one per member/part) in a single tx
 * - withToken: member spends their part token and sends it straight back to themselves,
 *              which proves on-chain that they held it when they acted
 */
// UTxOs our own recent txs spent. Wallets (and Blockfrost) may still list them
// until the tx confirms, and reusing one makes the node reject the tx ("All inputs are spent").
const recentlySpent = new Map<string, number>(); // "txHash#index" -> time spent
const ref = (u: { input: { txHash: string; outputIndex: number } }) => `${u.input.txHash}#${u.input.outputIndex}`;

/**
 * @param liveRefs asks the server which UTxOs of these addresses are unspent on-chain right now.
 */
export async function signEvent(
  metadata: ChainEvent | ChainEvent[],
  plan: TxPlan,
  liveRefs?: (addresses: string[]) => Promise<Set<string>>,
): Promise<{ signedTx: string; markSpent: () => void }> {
  if (!wallet) throw new Error("Connect a wallet first.");
  const address = await wallet.getChangeAddress();
  let utxos = await wallet.getUtxos();
  if (utxos.length === 0) throw new Error("This wallet has no test ADA. Get some from the Cardano preprod faucet.");

  for (const [k, t] of recentlySpent) if (Date.now() - t > 10 * 60_000) recentlySpent.delete(k);
  utxos = utxos.filter((u) => !recentlySpent.has(ref(u)));
  if (liveRefs) {
    try {
      const live = await liveRefs(utxos.map((u) => u.output.address));
      const fresh = utxos.filter((u) => live.has(ref(u)));
      if (fresh.length > 0) utxos = fresh; // if the check finds nothing, fall back to the wallet's view
    } catch {
      /* chain check is best-effort */
    }
  }
  if (utxos.length === 0)
    throw new Error("Your wallet's funds are still tied up in a transaction that is confirming. Wait about a minute and try again.");
  if (plan.kind === "withToken" && !utxos.some((u) => u.output.amount.some((a) => a.unit === plan.unit && a.quantity !== "0")))
    throw new Error(
      "Your access token for this part is still moving in your previous transaction. Wait about 30–60 seconds for it to confirm, then try again. (Nothing was recorded.)",
    );

  const tx = new MeshTxBuilder({ network: "preprod", evaluator: null });

  if (plan.kind === "mint") {
    const forgingScript = ForgeScript.withOneSignature(address);
    const mints = plan.mints ?? [];
    // Mint each token type once (quantity = number of receivers), then send one to each receiver.
    const perUnit = new Map<string, { nameHex: string; count: number }>();
    for (const m of mints) {
      const cur = perUnit.get(m.unit) ?? { nameHex: m.tokenNameHex, count: 0 };
      cur.count++;
      perUnit.set(m.unit, cur);
    }
    for (const [unit, { nameHex, count }] of perUnit) {
      tx.mint(String(count), unit.slice(0, 56), nameHex).mintingScript(forgingScript);
    }
    for (const m of mints) {
      tx.txOut(m.recipient, [
        { unit: "lovelace", quantity: "1500000" },
        { unit: m.unit, quantity: "1" },
      ]);
    }
    tx.requiredSignerHash(deserializeAddress(address).pubKeyHash);
  } else if (plan.kind === "withToken") {
    tx.txOut(address, [
      { unit: "lovelace", quantity: "1500000" },
      { unit: plan.unit!, quantity: "1" },
    ]);
  } else {
    tx.txOut(address, [{ unit: "lovelace", quantity: "1000000" }]);
  }

  const unsigned = await tx
    .metadataValue(METADATA_LABEL, metadata)
    .changeAddress(address)
    .selectUtxosFrom(utxos)
    .complete();

  const signedTx = await wallet.signTx(unsigned, true);
  // The server checks and submits it; once it has, these UTxOs count as spent.
  const spent = tx.meshTxBuilderBody.inputs.map((i) => `${i.txIn.txHash}#${i.txIn.txIndex}`);
  return { signedTx, markSpent: () => spent.forEach((k) => recentlySpent.set(k, Date.now())) };
}
