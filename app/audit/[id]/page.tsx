import Link from "next/link";
import { AuditView } from "../../../components/AuditView";

// Public, read-only audit of one project. No wallet or login needed:
// anyone with the link can rebuild the project's history from the Cardano chain.
export default async function PublicAuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <span className="logo">▦</span> TaskChain <small>public audit · Cardano preprod</small>
        </div>
        <Link href="/" className="pill">Open the app →</Link>
      </header>
      <main className="main public">
        <div className="intro">
          <h2>Independent verification</h2>
          <p className="muted">
            This page reads every TaskChain transaction for project <span className="mono">{id}</span> straight from the
            Cardano blockchain, replays them against the access rules, and compares the result with the app&apos;s database.
            You don&apos;t need a wallet or an account, and you don&apos;t have to trust the people running the project.
          </p>
        </div>
        <AuditView projectId={id} />
      </main>
    </div>
  );
}
