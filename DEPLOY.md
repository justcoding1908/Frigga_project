# Deploying NearBuzz

The web app runs on Vercel, the API on Render and the database on MongoDB Atlas.

```
Browser ── Vercel (web app) ── /api passed on to ── Render (API) ── MongoDB Atlas
   └────────────── live seat counts, direct ────────────┘
```

Vercel passes `/api` on to Render so that the browser sees one site and the login cookie works.

This is a **demo** deployment: payments are simulated, so anyone can "buy" a ticket for free, and the demo accounts are public, so any visitor can edit or delete the sample events. Don't put real data in it.

## 1. Database (MongoDB Atlas)

1. Create a free cluster, in or near Mumbai.
2. Add a database user with a long random password.
3. Under **Network Access**, allow `0.0.0.0/0`. Render's free servers have no fixed address. This lets any address try to connect, so the password is what protects the data.
4. Copy the connection string and add the database name before the `?`, like `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/nearbuzz?retryWrites=true&w=majority`.

## 2. Sample data

Run this once from your own computer, in PowerShell, from the project folder:

```powershell
$env:MONGO_URI = 'your connection string'
npm run seed -- --if-empty
Remove-Item env:MONGO_URI
```

The sample events are dated from the day you seed, so after a few weeks they will all be over. To replace everything with fresh ones (this **erases** the live data), run it again with `--force` instead of `--if-empty`.

## 3. API (Render)

1. **New > Blueprint**, then choose this repository. Render reads `render.yaml`.
2. `MONGO_URI`: your connection string.
3. `CLIENT_ORIGIN`: you don't know it yet, so enter `https://example.invalid` for now.
4. After the deploy, open `https://<your-service>.onrender.com/api/health`. It should show `"db":"up"`.

## 4. Web app (Vercel)

1. In `vercel.json`, replace `your-render-service.invalid` with your Render host name, then commit and push.
2. **Add New > Project**, then choose this repository. Leave the root directory as the repository root.
3. Add these environment variables:

| Name | Value |
|---|---|
| `VITE_API_URL` | `/api` |
| `VITE_LIVE_URL` | `https://<your-service>.onrender.com/api` |
| `VITE_DEMO_LOGIN` | `true` |

4. Deploy and copy the site's address.

## 5. Connect them

In Render, set `CLIENT_ORIGIN` to the Vercel address exactly, with no trailing slash, and save. Sign-in and booking are refused from any other address, including Vercel's preview deployments.

## Check

- Sign in with a demo button and book a free event.
- Open the same event in a second window: the seat count should change in both.
- Sign out and in again a few times. If you are told "Too many attempts" early, the server is seeing Vercel's or Render's address instead of yours, and `TRUST_PROXY` needs adjusting.

Free plans sleep when idle, so the first visit after a while can take about a minute.
