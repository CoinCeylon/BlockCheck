# How the code works (team guide)

Read this once, top to bottom. It's enough to explain any part of the app to a judge.

## Cardano in 6 ideas
1. **Wallet** = a key pair. Your **address** (`addr_test1…`) is derived from the public key. The **payment key hash (pkh)** is a 56-character ID of that key. We use the pkh as the "user ID" everywhere.
2. **UTxO:** your balance is a set of "coins" (unspent outputs). A transaction spends some UTxOs and creates new ones. Each UTxO can be spent only once.
3. **Native tokens:** any UTxO can carry tokens besides ADA. A token's ID is `policyId + name`.
4. **Minting policy:** the rule for who can create a token. Ours is a *native script*, "must be signed by the coordinator's key" (`ForgeScript.withOneSignature`). So only the coordinator can mint `TC.<project>.<part>` tokens.
5. **Metadata:** a transaction can carry a small JSON note (strings ≤ 64 bytes). It costs a tiny fee and stays on the chain permanently. That is our event log.
6. **Signing:** only the wallet owner can sign. `signTx` is for transactions and costs a fee. `signData` is for a message and is free; we use it for login.

## Life of one action (e.g. "Claim")
1. `components/App.tsx` → `act()` sends `{action:"claim", step:"prepare"}` to `/api/action`.
2. `lib/actions.ts` checks the rules (task is open, you aren't the coordinator, you hold the Part token via `lib/access.ts`) and returns:
   - `metadata`: the JSON to write on-chain
   - `tx.kind = "withToken"`: "include your part token in the tx"
3. `lib/wallet.ts` → `signEvent()` builds the transaction with Mesh's `MeshTxBuilder`. It sends the token back to yourself, which proves you held it, and attaches the metadata. The wallet pops up and you sign. **The browser does not submit it.**
4. `act()` sends `step:"commit"` with the **signed transaction**. `lib/verifyTx.ts` on the server:
   - re-checks the rules (for example, that the task is still open);
   - checks the transaction's metadata is **exactly** what the server prepared;
   - checks it is **signed by the logged-in wallet**;
   - for mints, checks each access token really goes to the member.

   Only then does the server submit the transaction to Cardano (via Blockfrost) and save it in `data/db.json`. So nobody can mark a task done with a made-up transaction hash, or with a transaction that says something else.

## The audit (`lib/audit.ts`), our main "why blockchain" answer
1. Fetch every transaction with metadata label `6729` from Blockfrost and keep this project's events.
2. Replay them in block order, applying the rules:
   - `project` must be signed by the coordinator it names.
   - `granted` / `revoked` / `created` / `confirmed` must be signed by the coordinator.
   - `claimed` / `completed` must come from a member with an active grant, who also **spent the part token in that tx**.
   - Status must move open → claimed → completed → confirmed, and only the claimer can complete.
3. Anything that breaks a rule is shown as **REJECTED**, even if someone wrote it to the chain directly without our app.
4. Compare the rebuilt state with `data/db.json`:
   - Task hash mismatch (title, description, part) → **TAMPERED**.
   - Deliverable: `completed` events carry `d` = SHA-256 of the deliverable note. If the database's deliverable doesn't match → **TAMPERED**.
   - Project name and parts: the `project` event carries `h` = SHA-256 of the project id, name and parts. A renamed project or part → **TAMPERED**. Projects created before this check show "not anchored".
   - A transaction hash in the database that isn't on-chain is "pending" for 10 minutes after the server submitted it. After that, or if the server never submitted it, it is flagged as **never reached the chain**.
   - Member names are deliberately **not** anchored. They're personal data, kept off-chain and editable.
   - Status mismatch, a task missing from the chain, or a task deleted from the database are flagged too.

## File map
| File | What it does |
|---|---|
| `lib/shared.ts` | Types, metadata format, token naming (browser + server) |
| `lib/wallet.ts` | Browser: connect wallet, login signature, build/sign/submit txs |
| `lib/actions.ts` | Server: rules for every action (prepare/commit) |
| `lib/access.ts` | Server: who can see which part (grant + token on-chain) |
| `lib/audit.ts` | Server: rebuild history from chain, verify, compare to DB |
| `lib/server.ts` | Server: login check, Blockfrost calls |
| `lib/verifyTx.ts` | Server: inspect a signed tx (metadata, signer, token delivery) and submit it |
| `lib/db.ts` | JSON-file database + task hashing |
| `app/api/**` | HTTP routes |
| `components/App.tsx` | The whole UI |
| `scripts/selftest.mjs` | Offline test of tx building and signatures |

## Known limits (say these honestly if asked)
- The **app** enforces the rules when you use it; the **chain** gives the evidence and the audit. Making the chain itself enforce them needs an Aiken validator, which is on the roadmap.
- Tokens can be transferred. The audit only accepts a token spent by a wallet that was granted that part, so a passed-on token doesn't count.
- Revoking access doesn't remove the token from the member's wallet (the coordinator can't take it). It records a `revoked` event, and both the app and the audit treat that member as having no access.
- Everything on Cardano is public, so we only put hashes and IDs on-chain, never task text. Hiding *who* has access is the Midnight roadmap item.
- The transaction builder uses Mesh's built-in protocol parameters. If a wallet ever rejects a transaction for "fee too small", that's the place to look (give `MeshTxBuilder` a fetcher).
