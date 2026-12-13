"use client";
import { useCallback, useEffect, useState } from "react";
import { connect, installedWallets, signIn, signEvent, type Login, type TxPlan } from "../lib/wallet";
import { EXPLORER_TX, partTokenName, type ChainEvent, type Grant, type Project, type Task, type TaskStatus } from "../lib/shared";
import type { AuditReport } from "../lib/audit";

type Role = "coordinator" | "member" | "observer";
interface Board {
  names: Record<string, string>; // payment key hash -> display name (off-chain)
  project: Project;
  role: Role;
  me: string;
  accessibleParts: string[];
  waitingForToken: string[];
  tasks: Task[];
  grants: Grant[];
}

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "open", label: "Open" },
  { status: "claimed", label: "Claimed" },
  { status: "completed", label: "Completed" },
  { status: "confirmed", label: "Confirmed" },
];

const short = (s = "", n = 6) => (s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);

function TxLink({ hash, label }: { hash?: string; label?: string }) {
  if (!hash) return null;
  return (
    <a className="tx" href={EXPLORER_TX + hash} target="_blank" rel="noreferrer" title={hash}>
      {label ?? short(hash, 5)} ↗
    </a>
  );
}

export default function App() {
  const [login, setLogin] = useState<Login | null>(null);
  const [wallets, setWallets] = useState<{ name: string; icon: string; id: string }[]>([]);
  const [connected, setConnected] = useState<string | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string; role: Role }[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [view, setView] = useState<"board" | "access" | "audit">("board");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);

  useEffect(() => {
    setWallets(installedWallets());
  }, []);

  const api = useCallback(
    async <T,>(path: string, body?: unknown): Promise<T> => {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (login) {
        headers["x-address"] = login.address;
        headers["x-issued"] = login.issued;
        headers["x-key"] = login.key;
        headers["x-signature"] = login.signature;
      }
      const res = await fetch(path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      return data as T;
    },
    [login],
  );

  const loadProjects = useCallback(async () => {
    if (!login) return;
    setProjects(await api("/api/projects"));
  }, [api, login]);

  const loadBoard = useCallback(async () => {
    if (!login || !projectId) return setBoard(null);
    setBoard(await api(`/api/projects/${projectId}`));
  }, [api, login, projectId]);

  useEffect(() => {
    loadProjects().catch((e) => setError(e.message));
  }, [loadProjects]);
  useEffect(() => {
    loadBoard().catch((e) => setError(e.message));
  }, [loadBoard]);

  async function doConnect(name: string) {
    setError(null);
    try {
      setBusy("Connecting wallet…");
      const { address, networkId } = await connect(name);
      if (networkId !== 0) throw new Error("Switch your wallet to the Preprod test network, then reconnect.");
      setConnected(name);
      const saved = localStorage.getItem(`taskchain-login:${address}`);
      if (saved) {
        const l = JSON.parse(saved) as Login;
        if (Date.now() - Date.parse(l.issued) < 23 * 3600_000) return setLogin(l);
      }
      setBusy("Sign the login message in your wallet (free, no transaction)…");
      const l = await signIn(address);
      localStorage.setItem(`taskchain-login:${address}`, JSON.stringify(l));
      setLogin(l);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  function signOut() {
    setLogin(null);
    setConnected(null);
    setProjects([]);
    setProjectId(null);
    setBoard(null);
  }

  /** prepare on server -> sign & submit in wallet -> commit on server. */
  async function act(input: Record<string, unknown>, label: string): Promise<Record<string, unknown> | null> {
    setError(null);
    try {
      setBusy(`${label}: checking permissions…`);
      const prep = await api<{ metadata: ChainEvent; draft: Record<string, unknown>; tx: TxPlan }>("/api/action", { ...input, step: "prepare" });
      setBusy(`${label}: approve the transaction in your wallet…`);
      const { signedTx, markSpent } = await signEvent(prep.metadata, prep.tx, async (addresses) => {
        const { live } = await api<{ live: string[] }>("/api/utxos", { addresses });
        return new Set(live);
      });
      setBusy(`${label}: verifying and submitting to Cardano…`);
      const { txHash } = await api<{ txHash: string }>("/api/action", { ...input, step: "commit", draft: prep.draft, signedTx });
      markSpent();
      setLastTx(txHash);
      await Promise.all([loadProjects(), loadBoard()]);
      return prep.draft;
    } catch (e) {
      const msg = e instanceof Error ? e.message : typeof e === "object" ? JSON.stringify(e) : String(e);
      if (/All inputs are spent|BadInputsUTxO/i.test(msg))
        setError("Your wallet hasn't caught up with its previous transaction yet. Wait about 30 seconds and try again. (Nothing was recorded.)");
      else if (/user declined|declined|canceled|cancelled/i.test(msg)) setError("Transaction cancelled in the wallet.");
      else setError(msg);
      return null;
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <span className="logo">▦</span> TaskChain <small>access-controlled Kanban on Cardano · preprod</small>
        </div>
        {login && (
          <div className="who">
            <span className="mono" title={login.address}>{short(login.address, 8)}</span>
            <span className="pill">{connected}</span>
            <button className="ghost" onClick={signOut}>Sign out</button>
          </div>
        )}
      </header>

      {busy && <div className="banner busy">{busy}</div>}
      {error && (
        <div className="banner err" onClick={() => setError(null)}>
          {error} <small>(click to dismiss)</small>
        </div>
      )}
      {lastTx && !busy && (
        <div className="banner ok" onClick={() => setLastTx(null)}>
          Transaction submitted: <TxLink hash={lastTx} /> — confirms on-chain in about 20–60 s.
        </div>
      )}

      {!login ? (
        <Connect wallets={wallets} onPick={doConnect} />
      ) : (
        <div className="layout">
          <aside className="side">
            <h3>Projects</h3>
            <ul className="plist">
              {projects.map((p) => (
                <li key={p.id} className={p.id === projectId && !creating ? "active" : ""} onClick={() => { setProjectId(p.id); setView("board"); setCreating(false); }}>
                  <span>{p.name}</span> <span className={`role ${p.role}`}>{p.role}</span>
                </li>
              ))}
              {projects.length === 0 && <li className="muted">No projects yet.</li>}
            </ul>
            <button className="wide" onClick={() => setCreating(true)} disabled={!!busy}>+ New project</button>
          </aside>

          <main className="main">
            {creating ? (
              <NewProject
                disabled={!!busy}
                onCancel={() => setCreating(false)}
                onCreate={async (name, parts, tasks) => {
                  const draft = await act({ action: "createProject", name, parts, tasks }, "Create project");
                  if (draft?.id) {
                    setProjectId(String(draft.id));
                    setCreating(false);
                    setView("board");
                  }
                }}
              />
            ) : !board ? (
              <div className="empty">
                <h2>Pick or create a project</h2>
                <p>The coordinator creates a project split into parts, then grants each member a part-access token. Members only see and work on the parts whose token they hold.</p>
              </div>
            ) : (
              <>
                <div className="phead">
                  <div>
                    <h2>{board.project.name}</h2>
                    <div className="meta">
                      You are <b className={`role ${board.role}`}>{board.role}</b> · policy <span className="mono" title={board.project.policyId}>{short(board.project.policyId, 6)}</span> · registered <TxLink hash={board.project.txHash} />
                    </div>
                  </div>
                  <nav className="tabs">
                    <button className={view === "board" ? "on" : ""} onClick={() => setView("board")}>Board</button>
                    {board.role === "coordinator" && (
                      <button className={view === "access" ? "on" : ""} onClick={() => setView("access")}>Access</button>
                    )}
                    <button className={view === "audit" ? "on" : ""} onClick={() => setView("audit")}>Audit</button>
                    <button className="ghost" onClick={() => loadBoard().catch((e) => setError(e.message))}>↻</button>
                  </nav>
                </div>

                {view === "board" && <BoardView board={board} busy={!!busy} act={act} />}
                {view === "access" && (
                  <AccessView
                    board={board}
                    busy={!!busy}
                    act={act}
                    rename={async (memberPkh, name) => {
                      try {
                        await api("/api/members", { projectId: board.project.id, memberPkh, name });
                        await loadBoard();
                      } catch (e) {
                        setError(e instanceof Error ? e.message : String(e));
                      }
                    }}
                  />
                )}
                {view === "audit" && <AuditView projectId={board.project.id} />}
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}

function Connect({ wallets, onPick }: { wallets: { name: string; icon: string; id: string }[]; onPick: (n: string) => void }) {
  return (
    <div className="connect">
      <h1>Who did what, on which part — provably.</h1>
      <p>
        TaskChain is a Kanban board for projects shared between teams or organisations. Access to each part of the project is a
        token on Cardano, and every claim, completion and sign-off is a signed transaction anyone can audit.
      </p>
      <h3>Connect a Cardano wallet (Preprod network)</h3>
      <div className="wallets">
        {wallets.map((w) => (
          <button key={w.id} onClick={() => onPick(w.id)}>
            <img src={w.icon} alt="" /> {w.name}
          </button>
        ))}
        {wallets.length === 0 && (
          <p className="muted">
            No wallet extension found. Install <a href="https://www.lace.io" target="_blank" rel="noreferrer">Lace</a> or{" "}
            <a href="https://eternl.io" target="_blank" rel="noreferrer">Eternl</a>, switch it to Preprod, and reload.
          </p>
        )}
      </div>
    </div>
  );
}

interface TaskRow {
  partId: string;
  title: string;
  description: string;
}

/** Editable list of tasks; all rows go into one transaction. */
function TaskRows({ rows, setRows, parts }: { rows: TaskRow[]; setRows: (r: TaskRow[]) => void; parts: { id: string; name: string }[] }) {
  const update = (i: number, patch: Partial<TaskRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="rows">
      {rows.map((r, i) => (
        <div key={i} className="row">
          <select value={r.partId} onChange={(e) => update(i, { partId: e.target.value })}>
            {parts.map((p) => (
              <option key={p.id} value={p.id}>Part {p.id}: {p.name}</option>
            ))}
          </select>
          <input className="grow" placeholder="Task title" value={r.title} onChange={(e) => update(i, { title: e.target.value })} />
          <input className="grow" placeholder="Description (optional)" value={r.description} onChange={(e) => update(i, { description: e.target.value })} />
          <button type="button" className="ghost" title="Remove" onClick={() => setRows(rows.filter((_, j) => j !== i))} disabled={rows.length === 1}>×</button>
        </div>
      ))}
      {rows.length < 10 && (
        <button type="button" className="ghost add" onClick={() => setRows([...rows, { partId: rows[rows.length - 1]?.partId ?? parts[0]?.id ?? "A", title: "", description: "" }])}>
          + another task
        </button>
      )}
    </div>
  );
}

function NewProject({
  onCreate,
  onCancel,
  disabled,
}: {
  onCreate: (name: string, parts: string[], tasks: TaskRow[]) => void;
  onCancel: () => void;
  disabled: boolean;
}) {
  const [name, setName] = useState("");
  const [partsText, setPartsText] = useState("Frontend, Backend");
  const [rows, setRows] = useState<TaskRow[]>([{ partId: "A", title: "", description: "" }]);
  const partNames = partsText.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8);
  const parts = partNames.map((n, i) => ({ id: String.fromCharCode(65 + i), name: n }));
  const filled = rows.filter((r) => r.title.trim());

  return (
    <form
      className="card form"
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(name, partNames, filled.filter((r) => parts.some((p) => p.id === r.partId)));
      }}
    >
      <h2>New project</h2>
      <label>Project name</label>
      <input placeholder="e.g. Campus Event App" value={name} onChange={(e) => setName(e.target.value)} required />
      <label>Parts (comma separated) — each part gets its own access token</label>
      <input value={partsText} onChange={(e) => setPartsText(e.target.value)} required />
      <label>First tasks (optional) — created in the same transaction</label>
      <TaskRows rows={rows} setRows={setRows} parts={parts} />
      <div className="row">
        <button disabled={disabled}>
          Create project{filled.length ? ` + ${filled.length} task${filled.length > 1 ? "s" : ""}` : ""} (1 signature)
        </button>
        <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
      </div>
      <small className="muted">You become the coordinator. Your wallet key controls the access-token policy.</small>
    </form>
  );
}

type Act = (input: Record<string, unknown>, label: string) => Promise<Record<string, unknown> | null>;

function BoardView({ board, busy, act }: { board: Board; busy: boolean; act: Act }) {
  const { project, role } = board;
  const blank = (): TaskRow[] => [{ partId: project.parts[0]?.id ?? "A", title: "", description: "" }];
  const [rows, setRows] = useState<TaskRow[]>(blank);
  const [adding, setAdding] = useState(false);
  const filled = rows.filter((r) => r.title.trim());

  return (
    <div>
      {role === "coordinator" &&
        (adding ? (
          <form
            className="card form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await act({ action: "createTasks", projectId: project.id, tasks: filled }, "Create tasks")) {
                setRows(blank());
                setAdding(false);
              }
            }}
          >
            <h4>Add tasks</h4>
            <TaskRows rows={rows} setRows={setRows} parts={project.parts} />
            <div className="row">
              <button disabled={busy || filled.length === 0}>
                Add {filled.length || ""} task{filled.length === 1 ? "" : "s"} (1 signature)
              </button>
              <button type="button" className="ghost" onClick={() => setAdding(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <button className="addtasks" onClick={() => setAdding(true)}>+ Add tasks</button>
        ))}

      {project.parts.map((part) => {
        const open = board.accessibleParts.includes(part.id);
        const tasks = board.tasks.filter((t) => t.partId === part.id);
        return (
          <section key={part.id} className={`part ${open ? "" : "locked"}`}>
            <h3>
              Part {part.id} · {part.name} <span className="mono token">{partTokenName(project.id, part.id)}</span>
              {!open && <span className="lock">🔒 no access token</span>}
            </h3>
            {!open ? (
              <p className="muted">
                {board.waitingForToken.includes(part.id)
                  ? "Access granted — waiting for the token transaction to confirm. Refresh in a minute."
                  : "You don't hold this part's access token, so its tasks are hidden."}
              </p>
            ) : (
              <div className="cols">
                {COLUMNS.map((c) => (
                  <div key={c.status} className="col">
                    <div className="colhead">{c.label} <span>{tasks.filter((t) => t.status === c.status).length}</span></div>
                    {tasks.filter((t) => t.status === c.status).map((t) => (
                      <TaskCard key={t.id} t={t} board={board} busy={busy} act={act} />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function TaskCard({ t, board, busy, act }: { t: Task; board: Board; busy: boolean; act: Act }) {
  const { role, me } = board;
  const [deliverable, setDeliverable] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const mine = t.status === "claimed" && t.claimedBy === me;
  const run = (action: string, label: string, extra: Record<string, unknown> = {}) => act({ action, taskId: t.id, ...extra }, label);
  return (
    <div className="task">
      <div className="ttitle">{t.title}</div>
      {t.description && <div className="tdesc">{t.description}</div>}
      {t.claimedBy && <div className="small">claimed by {t.claimedBy === me ? <b>you</b> : board.names[t.claimedBy] ? <b>{board.names[t.claimedBy]}</b> : <span className="mono">{short(t.claimedBy, 4)}</span>}</div>}
      {t.deliverable && <div className="small">deliverable: {t.deliverable}</div>}
      {t.status === "claimed" && t.txs.rejected && t.rejectReason !== undefined && (
        <div className="sentback">↩ Sent back{t.rejectReason ? `: ${t.rejectReason}` : ""}</div>
      )}
      <div className="txs">
        {(["created", "claimed", "completed", "rejected", "reopened", "unclaimed", "confirmed"] as const).map(
          (k) => t.txs[k] && <TxLink key={k} hash={t.txs[k]} label={k} />,
        )}
      </div>

      {role === "member" && t.status === "open" && <button disabled={busy} onClick={() => run("claim", "Claim")}>Claim</button>}

      {mine && (
        <div className="complete">
          <input placeholder="Deliverable link / note" value={deliverable} onChange={(e) => setDeliverable(e.target.value)} />
          <div className="btns">
            <button disabled={busy} onClick={() => run("complete", "Complete", { deliverable })}>Mark complete</button>
            <button className="ghost" disabled={busy} title="Give the task up so someone else can claim it" onClick={() => run("unclaim", "Unclaim")}>
              Unclaim
            </button>
          </div>
        </div>
      )}

      {role === "coordinator" && t.status === "completed" && !rejecting && (
        <div className="btns">
          <button disabled={busy} onClick={() => run("confirm", "Confirm")}>Confirm ✓</button>
          <button className="ghost" disabled={busy} title="Send the work back to the same member" onClick={() => setRejecting(true)}>Reject ↩</button>
        </div>
      )}
      {role === "coordinator" && rejecting && (
        <div className="complete">
          <input autoFocus placeholder="What needs fixing? (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="btns">
            <button
              className="danger"
              disabled={busy}
              onClick={async () => {
                if (await run("reject", "Reject", { reason })) {
                  setRejecting(false);
                  setReason("");
                }
              }}
            >
              Send back
            </button>
            <button className="ghost" onClick={() => setRejecting(false)}>Cancel</button>
          </div>
        </div>
      )}
      {role === "coordinator" && (t.status === "claimed" || t.status === "completed") && !rejecting && (
        <button className="ghost small-btn" disabled={busy} title="Free the task so any member with access can claim it" onClick={() => run("reopen", "Reopen")}>
          Reopen (free task)
        </button>
      )}
    </div>
  );
}

function AccessView({
  board,
  busy,
  act,
  rename,
}: {
  board: Board;
  busy: boolean;
  act: Act;
  rename: (memberPkh: string, name: string) => Promise<void>;
}) {
  const { project } = board;
  const [editing, setEditing] = useState<{ pkh: string; name: string } | null>(null);
  const blank = () => [{ memberName: "", memberAddress: "", partIds: [] as string[] }];
  const [rows, setRows] = useState(blank);
  const update = (i: number, patch: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const grants = rows.flatMap((r) => (r.memberAddress.trim() ? r.partIds.map((partId) => ({ memberAddress: r.memberAddress.trim(), memberName: r.memberName.trim(), partId })) : []));
  return (
    <div>
      <form
        className="card form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ action: "grant", projectId: project.id, grants }, "Grant access")) setRows(blank());
        }}
      >
        <h4>Grant access — one token per member per part, all in one transaction</h4>
        <div className="rows">
          <div className="grantrow head">
            <span>Name</span>
            <span>Wallet address</span>
            <span>Parts (one access token each)</span>
            <span />
          </div>
          {rows.map((r, i) => (
            <div key={i} className="grantrow">
              <input className="name" placeholder="Name (off-chain)" value={r.memberName} onChange={(e) => update(i, { memberName: e.target.value })} />
              <input className="mono" placeholder="Member wallet address (addr_test1…)" value={r.memberAddress} onChange={(e) => update(i, { memberAddress: e.target.value })} />
              <div className="parts">
              {project.parts.map((p) => (
                <label key={p.id} className="check" title={p.name}>
                  <input
                    type="checkbox"
                    checked={r.partIds.includes(p.id)}
                    onChange={(e) => update(i, { partIds: e.target.checked ? [...r.partIds, p.id] : r.partIds.filter((x) => x !== p.id) })}
                  />
                  {p.id}: {p.name}
                </label>
              ))}
              </div>
              <button type="button" className="ghost" onClick={() => setRows(rows.filter((_, j) => j !== i))} disabled={rows.length === 1}>×</button>
            </div>
          ))}
          {rows.length < 10 && (
            <button type="button" className="ghost add" onClick={() => setRows([...rows, ...blank()])}>+ another member</button>
          )}
        </div>
        <div className="row">
          <button disabled={busy || grants.length === 0}>
            Mint {grants.length || ""} access token{grants.length === 1 ? "" : "s"} (1 signature)
          </button>
        </div>
      </form>
      <table className="grid">
        <thead>
          <tr><th>Member</th><th>Part</th><th>Status</th><th>Grant tx</th><th></th></tr>
        </thead>
        <tbody>
          {board.grants.map((g) => (
            <tr key={`${g.txHash}:${g.partId}:${g.memberPkh}`}>
              <td>
                {editing?.pkh === g.memberPkh ? (
                  <form
                    className="row"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await rename(g.memberPkh, editing.name);
                      setEditing(null);
                    }}
                  >
                    <input className="name" autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                    <button>Save</button>
                    <button type="button" className="ghost" onClick={() => setEditing(null)}>×</button>
                  </form>
                ) : (
                  <div className="member">
                    <b>{g.memberName || <span className="muted">(no name)</span>}</b>
                    <button className="link" title="Edit name (off-chain, no transaction)" onClick={() => setEditing({ pkh: g.memberPkh, name: g.memberName ?? "" })}>✎</button>
                  </div>
                )}
                <div className="mono muted" title={g.memberAddress}>{short(g.memberAddress, 10)}</div>
              </td>
              <td>{g.partId}</td>
              <td>{g.active ? <span className="good">active</span> : <span className="bad">revoked <TxLink hash={g.revokeTxHash} /></span>}</td>
              <td><TxLink hash={g.txHash} /></td>
              <td>
                {g.active && (
                  <button className="ghost" disabled={busy} onClick={() => act({ action: "revoke", projectId: project.id, partId: g.partId, memberPkh: g.memberPkh }, "Revoke")}>
                    Revoke
                  </button>
                )}
              </td>
            </tr>
          ))}
          {board.grants.length === 0 && (
            <tr><td colSpan={5} className="muted">No members yet. Paste a member's wallet address above.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function AuditView({ projectId }: { projectId: string }) {
  const [report, setReport] = useState<AuditReport | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/audit`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setReport(data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    run();
  }, [run]);

  return (
    <div>
      <div className="row">
        <p className="muted grow">
          Rebuilt from the Cardano chain only, then compared to our database. Anyone can run this — no login needed.
        </p>
        <button onClick={run} disabled={loading}>{loading ? "Verifying…" : "Re-verify"}</button>
      </div>
      {err && <div className="banner err">{err}</div>}
      {report && (
        <>
          <div className={`verdict ${report.summary.ok ? "ok" : "bad"}`}>
            {report.summary.ok ? "✔ Database matches the on-chain record" : `✖ ${report.summary.tampered} task(s) do not match the on-chain record`}
            <small>
              {report.summary.events} on-chain events · {report.summary.invalidEvents} rejected · {report.pendingTxs.length} pending
            </small>
          </div>

          <h3>Project</h3>
          <table className="grid">
            <tbody>
              <tr className={report.project.partsOk === false ? "flag" : ""}>
                <td>{report.project.name}</td>
                <td>
                  Name &amp; parts:{" "}
                  {report.project.partsOk === null ? (
                    <span className="muted">not anchored (project registered before this check existed)</span>
                  ) : report.project.partsOk ? (
                    <span className="good">match</span>
                  ) : (
                    <span className="bad">TAMPERED</span>
                  )}
                </td>
                <td className="small">{report.project.problems.join(" ")}</td>
              </tr>
            </tbody>
          </table>

          <h3>Tasks</h3>
          <table className="grid">
            <thead>
              <tr><th>Task</th><th>Part</th><th>On-chain</th><th>Database</th><th>Content hash</th><th>Deliverable</th><th>Notes</th></tr>
            </thead>
            <tbody>
              {report.tasks.map((t) => (
                <tr key={t.taskId} className={t.ok ? "" : "flag"}>
                  <td>{t.title}</td>
                  <td>{t.part}</td>
                  <td>{t.chainStatus}</td>
                  <td>{t.dbStatus}</td>
                  <td>{t.contentOk === null ? "—" : t.contentOk ? <span className="good">match</span> : <span className="bad">TAMPERED</span>}</td>
                  <td>{t.deliverableOk === null ? "—" : t.deliverableOk ? <span className="good">match</span> : <span className="bad">TAMPERED</span>}</td>
                  <td className="small">{t.problems.join(" ")}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>On-chain history</h3>
          <ol className="timeline">
            {report.events.map((e, i) => (
              <li key={i} className={e.valid ? "" : "rejected"}>
                <span className="when">{e.time ? new Date(e.time * 1000).toLocaleString() : ""}</span>
                <b>{e.ev}</b>
                {e.part && <> · part {e.part}</>}
                {e.task && <> · task {e.task}</>}
                {e.actorPkh && <> · by <span className="mono">{short(e.actorPkh, 4)}</span></>}
                {e.tokenProof && <span className="good"> · token held ✔</span>}
                {!e.valid && <span className="bad"> · REJECTED: {e.reason}</span>} <TxLink hash={e.txHash} />
              </li>
            ))}
            {report.events.length === 0 && <li className="muted">No confirmed events yet. New transactions take about a minute to appear.</li>}
          </ol>
        </>
      )}
    </div>
  );
}
