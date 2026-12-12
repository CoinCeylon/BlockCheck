"use client";
import dynamic from "next/dynamic";

// Wallet code only runs in the browser.
const App = dynamic(() => import("../components/App"), { ssr: false, loading: () => <p className="boot">Loading…</p> });

export default function Page() {
  return <App />;
}
