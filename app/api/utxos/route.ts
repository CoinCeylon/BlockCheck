import { blockfrost, handleError, json, requireSession } from "../../../lib/server";

// Which of these addresses' UTxOs are unspent on-chain right now ("txHash#index").
// Wallets can lag behind the chain; the browser uses this to drop already-spent UTxOs.
export async function POST(req: Request) {
  try {
    await requireSession(req);
    const { addresses } = (await req.json()) as { addresses: string[] };
    const live: string[] = [];
    for (const addr of [...new Set(addresses)].slice(0, 5)) {
      for (let page = 1; page < 20; page++) {
        const rows = await blockfrost<{ tx_hash: string; output_index: number }[]>(
          `/addresses/${addr}/utxos?count=100&page=${page}`,
        );
        if (!rows || rows.length === 0) break;
        live.push(...rows.map((r) => `${r.tx_hash}#${r.output_index}`));
        if (rows.length < 100) break;
      }
    }
    return json({ live });
  } catch (e) {
    return handleError(e);
  }
}
