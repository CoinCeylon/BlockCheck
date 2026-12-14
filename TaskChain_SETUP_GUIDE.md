# Running TaskChain on your own PC

A step-by-step guide for teammates who have just cloned or pulled the repo. Setup takes about 20 minutes, mostly waiting for wallets and the faucet.

You will need:
- Node.js 20 or newer
- Chrome, Brave or Edge
- A free Demeter account
- The Lace wallet extension

---

## 1. Get the code

If you haven't cloned the repo yet:
```bash
git clone https://github.com/CoinCeylon/BlockCheck.git
cd BlockCheck
```
If you already have it:
```bash
cd BlockCheck
git pull
```

## 2. Check Node.js

```bash
node -v
```
It should print `v20.x` or higher. If it doesn't, install the **LTS** version from https://nodejs.org, then **close and reopen** your terminal.

## 3. Install dependencies

```bash
npm install
```
This takes a minute or two. Warnings are normal. Only lines that say `ERR!` are a problem.

**Optional sanity check** (no wallet or internet needed):
```bash
node scripts/selftest.mjs
```

## 4. Get a Demeter API key

Demeter provides the free Blockfrost-compatible API the app uses to read and submit to the Cardano blockchain.

1. Sign in at https://demeter.run (or https://console.demeter.run).
2. Create a project (if you don't have one yet) and add a **Blockfrost** port targeting **Cardano preprod** (not mainnet, not preview).
3. Open the port's management page and copy the **API key**.

## 5. Create your `.env.local` file

Windows (PowerShell):
```powershell
copy .env.example .env.local
```
Mac or Linux:
```bash
cp .env.example .env.local
```
Open `.env.local` and replace the placeholder with your Demeter API key:
```
DEMETER_API_KEY=your_demeter_api_key_here
```
> 🔒 This key is a secret. `.env.local` is already ignored by git. **Never commit it** and never paste it into chat or the docs.

## 6. Install the Lace wallet

1. Go to https://www.lace.io → **Download** → **Add to Chrome**. Only install from that link: fake wallet extensions exist. The publisher is **Input Output**.
2. Pin it with the puzzle-piece icon → pin Lace.
3. Open Lace → **Create** a wallet → **write down the 24 words** → set a name and password.

## 7. Switch Lace to Preprod (important)

Lace starts on **Mainnet**, which uses real money. To switch:
1. Avatar/menu → **Settings** → **Network**.
2. Select **Testnet**. A list of options appears.
3. Under **Cardano**, choose **Preprod** (not Preview). Ignore the Bitcoin and Midnight options.
4. Click **Confirm**.

## 8. Get free test ADA

1. In Lace, click **Receive** and copy the **Cardano** address. It must start with `addr_test1…`.
2. Open https://docs.cardano.org/cardano-testnets/tools/faucet → choose **Preprod Testnet** → paste the address → request.
3. After 1–2 minutes Lace should show about **10,000 tADA**.

**"Rate limit exceeded"?** The faucet allows one request per connection per day. Ask a teammate to send you some tADA from their wallet instead (**Send** → paste your address → 2,000). It arrives in about 20 seconds.

### Need more than one wallet?
To test roles (coordinator plus members) on one PC, the easiest way is **one Chrome profile per wallet**. Click your profile picture in Chrome → **Add**, install Lace in that profile and repeat steps 6–8. Then each role gets its own browser window.

## 9. Run the app

```bash
npm run dev
```
Open **http://localhost:3000** → **Connect wallet** → **Lace** → **Authorize**.

- **Login** asks you to *sign a message*. It's free and proves you own the wallet.
- **Every action** (create project, mint token, claim…) opens a *transaction* popup. It costs about 0.2 tADA and takes about 20 seconds to confirm, so wait before doing the next step.

## 10. Try the demo flow

| Wallet | Role |
|---|---|
| 1 | Coordinator |
| 2 | Member 1 (Frontend) |
| 3 | Member 2 (Backend) |

1. **Coordinator:** create a project with parts `Frontend, Backend`, add a task to each, then in **Access** mint the Frontend token to Member 1 and the Backend token to Member 2.
2. **Member 1:** sees only Frontend, with Backend locked. **Claim** a task, then **Complete** it.
3. **Coordinator:** **Confirm** the task.
4. **Audit tab:** check for "token held ✔" and "Database matches the on-chain record".
5. **Tamper test:** change a task title in `data/db.json`, then click **Re-verify**. The task shows **TAMPERED**.

---

## Good to know

- **Your data is local.** Projects and tasks are saved in `data/db.json` on *your* PC, and git ignores that file. A project made on a teammate's PC won't appear on yours, even though its transactions are on the same public blockchain. For the live demo, run everything from **one** laptop.
- **To start fresh**, stop the server and delete `data/db.json`. It's recreated automatically.
- How the code works is explained in `docs/HOW_IT_WORKS.md` inside the repo.

## Troubleshooting

| Problem | Fix |
|---|---|
| `npm` or `node` not recognised | Install Node.js LTS, then reopen the terminal |
| Lace isn't in the connect list | Refresh the page after installing, and make sure the extension is enabled |
| Network mismatch, or a transaction fails right away | Lace isn't on **Cardano → Preprod** (step 7) |
| Demeter API errors, or the audit shows nothing | Check `.env.local`: `DEMETER_API_KEY` is set with no spaces or quotes, targets a **Cardano preprod** Blockfrost port on Demeter, and you **restarted** `npm run dev` after editing it |
| "Not enough funds" | Get tADA from the faucet or a teammate (step 8) |
| Port 3000 already in use | Close the other terminal running the app, or use the URL Next.js prints (e.g. `:3001`) |
| Wallet asks about "collateral" | Lace → Settings → Collateral → set it (locks 5 tADA) |

Still stuck? Send the exact error message, the step you were on and a screenshot to the team chat.
