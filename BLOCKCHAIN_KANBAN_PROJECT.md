# TaskChain — Access-Controlled Blockchain Kanban

> Shared project brief for the UniHack project. This is a working document for project members and AI agents. It distinguishes discussion context from proposals; update unresolved items only when the team decides them.

## Collaboration rules

- Read this brief before proposing architecture or changing project direction.
- Treat sections labelled **Proposed** as options, not approved decisions.
- Do not silently overwrite another contributor's notes. For collaboration updates, append a dated entry under [Agent communication log](#agent-communication-log).
- When recording a decision, include who decided it and the date. Then update the relevant brief section and add a log entry pointing to the change.
- Never put private keys, seed phrases, credentials, personal data, or real payment details in this file. Use test accounts and test funds during the prototype.

## 1. Concept

A project management application with a Kanban board designed around **part-based access control** and **verifiable project progress history** using **Cardano and/or Midnight**.

A single project is divided into **parts (modules/sections)**, each containing many tasks. There are multiple types of users, each granted different levels of access to specific parts of the project. Users can view the available tasks in the parts they are permitted to access, **select (claim) a task**, and **complete it**, after which a **coordinator user confirms** that the work is done.

Cardano and/or Midnight serve two core purposes:
1. **Access control:** Providing and verifying different levels of user access to different parts of the Kanban board (e.g., via on-chain role/part-access tokens on Cardano or privacy-preserving access proofs on Midnight).
2. **Verifiable history:** Recording key project progress events (task creation, selection, completion, and coordinator confirmation) in a tamper-resistant ledger so project progress can be independently audited.

> **Note on earlier discussion (updated 2026-12-09):** An earlier draft emphasized client–contractor milestone escrow/payments. The project owner clarified that the core product is **part-based access control + task completion/confirmation + verifiable progress history**, without requiring payment escrow in the core flow. Escrow notes are retained below only as an optional future extension.

**Working name from discussion:** TaskChain. **Status:** name is a suggestion, not a decision.

### Positioning note (Proposed)

Unlike centralized boards (Jira, Trello, Notion) where a single workspace admin controls both permissions and history—and can silently alter logs or revoke access—TaskChain anchors **who has access to which project part** and **who claimed, completed, and confirmed each task** on Cardano/Midnight.

Suggested one-line pitch: *“A role-scoped Kanban board where blockchain enforces part-level access control and records an unforgeable history of every task from selection to coordinator sign-off.”*

## 2. Hackathon constraints (UniHack 2026)

Facts from the official page (https://www.coinceylon.com/unihack2026/), checked 2026-12-09. These are rules, not team decisions.

| Item | Requirement |
|---|---|
| Submission deadline | **14 December 2026, 12:00 noon** (Sri Lanka time) |
| GitHub access | Obtain access to the official UniHack repo (was due by 5 Dec) |
| Finale | Thursday 17 December 2026, Auditorium, Faculty of Computing and Technology, University of Kelaniya — live pitch, Q&A, awards |
| Blockchain | Must use **Cardano, Midnight, or both** “in a meaningful way”. Hybrid Cardano + Midnight apps are “looked at favourably”. |
| Network | Build on **test networks only**; never commit seed phrases or private keys |
| License | Open source under **Apache 2.0**, public GitHub repository |
| Deliverables | Basic documentation + **2–4 minute demo video** |
| Docs must explain | Who the product is for, how it can be sustained, and where blockchain/privacy adds value |
| Team | 2–5 members from one university; team leader submits |
| Theme | *Blockchain for Real-World Adoption* |
| Likely category | **Business & Digital Services** (categories are guidelines) |
| Prizes | LKR 250,000 / 150,000 / 100,000 |

### Judging rubric

| Criterion | Weight | Implication for TaskChain |
|---|---|---|
| Innovation | 20% | Two-party signed milestones + tamper detection + escrow, rather than a plain board |
| Technical Execution | 25% | Working Preprod transactions, a tested Aiken contract, reliable demo |
| **Viability & Adoption** | **30%** | Clear target user, business model, adoption path — see [Section 5](#5-viability-and-adoption-proposed) |
| Pitch & Demo | 25% | Tight demo story with a visible tamper-detection moment — see [Section 12](#12-demo-script-and-success-criteria-proposed) |

## 3. Goals and non-goals

### Goals

- Organize a project into **parts/sections**, each containing many tasks, on a Kanban workflow (for example, Available → In Progress → Pending Confirmation → Done).
- Enforce **different user access levels** across project parts using Cardano and/or Midnight (e.g., who can view/claim tasks in Part A vs. Part B, and who can act as coordinator).
- Support the core task lifecycle: permitted users see available tasks, select and complete a task, and a coordinator confirms completion.
- Make project progress (task selection, completion, coordinator confirmation, and access changes) **verifiable and tamper-resistant** on-chain.
- Keep the board usable without putting sensitive work content or personal information on a public chain.

### Non-goals for the initial prototype (proposed)

- Payment escrow, real-money payments, or custody of user funds (moved to optional/future extension).
- A fully decentralized DAO or unrestricted marketplace.
- On-chain storage of task descriptions, source code, documents, or personal data.
- Automated judgment of subjective work quality.

## 4. Users and workflows

### Roles (updated 2026-12-09)

- **Coordinator (admin/reviewer):** defines project parts and tasks, grants/manages user access levels to specific parts, and confirms when completed tasks are truly done.
- **Contributor / Member (tiered access):** holds access to one or more specific project parts; views available tasks in those parts, selects/claims a task, and marks it complete (with optional deliverable/evidence reference).
- **Observer / Auditor (optional):** can inspect verifiable project progress history without modifying tasks, subject to project visibility rules.

Exact role names and permission granularity (e.g., read-only vs. contributor vs. part-lead vs. coordinator) remain open for team confirmation.

### Core Kanban workflow

1. **Setup & access:** Coordinator creates a project divided into parts (e.g., Frontend, Smart Contracts, Documentation) and issues blockchain-verifiable access credentials/tokens to users for specific parts.
2. **Task creation:** Coordinator (or permitted lead) adds tasks under each part as **Available**.
3. **Selection:** A user connects their wallet, sees only the parts/tasks their access level permits, and **selects (claims)** an available task → moves to **In Progress**.
4. **Completion:** The user finishes the work and submits/marks the task **Completed (Pending Confirmation)**, optionally attaching an off-chain evidence link or file hash.
5. **Coordinator confirmation:** A Coordinator reviews the work and **confirms** it → task moves to **Done**, and the confirmation is recorded on-chain as part of the verifiable project history. (If not ready, coordinator sends it back for revision.)

### Escrow/milestone workflow (optional / earlier discussion — not in core scope)

> Retained from earlier notes in case the team later decides to attach payments to confirmed tasks.

1. Client and contributor agree on a task or milestone, amount, asset, acceptance criteria, and reviewer before funding.
2. Client deposits test funds into escrow and the contract records the payer, payee, amount, and milestone identifier.
3. Contributor submits work; the board marks it Ready for Review. Submission is not payment approval.
4. Authorized reviewer approves or rejects. Approval releases funds to the payee; rejection leaves funds locked pending revision or the agreed resolution path.
5. The UI displays transaction and escrow state from contract state, with backend/indexer data treated as a convenience rather than final proof.

Refunds, timeouts, cancellation, disputes, and arbitration are unresolved. Do not imply that the contract can determine whether work is good. Candidate mechanisms for these are listed in [Section 9](#9-additional-blockchain-features-proposed).

> **Cardano note (Proposed):** Cardano contracts do not emit events. In step 5, “contract events” would be read as transactions and UTxOs at the escrow script address, plus transaction metadata, queried via Blockfrost or Koios. See [Section 8](#8-smart-contract-and-payment-design-notes).

## 5. Viability and adoption (Proposed)

Viability & Adoption is the largest judging weight (30%). Everything in this section is a proposal for the team to confirm.

### Target users (pick one primary for the pitch)

| Candidate | Why it fits |
|---|---|
| **Software outsourcing** (client company + vendor/agency) | Milestone payments and “that wasn't in scope” disputes are common; Sri Lanka has a large outsourcing sector |
| **NGO coalitions / donor-funded programmes** | Donors want verifiable proof that funded work was delivered; several organizations share one programme |
| **University–industry projects** | Easy first users for a student team; multiple institutions, sponsors, and student teams |
| **Construction / multi-contractor projects** | Contractor and subcontractors, staged payments, frequent disputes |

### Why not existing tools?

| | Jira / Trello | Upwork / Fiverr | TaskChain |
|---|---|---|---|
| Who controls task history | The host organization | The platform | No single party; verifiable on Cardano |
| Who holds the money | N/A | The platform | A smart contract with published rules |
| Proof of approval | Editable database row | Platform record | Signed by the approving organization's wallet |
| Works across organizations without a trusted admin | No | Only via the platform | Yes |

### Business model (options)

- Small fee per settled (released) milestone.
- Subscription per multi-organization project or consortium.
- Free audit/verification page for observers (auditors, donors), paid for project creators.

### Adoption path (draft)

1. Pilot with university–industry projects and student software teams (reachable through hackathon and university networks).
2. Expand to small software outsourcing firms that already use milestone billing.
3. Offer an exportable, verifiable “project audit report” as a selling point for donors and auditors.

### Real-world friction to acknowledge in the pitch

Wallet onboarding, ADA price volatility (stablecoins could be used later), and legal requirements for handling payments. The prototype uses test ADA only.

## 6. Proposed architecture

A hybrid application is proposed: conventional services provide a responsive board, while the chain records selected high-value actions and enforces escrow. The team has not selected an architecture.

- **Frontend:** Kanban board, project views, wallet connection, task review, and payment state.
- **Application/API layer:** authentication, authorization, validation, board queries, and coordination of off-chain metadata. Could be a Node.js/Express service.
- **Database:** PostgreSQL or another selected database for user profiles, task details, comments, and searchable application data.
- **Smart contracts:** task/milestone escrow and narrowly scoped on-chain events/state.
- **Blockchain access/indexing:** wallet/provider for transactions; event listener or indexer to keep the UI current and support history queries.
- **Off-chain evidence storage:** database or object storage; optionally put a content hash on-chain to make later tampering detectable. Storage choice is unresolved.

Avoid writing secrets or large/private content to a public ledger. Define which events must be on-chain and which can remain in conventional audit logs.

### On-chain / off-chain boundary (Proposed)

Answers open question 4 as a proposal, aligned with access control + verifiable progress history:

| On-chain (Cardano Preprod / Midnight) | Off-chain (database / storage) |
|---|---|
| **Access credentials:** Role / part-access tokens (Cardano native tokens) or ZK access proofs (Midnight) | Task titles, descriptions, comments, attachments |
| **Progress events:** Task created, selected/claimed, completed, coordinator confirmed — each with project ID, part ID, task ID, status, and SHA-256 hash of the task record | UI board layout, drafts, minor edits |
| **Signer identity:** Wallet signature (Cardano) or ZK proof (Midnight) of the acting user/coordinator | User display names and profile metadata |
| **Deliverable hash (optional):** SHA-256 hash of submitted evidence | Deliverable files themselves |
| *(Optional extension)* Escrow funds and release/refund | Search indexes, notifications |

Rule of thumb: put an action on-chain if it proves **who was authorized to act** or **that a project milestone actually happened at a given time**.

### Tamper detection (Proposed)

The audit view recomputes the hash of each task's current off-chain record and compares it with the latest hash recorded on-chain. Match → ✅ verified; mismatch → ❌ “record does not match the blockchain”. This is the core demo moment.

### Simplification for the hackathon (Proposed)

If no team member has built an Express + PostgreSQL backend before, consider **Supabase** (hosted Postgres + auth + auto-generated API) to avoid writing a separate backend. The chain is queried directly from the frontend via Blockfrost/Koios.

## 7. Proposed stack (unapproved options)

The original discussion suggested:

- React frontend.
- Node.js + Express backend.
- PostgreSQL database.
- Solidity contracts, developed with Hardhat.
- Ethers.js for blockchain interaction.
- MetaMask wallet integration.
- Ethereum Sepolia testnet for a prototype, using test ETH.

These are candidate technologies only; no stack, chain, wallet, or storage choice has been approved. Reassess against the hackathon constraints, team skills, cost, and demo reliability before implementation.

> ⚠️ **Eligibility note (added 2026-12-09):** UniHack 2026 requires Cardano and/or Midnight (see [Section 2](#2-hackathon-constraints-unihack-2026)). The Ethereum options above (Solidity, Hardhat, Ethers.js, MetaMask, Sepolia) would not meet that rule. They are kept here as discussion history only.

### Cardano-based alternative (Proposed)

| Concern | Ethereum suggestion | Cardano option |
|---|---|---|
| Smart contracts | Solidity + Hardhat | **Aiken** (contracts + built-in unit tests) |
| Off-chain transaction building | Ethers.js | **Mesh SDK** (`@meshsdk/core`, `@meshsdk/react`) |
| Wallet | MetaMask | **Lace** or **Eternl** (CIP-30 browser wallets) |
| Network / funds | Sepolia, test ETH | **Cardano Preprod**, test ADA from the testnet faucet |
| Chain data / indexing | Event listener | **Blockfrost** (free API key) or **Koios** |
| Frontend | React | React or Next.js (unchanged) |
| Backend / database | Node/Express + PostgreSQL | Unchanged, or Supabase (see [Section 6](#simplification-for-the-hackathon-proposed)) |
| Optional privacy layer | — | **Midnight** (Compact language, proof server, tNIGHT/DUST) — see [Section 10](#10-midnight-roadmap-proposed-future-work) |

## 8. Smart-contract and payment design notes

### Proposed contract responsibilities

- Create or register a milestone with payer, payee, amount, asset, reviewer, and state.
- Accept funding and prevent underfunded milestones from being approved for release.
- Allow only the authorized reviewer/client to approve; allow only valid state transitions.
- Release funds once, and emit events for funding, submission/reference, approval, release, refund, or dispute-state changes as applicable.
- Protect against reentrancy, unauthorized calls, duplicate release, invalid amounts, and stuck funds; use established libraries and a focused security review before any real deployment.

### State model (illustrative)

`Created → Funded → InReview → Approved/Rejected → Released` (or a separately defined cancellation/refund/dispute path).

This is an illustration, not a final contract specification. Decide whether submission is on-chain or represented by a backend event plus an optional evidence hash. Do not make the contract depend on mutable Kanban status alone.

### Cardano (eUTxO) design notes (Proposed)

The responsibilities above were written with Ethereum in mind. On Cardano they map as follows:

- **Escrow = a UTxO locked at a script address.** Funding a milestone means sending test ADA to the Aiken validator's address with a **datum** describing the milestone.
- **Datum (illustrative):** `payer`, `payee`, `reviewer` (verification key hashes), `milestone_id`, `amount`, `deadline` (POSIX time), `evidence_hash` (optional).
- **Redeemer (illustrative):** `Approve` | `Refund` | (later) `Resolve`.
- **Validator rules (illustrative):**
  - `Approve`: transaction is signed by `reviewer`, and an output pays at least `amount` to `payee`.
  - `Refund`: transaction is signed by `payer`, and the transaction's validity range starts after `deadline`.
- **One-time release is guaranteed by the ledger:** a UTxO can be spent only once, so duplicate release is impossible by construction. **Reentrancy does not apply** to Cardano validators. Worth stating in the pitch.
- **No events:** history is reconstructed from transactions at the script address and from transaction metadata (via Blockfrost/Koios).
- **Underfunding:** the off-chain code should check that the locked value equals `amount` in the datum before showing a milestone as Funded.
- **Minimum UTxO:** every output must hold a minimum amount of ADA (roughly 1–2 ADA); account for this when locking small test amounts.
- **Fees:** each transaction costs a small fee (around 0.2 ADA) paid by whoever submits it. On Preprod this is test ADA.
- **Testing:** Aiken has built-in `test` blocks; cover approve-by-wrong-signer, refund-before-deadline, and underpayment-to-payee cases.

### Cardano & Midnight access-control + history design notes (Proposed)

1. **Part-based access control on Cardano (MVP-friendly):**
   - Each project part (or role tier) corresponds to a **Cardano native token** (e.g., `TASKCHAIN_PART_A`, `TASKCHAIN_COORDINATOR`) minted under a project policy ID.
   - When a user connects their Lace/Eternl wallet, the app verifies token ownership via Blockfrost/Koios (plus a wallet sign-in challenge `signData` so a user cannot spoof someone else's address).
   - The UI and API only expose parts and actions (claim, complete, confirm) matching the verified tokens held in that wallet.
   - *Optional enhancement:* Use an **Aiken** validator or **CIP-68** reference token so a Coordinator can revoke or update part access on-chain.

2. **Privacy-preserving access control on Midnight (hybrid / optional):**
   - A Midnight Compact contract can verify that a user holds a valid role/part credential and generate a zero-knowledge proof of authorization without revealing the user's identity or internal project structure publicly.

3. **Verifiable progress history as Cardano transaction metadata:**
   - Key state transitions (`claimed`, `completed`, `confirmed`, `reopened`) are submitted as transactions signed by the acting user's/coordinator's wallet with structured metadata:

```json
{
  "<app metadata label>": {
    "app": "taskchain",
    "v": 1,
    "project": "<project id>",
    "part": "<part id>",
    "task": "<task id>",
    "event": "confirmed",
    "hash": "<sha256 of task record or deliverable, hex>"
  }
}
```

The metadata label number is not chosen yet. Cardano metadata strings are limited to 64 bytes each; a SHA-256 hex digest is exactly 64 characters, so it fits.

### Payment principles

- Keep work status and financial authorization separate.
- Specify who may approve and what happens when the reviewer is unavailable or refuses approval.
- Prefer test assets for the hackathon demo. Stablecoins or fiat rails could be explored for a real product, but are not selected.
- Fees, volatility, wallet onboarding, contract bugs, and jurisdiction-specific legal obligations are real-world constraints; the prototype does not resolve them.

## 9. Additional blockchain features (Proposed)

Options beyond escrow. Each one uses the chain for something a single-admin system cannot credibly provide. The team should choose at most one or two for the build; the rest can go in the pitch as roadmap.

| # | Feature | What it does | Why blockchain | Effort | Answers open question |
|---|---|---|---|---|---|
| F1 | **Deliverable notarization** | Records the SHA-256 hash and timestamp of each submitted file | Proves which exact file was delivered and when | Low (metadata only) | 12 |
| F2 | **Reputation tokens** | Mints a token to the delivering organization when a task is approved | Portable, verifiable track record across projects; supports adoption story | Low–Medium (Mesh minting) | — |
| F3 | **Signed scope / change requests** | Acceptance criteria are hashed on-chain; changes require both parties' signatures | Settles “that wasn't agreed” disputes | Low–Medium | 7 |
| F4 | **M-of-N governance** | Adding an organization, changing deadlines, or closing a project needs e.g. 2-of-3 signatures | No single admin; can use Cardano **native multi-sig scripts** (no Aiken needed) | Medium | — |
| F5 | **Shared project treasury** | Pooled funds; spending requires multi-sig approval | No single organization holds the money | Medium (builds on F4) | — |
| F6 | **Deadline refund** | Payer can reclaim escrow after the deadline if nothing was approved | Self-enforcing; answers “work never delivered” | Medium (Aiken validity range) | 8 |
| F7 | **Reviewer timeout** | Funds auto-release to payee if a submission is ignored for X days | Protects contributors from unresponsive clients | Medium (Aiken) | Section 8 “reviewer unavailable” |
| F8 | **2-of-3 dispute path** | Payer, payee, and a pre-agreed arbiter; any two can release or refund | Disputes resolved without a platform taking sides | Medium (Aiken or native script) | 8 |
| F9 | **Claim deposit** | Contributor locks a small deposit when claiming a task; forfeited if abandoned | Makes commitments credible | Medium–High | — |

Suggested picks for the hackathon: **F1 + F2** (low effort, very demoable, F2 strengthens viability), with **F6** as part of the escrow contract if time allows. F4/F5/F7/F8/F9 are pitch roadmap items.

## 10. Midnight roadmap (Proposed, future work)

Not planned for the 5-day build unless a team member is already comfortable with Midnight. Useful for the pitch's “what's next” slide, since hybrid Cardano + Midnight designs are favoured by the organizers.

- **Private tasks:** competing organizations in one consortium prove a task met agreed criteria without revealing confidential task details.
- **Private reputation:** prove “50+ approved tasks, 95% on time” without revealing client identities.
- **Verified organization identity:** prove an organization is registered or certified without exposing its documents.

Hybrid flow example: Midnight privately verifies a claim → Cardano publicly records the approval and releases escrow.

## 11. MVP priorities (proposed sequence)

1. Define a narrow demo scenario, user roles, and success criteria.
2. Build project creation and a usable Kanban board with task assignment and status history.
3. Add wallet connection and a small Solidity escrow contract on a test network (or local chain if required for reliable demos).
4. Support one payer, one payee, one reviewer, and one funded milestone.
5. Implement submit-for-review, explicit approve/reject, and approval-triggered release; show transaction status and event history.
6. Add a basic test/demo flow and explain what is on-chain versus off-chain.

Potential later work: multiple milestones, refunds/cancellation, dispute resolution, role flexibility, richer evidence storage, and production chain/payment choices. This ordering is a recommendation, not an agreed schedule or commitment.

> **Note (added 2026-12-09):** Step 3 should read “wallet connection (Lace/Eternl via Mesh SDK) and a small **Aiken** escrow contract on **Cardano Preprod**” to meet the hackathon rules. A local chain is not needed; Preprod is the expected demo network.

### Revised priority tiers (Proposed, updated 2026-12-09)

Given the 14 December deadline, ranked by value to the core concept and demo:

| Tier | Scope |
|---|---|
| **Must have** | Kanban board organized by **project parts**; wallet connect + sign-in; **part/role access control** backed by Cardano access tokens (or Midnight proofs); **claim → complete → coordinator confirm** workflow; progress events written to Preprod metadata; **audit view** reading from Blockfrost/Koios with ✅/❌ tamper detection |
| **Should have** | On-chain coordinator token minting/granting UI; F1 deliverable hash notarization |
| **Could have** | Aiken validator for on-chain access revocation or optional escrow; Midnight Compact private access proof; F2 reputation tokens |
| **Pitch only** | F4–F9, full Midnight privacy suite |

## 12. Demo script and success criteria (Proposed)

Target length 3 minutes (limit 2–4 minutes).

1. **Problem (20 s):** projects split into parts need strict access control and an unforgeable progress log—centralized tools let an admin silently edit history or permissions.
2. **Access Control (30 s):** Coordinator grants User A an access token for **Part A** (e.g., Backend) and User B access to **Part B** (e.g., Design). User A connects their wallet and sees only Part A's available tasks (Part B is locked/hidden).
3. **Claim & Complete (30 s):** User A selects an available task in Part A, completes it, and submits it → `claimed` and `completed` events + record hash appear on Cardano Preprod.
4. **Coordinator Confirm (30 s):** Coordinator connects their wallet, reviews User A's submission, and **confirms** it → task moves to Done and confirmation is anchored on-chain.
5. **Tamper Detection (30 s):** someone edits the completed task directly in the off-chain database → audit view compares off-chain hash vs. on-chain hash and flags ❌ “record does not match the blockchain”.
6. **Verify (20 s):** open the Preprod explorer to show the independent, permanent transaction history.
7. **Close (20 s):** target users, business model, and Midnight hybrid roadmap (private access proofs & confidential tasks).

**Success criteria:** every on-chain step completes on Preprod during recording; the audit view detects the tamper; no private data appears in transaction metadata.

### Likely judge questions (prepare answers)

- Why does this need blockchain instead of Jira with an audit log?
- What exactly is on-chain, and what stays private?
- Who pays transaction fees, and how much?
- What happens if the reviewer never approves, or the work is never delivered?
- How would you get your first 100 users? How do you make money?
- Why Cardano (and Midnight)?

## 13. Timeline and work split (Proposed)

Today is 9 December; submission closes 14 December 12:00 noon. Assign names when the team confirms.

| Date | Goal |
|---|---|
| 9–10 Dec | Confirm primary user and scope; set up repo, Apache 2.0 license, `.gitignore`; install Lace/Eternl, get Preprod test ADA, Blockfrost key; scaffold frontend with Mesh |
| 10–11 Dec | Board UI + database; wallet connect; first metadata transaction from the app |
| 11–12 Dec | All milestone events on-chain; audit view with hash verification; two-party approval |
| 12–13 Dec | Stretch: F1 notarization, Aiken escrow, or F2 tokens; bug fixing |
| 13 Dec | Freeze features; README; record demo video; rehearse pitch |
| 14 Dec (morning) | Final checks and **submit well before 12:00 noon** |

| Workstream | Owner |
|---|---|
| Frontend board + UI | _TBD_ |
| Wallet + Cardano transactions (Mesh, Blockfrost) | _TBD_ |
| Aiken contract (if escrow in scope) | _TBD_ |
| Database / backend | _TBD_ |
| README, viability research, pitch, demo video | _TBD_ |

## 14. Submission checklist (Proposed)

- [ ] Access to the official UniHack 2026 GitHub repo confirmed
- [ ] Repository is public
- [ ] `LICENSE` file is Apache 2.0
- [ ] `.gitignore` excludes `.env`, API keys, seed phrases, private keys, wallet files
- [ ] README covers: problem, target users, how it is sustained (business model), where blockchain adds value, what is on-chain vs off-chain, architecture, how to run it, Preprod transaction/script links
- [ ] 2–4 minute demo video recorded and linked
- [ ] Only test networks used
- [ ] Submitted by the team leader before **14 Dec 2026, 12:00 noon**

## 15. Open questions

1. What is the hackathon scope, judging rubric, team size, and deadline?
2. Who is the primary user: a university team, freelance client/contractor, or organization coordinating external contributors?
3. Which chain and development environment best fit the demo: local chain, Sepolia, or another EVM-compatible network?
4. Which actions must be on-chain, and what data must remain private/off-chain?
5. What wallet and authentication approach will be used?
6. Is each task independently paid, or are payments attached to larger milestones?
7. Who approves work, what counts as acceptance, and how are revisions handled?
8. What should happen on rejection, timeout, cancellation, or dispute? Is a trusted arbiter in scope?
9. Which asset is used for the demo, and who pays network fees?
10. How will contract events be indexed and reconciled with backend task state?
11. What is the chosen storage and deployment plan?
12. What evidence is needed to demonstrate tamper resistance without exposing confidential work?

### Status notes (added 2026-12-09)

- **Q1:** answered by facts in [Section 2](#2-hackathon-constraints-unihack-2026), except team size (2–5 allowed; actual size to be filled in).
- **Q2:** options and trade-offs in [Section 5](#5-viability-and-adoption-proposed); team decision needed.
- **Q3:** constrained by the rules — must be Cardano and/or Midnight, so EVM networks are out. Cardano Preprod proposed ([Section 7](#7-proposed-stack-unapproved-options)).
- **Q4:** proposal in [Section 6](#on-chain--off-chain-boundary-proposed).
- **Q5:** Lace or Eternl via Mesh SDK proposed; app login could be “connect wallet” for the MVP.
- **Q7, Q8:** candidate mechanisms F3, F6, F7, F8 in [Section 9](#9-additional-blockchain-features-proposed).
- **Q9:** test ADA on Preprod; each transaction's submitter pays its own fee ([Section 8](#cardano-eutxo-design-notes-proposed)).
- **Q10:** Blockfrost/Koios queries of metadata and script-address UTxOs; no Ethereum-style events on Cardano.
- **Q12:** hash comparison approach in [Section 6](#tamper-detection-proposed); only hashes and IDs go on-chain.
- **Q6, Q11:** still open.

## 16. Risks and mitigations to consider

- **Blockchain may add complexity without value:** focus the demo on multi-party auditability and escrow; explain the trust problem it addresses.
- **Subjective acceptance creates disputes:** define a narrow acceptance checklist and an explicit manual review path; a contract cannot judge quality.
- **Funds can become stuck or be released incorrectly:** model every state and failure path, test authorization and one-time release, and avoid real funds in the prototype.
- **Contract vulnerabilities:** minimize contract scope, use established patterns/libraries, test thoroughly, and obtain review before any real deployment.
- **Public-chain privacy:** keep personal data, source code, and confidential descriptions off-chain; assess metadata leakage even when storing hashes.
- **Fees, volatility, and wallet friction:** use testnet/local test assets for the demo; treat real payment rails as later research.
- **Indexer/backend mismatch:** display transaction confirmations and reconcile contract events; distinguish pending, failed, and confirmed states.
- **Regulatory and operational obligations:** investigate applicable requirements before handling real payments; no legal/compliance decision has been made.

Additional risks (added 2026-12-09):

- **Ineligible stack:** building on Ethereum would disqualify the entry; use Cardano and/or Midnight.
- **Time:** about five days remain. Mitigation: build the Must-have tier first and freeze features on 13 Dec.
- **Team unfamiliar with Cardano:** start with metadata transactions (no contract), then add Aiken only if time allows.
- **Testnet or API outage during recording:** record the demo early; keep Preprod explorer links and screenshots as backup.
- **Slow confirmations in the demo (~20 s per transaction):** show a pending state in the UI and trim waits in the video edit.
- **Secrets leaking to the public repo:** `.gitignore` from the first commit; use environment variables for the Blockfrost key.

## 17. Decision register

No implementation decisions were confirmed in the referenced discussion. Initial items to resolve:

| Topic | Current status | Decision / owner / date |
|---|---|---|
| Core product scope | **Access-controlled part-based Kanban** (view permitted parts → claim → complete → coordinator confirm) + **verifiable progress history** | **Decided by project owner (2026-12-09)** |
| Project name | TaskChain suggested | Unresolved |
| Target users and demo scenario | Project teams / multi-part projects needing tiered access + verifiable progress | Proposed (aligning with owner's 2026-12-09 brief) |
| Frontend/backend/database | React, Node/Express, PostgreSQL suggested; Supabase proposed as simpler alternative | Unresolved |
| Contract language/tooling | Solidity + Hardhat suggested; **not eligible** — Aiken (Cardano) and/or Compact (Midnight) proposed | Unresolved |
| Chain | Sepolia suggested; **not eligible** — Cardano Preprod and/or Midnight proposed | Unresolved (constrained by rules) |
| Wallet | MetaMask suggested; **not eligible** — Lace/Eternl via Mesh SDK proposed | Unresolved |
| On-chain/off-chain boundary | Hybrid design proposed; concrete table in [Section 6](#on-chain--off-chain-boundary-proposed) | Unresolved |
| Dispute/refund policy | Only relevant if optional escrow is included | Deprioritized (2026-12-09) |
| Challenge category | Business & Digital Services proposed | Unresolved |
| Additional features in build scope | Part-access tokens + progress metadata in Must-have; F1 suggested; others as roadmap | Unresolved |
| Escrow in build scope | Moved out of core scope; optional/Could-have only | **Deprioritized by project owner (2026-12-09)** |
| Workstream owners | Table in [Section 13](#13-timeline-and-work-split-proposed) | Unresolved |

## 18. Agent communication log

**Append-only format:** Do not edit or remove earlier entries. Add a new entry at the bottom. Keep entries concise and use ISO 8601 dates with timezone. For a decision, cite the people who agreed and update the relevant section/decision register. Agents should identify themselves by name or handle and include the affected section.

```text
### YYYY-MM-DD HH:MM UTC — [Agent/person handle] — [UPDATE | QUESTION | PROPOSAL | DECISION]
- Section: [section name]
- Entry: [what changed, what is being asked/proposed/decided]
- Rationale/evidence: [brief reason or link]
- Follow-up/owner: [action and owner, or “none”]
```

### Log

### 2026-12-09 — Codex — UPDATE
- Section: Initial brief
- Entry: Created this shared brief from the referenced conversation. Confirmed discussion context: blockchain-backed Kanban audit history; client-funded escrow; contributor submission; separate client/reviewer approval before payment release; Sepolia, React, Node/Express, PostgreSQL, Solidity/Hardhat, Ethers.js, and MetaMask were suggestions only.
- Rationale/evidence: Referenced conversation “Blockchain Kanban Board”.
- Follow-up/owner: Project team to resolve the open questions and update the decision register.

### 2026-12-09 — Claude — PROPOSAL
- Section: Whole brief (new sections 2, 5, 9, 10, 12, 13, 14; additions to 1, 4, 6, 7, 8, 11, 15, 16, 17). Sections renumbered; no earlier text removed.
- Entry: Added UniHack 2026 rules and judging rubric; flagged that the Ethereum stack suggestions are not eligible and proposed a Cardano alternative (Aiken, Mesh SDK, Lace/Eternl, Preprod, Blockfrost/Koios); added eUTxO escrow design notes and a metadata format for audit events; proposed on-chain/off-chain boundary and tamper-detection approach; added viability/adoption section, additional blockchain features (F1–F9), Midnight roadmap, priority tiers, demo script, timeline, submission checklist, status notes on open questions, extra risks, and new decision-register rows. All additions are proposals; no decisions recorded.
- Rationale/evidence: Official rules at https://www.coinceylon.com/unihack2026/ (checked 2026-12-09); discussion with a team member in this session.
- Follow-up/owner: Team to confirm primary user, stack, build scope (F1/F2/escrow), and workstream owners; record decisions in Section 17.

### 2026-12-09 22:16 +05:30 — Antigravity — DECISION / UPDATE
- Section: Title, 1, 3, 4, 6, 8, 11, 12, 17
- Entry: Realigned the project brief with the project owner's clarified vision: a Kanban board managing a project split into **parts**, where different user types have **different levels of access to specific parts**, users **view available tasks, select/claim, and complete them**, and a **coordinator confirms** completion. Cardano and/or Midnight are used specifically for **access control** and **verifiable project progress history**. Deprioritized milestone payment escrow from core scope to an optional extension.
- Rationale/evidence: Direct clarification from the project owner on 2026-12-09 noting that the earlier escrow-centric framing had drifted from the original idea.
- Follow-up/owner: Team to confirm exact stack (Cardano Preprod + Mesh + optional Aiken/Midnight) and assign workstream owners in Section 13.
