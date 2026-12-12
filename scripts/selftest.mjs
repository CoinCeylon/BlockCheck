// Offline self-test: builds the same transactions the app builds, using a throwaway
// in-memory wallet and fake UTxOs. Nothing is submitted. Run: node scripts/selftest.mjs
import { MeshWallet, MeshTxBuilder, ForgeScript, resolveScriptHash, deserializeAddress, checkSignature } from "@meshsdk/core";

const words = MeshWallet.brew();
const w = new MeshWallet({ networkId: 0, key: { type: "mnemonic", words } });
await w.init();
const addr = await w.getChangeAddress();
const pkh = deserializeAddress(addr).pubKeyHash;
console.log("address", addr.slice(0, 20) + "…", "pkh", pkh);

// login signature
const msg = `TaskChain login\naddress: ${addr}\nissued: ${new Date().toISOString()}`;
const sig = await w.signData(msg, addr);
console.log("login signature valid:", await checkSignature(msg, sig, addr));
console.log("tampered message rejected:", !(await checkSignature(msg + "x", sig, addr)));

const forging = ForgeScript.withOneSignature(addr);
const policy = resolveScriptHash(forging);
const nameHex = Buffer.from("TC.ab12cd.A").toString("hex");
const unit = policy + nameHex;
console.log("policy", policy);

const fake = (i, amount) => ({ input: { txHash: String(i).repeat(64).slice(0, 64), outputIndex: 0 }, output: { address: addr, amount } });
const meta = { app: "taskchain", v: 1, ev: "granted", p: "ab12cd", part: "A", m: pkh };

// mint
let tx = new MeshTxBuilder({ network: "preprod", evaluator: null });
let unsigned = await tx.mint("1", policy, nameHex).mintingScript(forging)
  .txOut(addr, [{ unit: "lovelace", quantity: "1500000" }, { unit, quantity: "1" }])
  .requiredSignerHash(pkh)
  .metadataValue(6729, meta).changeAddress(addr)
  .selectUtxosFrom([fake(1, [{ unit: "lovelace", quantity: "10000000" }])]).complete();
let signed = await w.signTx(unsigned, true);
console.log("mint tx built+signed, bytes:", signed.length / 2);

// withToken: must pick the token utxo
tx = new MeshTxBuilder({ network: "preprod", evaluator: null });
unsigned = await tx.txOut(addr, [{ unit: "lovelace", quantity: "1500000" }, { unit, quantity: "1" }])
  .metadataValue(6729, { ...meta, ev: "claimed", t: "t1", h: "a".repeat(64) }).changeAddress(addr)
  .selectUtxosFrom([fake(2, [{ unit: "lovelace", quantity: "10000000" }]), fake(3, [{ unit: "lovelace", quantity: "1500000" }, { unit, quantity: "1" }])])
  .complete();
const body = tx.meshTxBuilderBody;
console.log("withToken inputs:", body.inputs.map((i) => i.txIn.txHash.slice(0, 4)), "(must include 3333)");

// batched mint: Part A to two members + Part B to one, in one tx
const unitB = policy + Buffer.from("TC.ab12cd.B").toString("hex");
tx = new MeshTxBuilder({ network: "preprod", evaluator: null });
tx.mint("2", policy, nameHex).mintingScript(forging).mint("1", policy, unitB.slice(56)).mintingScript(forging);
for (const [u] of [[unit], [unit], [unitB]]) tx.txOut(addr, [{ unit: "lovelace", quantity: "1500000" }, { unit: u, quantity: "1" }]);
unsigned = await tx.requiredSignerHash(pkh)
  .metadataValue(6729, [meta, { ...meta, part: "B" }, { ...meta, ev: "created", t: "t2", h: "b".repeat(64) }])
  .changeAddress(addr).selectUtxosFrom([fake(4, [{ unit: "lovelace", quantity: "20000000" }])]).complete();
signed = await w.signTx(unsigned, true);
console.log("batched mint (3 tokens, 3 events) built+signed, bytes:", signed.length / 2);
