# TaskChain — access-controlled Kanban on Cardano

**UniHack 2026 · Team Jiqiren · Category: Business & Digital Services**

TaskChain is a Kanban board for projects that several teams or organisations share. The project is split into **parts**. Each person can only see and work on the parts they were given access to. Every claim, completion and sign-off is recorded on Cardano, so anyone can check who did what.

- **Access is a token.** The coordinator mints a *part-access token* (for example `TC.<project>.A`) to a member's wallet. The board shows a member only the parts whose token they hold.
- **Every step is signed.** Creating, claiming, completing and confirming a task are each a Cardano transaction signed by the person doing it. Each one carries a SHA-256 hash of the task.
- **Anyone can audit.** The Audit page rebuilds the project's history from the blockchain alone. It checks every event against the rules and flags any task whose database record no longer matches its on-chain hash.

## Who it's for
- **University group and capstone projects:** shows supervisors who actually did each part. This is our first pilot audience.
- **Multi-vendor software projects:** several companies deliver parts of one system, and none of them should control the shared record.
- **Open-source and NGO programmes:** contributors and funders need a public, verifiable record of progress.

## Why blockchain (and not Jira or Trello)
On a central board, one admin controls both who has access and what the history says, and can change either silently. With TaskChain:

| Question | Central board | TaskChain |
|---|---|---|
| Who was allowed to work on Part A? | Admin's word | Token grants recorded on-chain, signed by the coordinator |
| Who claimed or completed this task? | Editable log | Transaction signed by that member's wallet, which also spends the part token as proof they held access |
| Was the task changed afterwards? | Can't tell | The content hash on-chain no longer matches → **TAMPERED** |
| What if someone bypasses the app? | They can | The audit applies the rules to the chain itself and rejects invalid events |

## How it's sustained
- Free for education.
- Paid plans for organisations, covering hosting, many projects and exported audit reports.
- An optional verification API for third parties such as funders, clients and examiners.
- Transaction fees are about 0.2 ADA per event. Hosted plans cover them for members.

## How it works
```
Browser (Next.js + Mesh SDK + CIP-30 wallet)          Server (Next.js API routes)
  connect Lace/Eternl, sign login (signData)  ──▶  verify signature on every request
  action ──prepare──────────────────────────────▶  check role/token, return tx metadata
  build tx (mint / metadata / spend token), sign
  ──commit (signed tx)───────────────────────────▶  check metadata + signer + token delivery,
                                                    submit to Cardano preprod (Blockfrost),
                                                    then save to data/db.json
                                                    Audit (public, /audit/<id>): read chain,
                                                    replay rules, compare to db.json
```

On-chain metadata (label `6729`) for every event:
```json
{ "app": "taskchain", "v": 1, "ev": "claimed", "p": "<project>", "part": "A", "t": "<task>", "h": "<sha256 of task>" }
```
Event types: `project`, `granted`, `revoked`, `created`, `claimed`, `completed`, `confirmed`, `rejected`, `reopened`, `unclaimed`. One transaction can carry several events (for example a project and its first tasks).

Only hashes and IDs go on-chain. Task text stays in the database (its SHA-256 is anchored), and member names are never written to the chain.

The token policy is a Cardano native script: *"signed by the coordinator's key"*. Only the coordinator can mint access tokens, and the policy ID is unique to that coordinator.

## Run it locally
Prerequisites: Node.js 20+, and the [Lace](https://www.lace.io) or [Eternl](https://eternl.io) browser wallet **set to the Preprod network**.

1. Get free test ADA from the [Cardano testnet faucet](https://docs.cardano.org/cardano-testnets/tools/faucet) (choose Preprod) for each wallet you'll use.
2. Create a free [Blockfrost](https://blockfrost.io) project on **Cardano preprod**.
3. Set up and start the app:
   ```bash
   npm install
   cp .env.example .env.local      # then paste your Blockfrost project id
   npm run dev                     # http://localhost:3000
   ```
4. Optional offline check (no wallet or network needed):
   ```bash
   node scripts/selftest.mjs
   ```

## Demo walkthrough
1. **Coordinator wallet:**
   - Create a project with parts "Frontend, Backend".
   - Add tasks to both parts.
   - In **Access**, mint the Part A token to Member 1 and the Part B token to Member 2.
2. **Member 1:** sees only Part A, with Part B locked. Claims a task, then marks it complete.
3. **Coordinator:** rejects it with a reason (it goes back to Member 1), then confirms it after Member 1 completes it again.
4. **Audit tab:** shows the full on-chain history, "token held ✔" on the member events, and "Database matches the on-chain record". Copy the **public link**: it opens the same audit with no wallet.
5. **Tamper:** edit a task title or deliverable in `data/db.json`, then click Re-verify. The task shows as **TAMPERED**.

Tip: after a member claims or completes, wait 30–60 s before that member's next action, while their part token confirms in the previous transaction.

## Roadmap
- **Aiken validator** so the chain itself enforces claim, complete and confirm, not just the audit.
- **Midnight:** prove you hold access to a part without revealing which wallet you are (zero-knowledge), and keep private task data shielded.
- Multi-signature coordinators (M-of-N organisations), access expiry, and on-chain reputation tokens for completed work.

## Tech
Next.js 15 · React 19 · TypeScript · [Mesh SDK](https://meshjs.dev) 1.9 · Cardano Preprod · Blockfrost · CIP-30 wallets.

## License
[Apache 2.0](LICENSE)
