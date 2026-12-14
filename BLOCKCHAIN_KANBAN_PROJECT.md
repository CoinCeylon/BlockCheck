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
| Innovation | 20% | Token-based part-level access + wallet-signed task history + tamper detection, rather than a plain board |
| Technical Execution | 25% | Working Preprod transactions, access tokens minted and checked on-chain, wallet sign-in, reliable demo |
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

> **Cardano note (Proposed):** Cardano contracts do not emit events. In step 5, “contract events” would be read as transactions and UTxOs at the escrow script address, plus transaction metadata, queried via Demeter (Blockfrost-compatible API) or Koios. See [Section 8](#8-smart-contract-and-payment-design-notes).

## 5. Viability and adoption (Proposed)

Viability & Adoption is the largest judging weight (30%). Everything in this section is a proposal for the team to confirm.

> **Updated 2026-12-09** to match the access-control + verifiable-history scope decided by the project owner. The earlier escrow/payment-oriented version is summarized in the [Agent communication log](#agent-communication-log).

### Core problem

In any project split into parts and shared by several people or teams, two questions cause conflict: **“Who was allowed to work on this?”** and **“Who actually did it, and did the coordinator really sign it off?”** In centralized tools, the workspace admin controls both permissions and history and can change either without trace.

### Target users (pick one primary for the pitch)

| Candidate | Why it fits | Coordinator | Members |
|---|---|---|---|
| **University group / capstone projects** | “Who did what” is a constant grading problem; students gain a verifiable contribution record for CVs; easy first users for a student team | Lecturer / supervisor | Students, each assigned to parts |
| **Multi-team or multi-vendor software projects** | Vendors should only see their own modules; disputes over who delivered what | Client PM / tech lead | Internal teams, contractors |
| **Open-source / community projects** | Contributors claim tasks; maintainers confirm; contributors want proof of work | Maintainers | Contributors |
| **NGO / donor-funded programmes** | Donors and auditors need independent proof of progress per programme component | Programme manager | Implementing partners; donor as Observer |

Suggested primary user: **university group projects** (the team can test it immediately and pitch from experience), with **multi-vendor software projects** as the commercial expansion.

### Why not existing tools?

| | Jira / Trello / GitHub Projects | TaskChain |
|---|---|---|
| Who controls permissions | Workspace admin, changes not independently verifiable | Coordinator issues part-access tokens; every grant is publicly verifiable |
| Who controls task history | The host; admins can edit or delete | Key events are wallet-signed and anchored on Cardano |
| Proof that a member was authorized when they acted | Server logs only | Anyone can check the signer held the right part token |
| Proof that the coordinator confirmed | Editable database row | Coordinator's wallet signature on-chain |
| Portable proof of contribution | None outside the tool | On-chain history (and optional reputation tokens) the contributor can show anywhere |
| Tamper detection | Trust the host | Off-chain record hash vs on-chain hash |

### Business model (options)

- **Free for students / education**, paid tier for organizations (per project or per seat).
- **Verification service:** employers or donors verify a contributor's or project's history (paid API or reports).
- **Audit reports:** exportable, independently verifiable project progress reports for clients, donors, and auditors.
- **Sponsored fees:** organizations pay transaction fees on behalf of members as part of the subscription.

### Adoption path (draft)

1. Pilot with student group projects and supervisors at participating universities.
2. Offer contribution history as a CV/portfolio asset to drive student adoption.
3. Expand to software agencies and vendors that split projects into modules across teams.
4. Add the Midnight privacy layer for organizations that need confidential parts.

### Real-world friction to acknowledge in the pitch

- **Wallet onboarding:** every member needs a wallet; later, social-login or app-managed wallets could hide this.
- **Fees per action:** each on-chain event costs a small fee; mitigate by recording only meaningful events, batching events, or having the organization sponsor fees.
- **Public token ownership:** on Cardano anyone can see which wallet holds which part token; Midnight private access proofs address this.
- The prototype uses test ADA on Preprod only.

## 6. Proposed architecture

A hybrid application is proposed: conventional services provide a responsive board, while the chain records selected high-value actions and enforces escrow. The team has not selected an architecture.

- **Frontend:** Kanban board, project views, wallet connection, task review, and payment state.
- **Application/API layer:** authentication, authorization, validation, board queries, and coordination of off-chain metadata. Could be a Node.js/Express service.
- **Database:** PostgreSQL or another selected database for user profiles, task details, comments, and searchable application data.
- **Smart contracts:** task/milestone escrow and narrowly scoped on-chain events/state.
- **Blockchain access/indexing:** wallet/provider for transactions; event listener or indexer to keep the UI current and support history queries.
- **Off-chain evidence storage:** database or object storage; optionally put a content hash on-chain to make later tampering detectable. Storage choice is unresolved.

Avoid writing secrets or large/private content to a public ledger. Define which events must be on-chain and which can remain in conventional audit logs.

> **Scope note (added 2026-12-09):** The bullets above were written for the escrow version. Under the current access-control scope, read them as follows (Proposed):
> - **Frontend:** board grouped by project parts, wallet connect + sign-in, claim/complete/confirm actions, audit view. No payment state unless escrow is added later.
> - **Application/API layer:** after wallet sign-in, checks which part-access tokens the wallet holds before returning part data or accepting actions. It must re-check on every request, not only in the UI.
> - **Smart contracts / scripts:** a minting policy for part-access tokens (a native script requiring the coordinator's signature is enough for the MVP); an Aiken validator only if on-chain revocation or escrow is added.
> - **Blockchain access/indexing:** Demeter (Blockfrost-compatible API)/Koios to read token holdings, grant history, and progress-event metadata.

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

If no team member has built an Express + PostgreSQL backend before, consider **Supabase** (hosted Postgres + auth + auto-generated API) to avoid writing a separate backend. The chain is queried directly from the frontend via Demeter/Koios.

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
| Chain data / indexing | Event listener | **Demeter** (free Blockfrost-compatible API key) or **Koios** |
| Frontend | React | React or Next.js (unchanged) |
| Backend / database | Node/Express + PostgreSQL | Unchanged, or Supabase (see [Section 6](#simplification-for-the-hackathon-proposed)) |
| Optional privacy layer | — | **Midnight** (Compact language, proof server, tNIGHT/DUST) — see [Section 10](#10-midnight-roadmap-proposed-future-work) |

## 8. Smart-contract and payment design notes

> **Scope note (added 2026-12-09):** Escrow is now an optional extension. For the core build, read [Cardano & Midnight access-control + history design notes](#cardano--midnight-access-control--history-design-notes-proposed) and [Access token design details](#access-token-design-details-proposed) first. The escrow subsections below apply only if escrow is added later.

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
- **No events:** history is reconstructed from transactions at the script address and from transaction metadata (via Demeter/Koios).
- **Underfunding:** the off-chain code should check that the locked value equals `amount` in the datum before showing a milestone as Funded.
- **Minimum UTxO:** every output must hold a minimum amount of ADA (roughly 1–2 ADA); account for this when locking small test amounts.
- **Fees:** each transaction costs a small fee (around 0.2 ADA) paid by whoever submits it. On Preprod this is test ADA.
- **Testing:** Aiken has built-in `test` blocks; cover approve-by-wrong-signer, refund-before-deadline, and underpayment-to-payee cases.

### Cardano & Midnight access-control + history design notes (Proposed)

1. **Part-based access control on Cardano (MVP-friendly):**
   - Each project part (or role tier) corresponds to a **Cardano native token** (e.g., `TASKCHAIN_PART_A`, `TASKCHAIN_COORDINATOR`) minted under a project policy ID.
   - When a user connects their Lace/Eternl wallet, the app verifies token ownership via Demeter/Koios (plus a wallet sign-in challenge `signData` so a user cannot spoof someone else's address).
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

### Access token design details (Proposed)

Points to settle before building, with suggested MVP answers:

- **Who can mint:** use a **native-script minting policy that requires the coordinator's signature** (Mesh supports this directly). Only the coordinator can create part tokens; no Aiken needed for the MVP.
- **Grants as records:** when the coordinator mints and sends a part token to a member, the same transaction carries metadata such as `{ "event": "granted", "part": "<part id>", "to": "<member address>" }`. This creates a public, verifiable access history.
- **Transfers:** a plain native token can be sent to another wallet, so a member could pass on their access. MVP mitigation: the app only honours a token if it is held by the address named in the coordinator's `granted` record. The audit view flags any mismatch.
- **Revocation:** the coordinator **cannot burn a token that sits in someone else's wallet**, because burning requires spending the UTxO that holds it. MVP options:
  1. Record a `revoked` metadata event signed by the coordinator; the app and audit view treat the token as invalid after that point. (Simplest.)
  2. Store each part's access list in a CIP-68 reference datum or a UTxO at an Aiken validator that only the coordinator can update. (Stronger, more work — Could-have.)
- **Expiry (optional):** include an `expires` time in the `granted` record; the app ignores tokens past expiry.
- **Wallet sign-in:** the app sends a random challenge; the wallet signs it with CIP-30 `signData`; the backend verifies the signature and address before trusting token ownership. Without this, anyone could claim to own an address.
- **Authorization check in the audit view:** for each progress event, verify that the signing wallet held a valid (granted, not revoked, not expired) token for that part at the time of the event, and that `confirmed` events were signed by a coordinator. Show ✅ “authorized” or ⚠️ “unauthorized signer”.
- **Which events go on-chain:** to limit fees and waiting time, consider writing `granted`, `revoked`, `completed`, and `confirmed` on-chain, and keeping `claimed` off-chain (or batching it). Team decision — see open question 15.
- **Test wallets for the demo:** at least three Preprod wallets (Coordinator, Member A, Member B), each funded with test ADA, since every member pays fees for their own transactions.

### Payment principles

- Keep work status and financial authorization separate.
- Specify who may approve and what happens when the reviewer is unavailable or refuses approval.
- Prefer test assets for the hackathon demo. Stablecoins or fiat rails could be explored for a real product, but are not selected.
- Fees, volatility, wallet onboarding, contract bugs, and jurisdiction-specific legal obligations are real-world constraints; the prototype does not resolve them.

## 9. Additional blockchain features (Proposed)

> **Updated 2026-12-09** for the access-control scope. Access-control features (A1–A10) are now the main list. The earlier escrow-oriented list (F1–F9) is kept below as an optional extension; F1 and F2 reappear as A7 and A8.

### Access-control and history features

| # | Feature | What it does | Why blockchain | Effort | Tier |
|---|---|---|---|---|---|
| A1 | **Part-access tokens** | Coordinator mints a token per part (and a coordinator token) and sends it to members | Publicly verifiable record of who was granted access to what | Low–Medium (Mesh native-script minting) | Must |
| A2 | **Wallet-signed progress events** | `completed` / `confirmed` (and optionally `claimed`) recorded as metadata transactions signed by the actor | Unforgeable record of who did what and who signed it off | Low | Must |
| A3 | **Authorization check in audit view** | Verifies each event's signer held a valid token for that part at that time; confirmations signed by a coordinator | Proves rules were followed, not just that events happened — key answer to “what does blockchain add?” | Medium | Must / Should |
| A4 | **Grant / revoke log** | `granted` and `revoked` events signed by the coordinator; app honours only active grants | Permission changes cannot be made silently | Low | Should |
| A5 | **Time-limited access** | `expires` field in grants (e.g. contractor access for one sprint) | Verifiable, automatic end of access | Low | Could |
| A6 | **Part leads (delegation)** | A part-lead token lets its holder grant access within their own part only | Scales coordination without one all-powerful admin | Medium | Could |
| A7 | **Deliverable notarization** (was F1) | SHA-256 hash and timestamp of submitted work recorded with `completed` | Proves which exact file was delivered and when | Low | Should |
| A8 | **Contribution / reputation tokens** (was F2) | Token minted to the member when the coordinator confirms a task | Portable proof of contribution for CVs; supports the student adoption story | Low–Medium | Could |
| A9 | **Multi-coordinator confirmation (M-of-N)** | Critical tasks or new coordinator grants need e.g. 2-of-3 coordinator signatures | No single coordinator can unilaterally confirm or take over; Cardano native multi-sig | Medium | Pitch |
| A10 | **Midnight private access proofs** | Member proves they hold access to a part without revealing their identity or the part structure | Privacy for confidential parts; hybrid Cardano + Midnight is favoured by organizers | High | Could / Pitch |

Suggested picks for the hackathon: **A1 + A2 + A3** as the core, **A4 + A7** if time allows, and **A8** for the viability story. A9 and A10 are strong roadmap slides.

### Optional escrow extension features (deprioritized 2026-12-09)

Only relevant if the team later attaches payments to confirmed tasks.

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

~~Suggested picks for the hackathon: F1 + F2, with F6 as part of the escrow contract if time allows.~~ Superseded 2026-12-09 by the access-control picks above. F3–F9 are roadmap items only if escrow returns to scope.

## 10. Midnight roadmap (Proposed, future work)

Not planned for the 5-day build unless a team member is already comfortable with Midnight. Useful for the pitch's “what's next” slide, since hybrid Cardano + Midnight designs are favoured by the organizers.

> **Updated 2026-12-09** for the access-control scope.

- **Private part access (A10):** a member proves “I am authorized for Part A” with a zero-knowledge proof, without revealing which wallet they are or who else has access. Fixes the fact that Cardano token ownership is public.
- **Confidential parts:** sensitive parts (e.g. security work, a client's confidential module) have their task details and membership shielded, while progress is still provable.
- **Private contribution proofs:** a member proves “I completed 20 confirmed tasks in this project” to an employer without revealing the project's internal details.
- **Verified identity for coordinators:** prove a coordinator is a real lecturer or company manager without exposing personal documents.

Hybrid flow example: Midnight privately verifies that a member is authorized for a part → Cardano publicly records the coordinator's confirmation of their task.

## 11. MVP priorities (proposed sequence)

1. Define a narrow demo scenario, user roles, and success criteria.
2. Build project creation and a usable Kanban board with task assignment and status history.
3. Add wallet connection and a small Solidity escrow contract on a test network (or local chain if required for reliable demos).
4. Support one payer, one payee, one reviewer, and one funded milestone.
5. Implement submit-for-review, explicit approve/reject, and approval-triggered release; show transaction status and event history.
6. Add a basic test/demo flow and explain what is on-chain versus off-chain.

Potential later work: multiple milestones, refunds/cancellation, dispute resolution, role flexibility, richer evidence storage, and production chain/payment choices. This ordering is a recommendation, not an agreed schedule or commitment.

> **Note (added 2026-12-09):** Step 3 should read “wallet connection (Lace/Eternl via Mesh SDK) and a small **Aiken** escrow contract on **Cardano Preprod**” to meet the hackathon rules. A local chain is not needed; Preprod is the expected demo network.
>
> **Scope note (added 2026-12-09, later):** Steps 3–5 above describe the escrow version, which is now deprioritized. Under the current scope, they become: (3) wallet connection and sign-in plus part-access token minting on Cardano Preprod; (4) support one coordinator and two members with access to different parts; (5) claim → complete → coordinator confirm, with events on-chain and an audit view. Use the priority tiers below as the current plan.

### Revised priority tiers (Proposed, updated 2026-12-09)

Given the 14 December deadline, ranked by value to the core concept and demo:

| Tier | Scope |
|---|---|
| **Must have** | Kanban board organized by **project parts**; wallet connect + sign-in; **part/role access control** backed by Cardano access tokens (or Midnight proofs); **claim → complete → coordinator confirm** workflow; progress events written to Preprod metadata; **audit view** reading from Demeter/Koios with ✅/❌ tamper detection |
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

Updated 2026-12-09 for the access-control scope:

- Why does this need blockchain instead of Jira with an audit log?
- **If your app enforces access, what does the blockchain actually add?** (Suggested answer: anyone can independently verify that every action was signed by a wallet holding a valid grant for that part, and that every confirmation was signed by a coordinator — the audit view shows this.)
- **What stops a member from sending their access token to someone else?** (See [Access token design details](#access-token-design-details-proposed).)
- **How do you revoke access if the token is in the member's wallet?**
- **Isn't it a privacy problem that token ownership is public?** (Answer: Midnight private access proofs on the roadmap.)
- What exactly is on-chain, and what stays private?
- Who pays transaction fees for every claim and confirmation, and how much?
- What if the coordinator never confirms, or confirms unfairly?
- How would you get your first 100 users? How do you make money?
- Why Cardano (and Midnight)?

## 13. Timeline and work split (Proposed)

Today is 9 December; submission closes 14 December 12:00 noon. Assign names when the team confirms. Updated 2026-12-09 for the access-control scope.

| Date | Goal |
|---|---|
| 9–10 Dec | Confirm primary user, token design ([Section 8](#access-token-design-details-proposed)), and which events go on-chain; set up repo, Apache 2.0 license, `.gitignore`; create **three Preprod wallets** (Coordinator, Member A, Member B) and fund them with test ADA; get Demeter API key; scaffold frontend with Mesh |
| 10–11 Dec | Board UI grouped by parts + database; wallet connect + `signData` sign-in; coordinator mints part tokens (A1) and grants them with `granted` metadata |
| 11–12 Dec | Token-gated views and actions; claim → complete → confirm flow with on-chain events (A2); audit view with hash tamper detection and authorization check (A3) |
| 12–13 Dec | Stretch: revoke log (A4), deliverable notarization (A7), or reputation tokens (A8); bug fixing; start README |
| 13 Dec | Freeze features; finish README; record demo video; rehearse pitch and judge Q&A |
| 14 Dec (morning) | Final checks and **submit well before 12:00 noon** |

| Workstream | Owner |
|---|---|
| Frontend board + UI (parts, columns, locked parts) | _TBD_ |
| Wallet sign-in + part-access tokens (Mesh minting, grants, token-gated checks) | _TBD_ |
| Progress events + audit view (metadata transactions, Demeter/Koios queries, hash and authorization checks) | _TBD_ |
| Database / backend (task records, server-side access checks) | _TBD_ |
| README, viability research, pitch, demo video | _TBD_ |
| *(Optional)* Midnight private access proof or Aiken revocation validator | _TBD_ |

## 14. Submission checklist (Proposed)

- [ ] Access to the official UniHack 2026 GitHub repo confirmed
- [ ] Repository is public
- [ ] `LICENSE` file is Apache 2.0
- [ ] `.gitignore` excludes `.env`, API keys, seed phrases, private keys, wallet files
- [ ] README covers: problem, target users, how it is sustained (business model), where blockchain adds value, access model (parts, roles, tokens, grant/revoke), what is on-chain vs off-chain, architecture, how to run it, Preprod transaction links and token policy ID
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
- **Q10:** Demeter/Koios queries of metadata and script-address UTxOs; no Ethereum-style events on Cardano.
- **Q12:** hash comparison approach in [Section 6](#tamper-detection-proposed); only hashes and IDs go on-chain.
- **Q6, Q11:** still open.

### Status notes update (added 2026-12-09, after scope change)

- **Q2:** now framed around access control; options in [Section 5](#5-viability-and-adoption-proposed) (university group projects suggested as primary).
- **Q6, Q8:** apply only if escrow returns to scope; deprioritized.
- **Q7:** the Coordinator confirms completed work and can send it back for revision ([Section 4](#core-kanban-workflow)); acceptance criteria per task still to define.
- **Q9:** each member's wallet pays its own fees in test ADA; sponsored fees are a business-model option.

### New open questions (added 2026-12-09)

13. **Token transfers:** should the app honour a part token only at the address it was granted to? (Suggested: yes.)
14. **Revocation:** coordinator-signed `revoked` metadata event (simple) or a CIP-68/Aiken-controlled access list (stronger)?
15. **Which progress events go on-chain:** all of `claimed`, `completed`, `confirmed`, or only `completed` and `confirmed` to save fees and time?
16. **Permission levels:** is access only “member of part X”, or also read-only vs contributor vs part lead per part?
17. **Midnight in the build:** attempt a private access proof (A10), or keep Midnight as roadmap only?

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
- **Secrets leaking to the public repo:** `.gitignore` from the first commit; use environment variables for the Demeter API key.

Access-control risks (added 2026-12-09, after scope change). The payment-related risks above (stuck funds, volatility, regulation) apply only if escrow returns to scope.

- **Access enforced only in the UI:** a member could call the API directly. Mitigation: check token ownership and sign-in on the server for every request and action.
- **Address spoofing:** a user claims to own a wallet holding a part token. Mitigation: CIP-30 `signData` challenge at sign-in.
- **Token transfer or resale:** mitigation: honour tokens only at the granted address; audit view flags mismatches.
- **Revocation cannot burn tokens in members' wallets:** mitigation: coordinator-signed `revoked` events honoured by the app; stronger CIP-68/Aiken design as a Could-have.
- **Public token ownership reveals team structure:** mitigation: use opaque part IDs on-chain; Midnight private proofs on the roadmap.
- **Too many on-chain actions slow the demo:** mitigation: keep `claimed` off-chain or batch it; show pending states.
- **Coordinator is still a single point of control:** acknowledge in the pitch; multi-coordinator confirmation (A9) on the roadmap.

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
| Additional features in build scope | Core A1 + A2 + A3 proposed; A4 + A7 as stretch; A8 for viability; A9/A10 roadmap ([Section 9](#9-additional-blockchain-features-proposed)) | Unresolved |
| Primary pitch user | University group projects proposed, multi-vendor software projects as expansion ([Section 5](#5-viability-and-adoption-proposed)) | Unresolved |
| Access token design | Coordinator-signed native-script minting policy; honour tokens only at granted address ([Section 8](#access-token-design-details-proposed)) | Unresolved |
| Revocation mechanism | Coordinator-signed `revoked` event (MVP) vs CIP-68/Aiken access list | Unresolved |
| On-chain progress events | All events vs `completed` + `confirmed` only (open question 15) | Unresolved |
| Midnight in build | Private access proof (A10) vs roadmap only | Unresolved |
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

### 2026-12-09 — Claude — PROPOSAL / UPDATE
- Section: 2, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17
- Entry: Aligned the remaining sections with the access-control + verifiable-history scope decided in the previous entry. Rewrote Section 5 (Viability) around part-based access (target users: university group projects primary, multi-vendor software, open source, NGOs; new comparison table, business model, adoption path, friction); the previous escrow-oriented Section 5 (outsourcing/NGO/construction users, fee per settled milestone) was replaced. Updated judging-rubric rows in Section 2. Added scope notes (not rewrites) under the original architecture bullets (Section 6), the escrow contract notes (Section 8), and MVP steps (Section 11). Added “Access token design details” to Section 8 (coordinator-signed minting policy, grant records, transfer handling, revocation limits, expiry, `signData` sign-in, authorization check, which events go on-chain, demo wallets). Added access-control features A1–A10 to Section 9 and moved F1–F9 under an optional escrow heading. Rewrote Section 10 (Midnight roadmap) and the timeline/workstreams in Section 13; updated judge questions, submission checklist, open-question status, new open questions 13–17, access-control risks, and decision-register rows. No decisions recorded; escrow material retained as optional.
- Rationale/evidence: Previous log entry (project owner's clarified scope); several sections still described the escrow version.
- Follow-up/owner: Team to decide open questions 13–17 (token transfers, revocation, on-chain events, permission levels, Midnight) and assign workstream owners in Section 13.

### 2026-12-12 — Claude — UPDATE / PROPOSAL
- Section: 7, 8, 9, 11, 13, 17 (implementation)
- Entry: Started implementation in this repo at the team's request (team of 2; deadline 2026-12-14 12:00). Built a working prototype using the proposed defaults, which are **implemented but still awaiting the team's OK**: Cardano Preprod only; Next.js 15 + Mesh SDK 1.9 (pinned; 2.0 released 2026-12-02 and is too new) + CIP-30 wallets; plain `data/db.json` instead of PostgreSQL; no Aiken and no Midnight in the build (both roadmap). Access tokens use a coordinator-signed native-script policy, token name `TC.<project>.<part>`. Events use metadata label 6729, with types `project`, `granted`, `revoked`, `created`, `claimed`, `completed`, `confirmed` (answers open question 15: all events on-chain). Members spend and return their part token in claim/complete transactions as on-chain proof of access. Revocation is a coordinator-signed `revoked` event (open question 14). Login is a `signData` signature, checked on every request. The public Audit page rebuilds history from the chain, rejects rule-breaking events, and flags database tampering by hash. Features covered: A1, A2, A3, A4, A7. Code walkthrough is in `HOW_IT_WORKS.md`, kept outside the repo.
- Rationale/evidence: About 2 days remain, so chose the lowest-risk path that still lets the chain prove access and history. Offline self-test (`scripts/selftest.mjs`) and API checks pass. Not yet tested against real Preprod wallets.
- Follow-up/owner: Team to (1) test with real wallets on Preprod, (2) confirm or change the defaults above in Section 17, (3) split demo, video and pitch work.

