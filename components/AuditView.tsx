"use client";
// The audit view. No wallet code here, so it also works on the public /audit/<id> page.
import { useCallback, useEffect, useState } from "react";
import { EXPLORER_TX } from "../lib/shared";
import type { AuditReport } from "../lib/audit";

export const short = (s = "", n = 6) => (s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);

export function TxLink({ hash, label }: { hash?: string; label?: string }) {
  if (!hash) return null;
  return (
    <a className="tx" href={EXPLORER_TX + hash} target="_blank" rel="noreferrer" title={hash}>
      {label ?? short(hash, 5)} ↗
    </a>
  );
}

/** Copyable public link to this project's audit page. */
function ShareLink({ projectId }: { projectId: string }) {
  const [copied, setCopied] = useState(false);
  // Filled in after the first render so server and browser render the same HTML.
  const [url, setUrl] = useState(`/audit/${projectId}`);
  useEffect(() => setUrl(`${window.location.origin}/audit/${projectId}`), [projectId]);
  return (
    <div className="share">
      <span className="muted">Public link (no wallet needed):</span>
      <a className="mono" href={`/audit/${projectId}`} target="_blank" rel="noreferrer">{url}</a>
      <button
        className="ghost"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied ✓" : "Copy"}
      </button>
    </div>
  );
}

export function AuditView({ projectId }: { projectId: string }) {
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
        <ShareLink projectId={projectId} />
      </div>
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
