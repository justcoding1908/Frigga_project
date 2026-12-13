# NearBuzz

Find events happening near you, and fill the seats at the ones you run.

In small towns, events are announced on posters and chat groups. People miss what is happening a few streets away, and organizers can't tell who is coming. NearBuzz is a map-based event app for that: organizers post events with a location and a seat limit, and people find them by distance, book a seat and get a QR ticket.

**Live demo: https://nearbuzz-findevents.vercel.app**

Use the demo buttons on the sign-in page to try it as an attendee or an organizer. Payments are simulated, so no money moves. The free server sleeps when idle, so the first visit may take up to a minute.

## Features and functionality

**Attendees**
- Search by distance (from your location or a sample city), category and date, with results on a map
- **Surprise me**: a spinning wheel that picks a nearby event with free seats
- Book and cancel seats; paid tickets have a 10-minute hold while you pay, and a refund if you cancel before the start
- A QR ticket for each booking
- Seat counts that update live, without reloading
- A public questions and chat section on each event

**Organizers**
- Create and edit events with an exact address, a map pin, up to 3 photos, a seat limit and a price
- Dashboard with totals, charts of bookings per event and per category, and CSV download of attendees
- Door check-in by scanning QR tickets with the phone camera

### Main workflows

1. **Find and book:** search → open an event → book (or pay) → show the QR ticket.
2. **Run an event:** create it → watch bookings → answer questions → scan tickets at the door.

## Technologies used

| Area | Used |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router, TanStack Query, Leaflet with OpenStreetMap, plain CSS |
| Backend | Node.js, Express, TypeScript, Zod, JWT in an httpOnly cookie, pino |
| Database | MongoDB with Mongoose (GeoJSON and a `2dsphere` index) |
| Testing | Vitest, Supertest, mongodb-memory-server, Testing Library |
| Delivery | GitHub Actions, Docker Compose, Vercel, Render, MongoDB Atlas |

## Application architecture

```mermaid
flowchart LR
  B[Browser<br/>React app] -->|pages| V[Vercel]
  B -->|/api| V
  V -->|passes /api on| S[Express API<br/>on Render]
  S -->|live seat counts, server-sent events| B
  S --> M[(MongoDB Atlas<br/>data and photos)]
  S -.->|test mode| R[Razorpay or<br/>simulated payments]
```

The browser talks to one address, so the login cookie works without cross-site settings. Only the live seat stream goes straight to the API, because long connections may be cut by the pass-through.

```
server/src
  routes/ controllers/   HTTP layer
  services/              booking, payments, tickets, cache, live updates
  models/ schemas/       Mongoose models and Zod request schemas
  middleware/            auth, roles, validation, logging, errors
  scripts/               seed, explain, seat check
client/src
  pages/ components/     screens and UI parts
  api/ hooks/ lib/       requests, data hooks, helpers
```

### How overbooking is prevented

Taking a seat is **one conditional database update**: increase `seatsBooked` only if it is below `capacity`. MongoDB applies the check and the increase together, so two people can't both take the last seat. The booking is saved after the seat is claimed; if saving fails, the seat is given back. A unique index stops one person holding two bookings for an event. A test sends 20 parallel bookings at 5 seats and expects exactly 5.

`npm run check:seats` compares every event's count with its bookings and reports any mismatch, without changing anything.

### Why there is no waitlist

A waitlist needs more than a list: notifying people, holding a freed seat for them for a limited time, and passing it on if they don't take it. That adds a second set of holds beside the payment holds, and there is no email or push service to notify anyone with. I chose to keep the seat rule simple and correct. A cancelled seat becomes available at once, and open pages see it live.

### Where photos are stored

Photos are stored **in MongoDB**, in their own collection, limited to 3 per event and 2 MB each. That needs no file server, survives redeploys (Render's free disk is wiped) and is backed up with the data. It doesn't scale well: images enlarge the database and pass through the API. In production I would use object storage such as S3 with a CDN, and store only the address in the database.

### Caching

Identical searches are answered from memory for 30 seconds, with positions rounded to about 100 m. Creating, editing, deleting, booking or cancelling clears the cache, so seat counts are not outdated. The `X-Cache` header shows `HIT` or `MISS`.

### Search performance

One compound index covers location, category and start time. Around Jabalpur in the sample data, a category search reads 3 documents rather than all 25. `npm run explain` prints what each search uses.

### What would change at 100,000 users

| Now | Then |
|---|---|
| Cache, rate limits and live updates live in one server process | Redis for a shared cache and rate limits, and pub/sub to pass seat updates between servers |
| One database | Read replicas for search; bookings still written to the primary |
| Expired holds are swept by a timer inside the API | A job queue and separate workers, also used for notifications |
| Photos in MongoDB | Object storage and a CDN |
| Pages fetched by skipping rows | Cursor-based pages |
| Payment status checked by polling | Razorpay webhooks |

## Setup and installation instructions

Requires Node 20 or later (tested on 22) and MongoDB, local or Atlas.

```bash
npm install
cp server/.env.example server/.env   # set MONGO_URI and JWT_SECRET
cp client/.env.example client/.env
npm run seed                         # sample data; erases existing data
```

Without a Razorpay account, set `PAYMENTS_MODE=simulated` in `server/.env`.

## Instructions to run the application

```bash
npm run dev      # API on http://localhost:4000, web app on http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | API and web app together, with reload |
| `npm test` | All server and client tests |
| `npm run typecheck` | TypeScript check for both |
| `npm run build` | Production build of both |
| `npm run seed` | Fills the database with sample data |
| `npm run check:seats` | Checks seat counts against bookings |
| `npm run explain` | Shows how searches use the database index |

### With Docker

```bash
docker compose up
```

Then open **http://localhost:8080** (that exact address). This starts MongoDB, the API and the web app, and adds sample data to an empty database. `docker compose down` stops it and keeps the data; add `-v` to delete it. It is a demo setup with simulated payments and public passwords.

### Deployment

See [DEPLOY.md](DEPLOY.md) for Vercel, Render and MongoDB Atlas.

## Screenshots and live demo

Live demo: https://nearbuzz-findevents.vercel.app

| Landing page | Search with map |
|---|---|
| ![Landing page](docs/screenshots/landing.png) | ![Event cards beside a map](docs/screenshots/search.png) |
| **Event page** | **Organizer dashboard** |
| ![Event page with photos and booking panel](docs/screenshots/Screenshot 2026-12-13 180117.png) | ![Booking totals and charts](docs/screenshots/dashboard.png) |

## AI development experience

### How I used Code0

I used the **[Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0)** to plan and build the core application. I gave it a goal, it proposed a plan and task list, and I approved the plan before it built.

### Tasks where I used Code0

#### 1. Planning the data model and architecture
- **How Code0 helped:** proposed the folder structure, data models and API routes before writing code.
- **Outcome:** an npm workspaces project with a tested Express server, Mongoose models, a `2dsphere` radius search and cookie-based login.

#### 2. Seat booking without overbooking
- **How Code0 helped:** built booking with an atomic seat limit, then in review found that a cancel racing a booking could free a seat never taken.
- **Outcome:** the seat is now claimed before the booking is saved, with tests for parallel requests (`server/tests/bookings.test.ts`, `review-fixes.test.ts`).

#### 3. Building the React screens
- **How Code0 helped:** built search, event page, My Bookings, organizer dashboard, event form with map picker and route guards on top of the API.
- **Outcome:** a working frontend for both roles, with component tests.

#### 4. Review and debugging
- **How Code0 helped:** reviewed the client and found, among other issues, that cached data could carry over between accounts and that choosing today could list events that had already started.
- **Outcome:** both fixed, with regression tests (`client/tests/review-fixes.test.tsx`).

#### 5. Photos, chat and payments
- **How Code0 helped:** added photo uploads, the event chat, ticket prices and Razorpay test payments with refunds.
- **Outcome:** three features with server and client tests.

## Demo data

`npm run seed` **wipes** users, events, photos, messages and bookings, then creates 45 made-up events at real places in Jabalpur (25), Delhi (10) and Bengaluru (10) over the next three weeks, with a booking behind every taken seat. It refuses to run in production, and needs `--force` for a database that isn't on your computer (`--if-empty` seeds only an empty one; `--add-cities` adds missing Delhi and Bengaluru events and removes nothing).

| Role | Email | Password |
|---|---|---|
| Organizer | maya.organizer@nearbuzz.test | `nearbuzz123` |
| Organizer | arjun.organizer@nearbuzz.test | `nearbuzz123` |
| Attendee | priya.user@nearbuzz.test | `nearbuzz123` |

Venue coordinates are from OpenStreetMap. Photos are CC0 images from Wikimedia Commons ([credits](server/uploads/CREDITS.md)).

## Payments

Razorpay is supported in **test mode only**: put `rzp_test_` keys in `server/.env`. `PAYMENTS_MODE=simulated` shows a pretend payment window with Pay, Fail and Close buttons instead. In production the server refuses simulated payments unless `DEMO_MODE=true`.

## API

All routes are under `/api`. Errors are `{ error, details? }`.

| Method | Path | Access |
|---|---|---|
| GET | `/health` (503 if the database is down) | public |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | public |
| GET | `/auth/me` | signed in |
| GET | `/events?lat&lng&radiusKm&category&from&to&page&limit` | public |
| GET | `/events/:id`, `/events/:id/photos/:photoId` | public |
| GET | `/events/mine` | organizer |
| POST, PATCH, DELETE | `/events`, `/events/:id` | organizer (own events) |
| POST, DELETE | `/events/:id/photos`, `/events/:id/photos/:photoId` | organizer (own events) |
| POST, DELETE | `/events/:id/bookings`, `/events/:id/bookings/me` | signed in |
| GET | `/bookings/me` | signed in |
| GET | `/events/:id/bookings` | organizer (own events) |
| POST, DELETE | `/events/:id/checkout`, `/events/:id/checkout/confirm` | signed in |
| GET | `/events/:id/ticket` | signed in |
| GET, POST | `/events/:id/checkin` | organizer (own events) |
| GET, POST, DELETE | `/events/:id/messages`, `/events/:id/messages/:messageId` | read is public; write is signed in |
| GET | `/live/seats` (server-sent events) | public |

## Validation and error handling

- Every request body, query and id is checked with Zod; failures return 400 with the field names.
- One error handler turns known errors into clear messages; unexpected ones are logged and return a plain 500.
- Login tokens are in httpOnly cookies, passwords are hashed with bcrypt, and sign-in, checkout and chat are rate limited.
- State-changing requests from other websites are refused.
- Uploaded files are checked by their content, not their name.
- The web app has loading, empty and error states, with retry.
- Each request is logged with an id; cookies, bodies and locations are left out.

## Testing and debugging

`npm test` runs **151 server tests** and **139 client tests**. The server tests use a temporary in-memory MongoDB, so they check real database behaviour and need no setup. GitHub Actions runs the type check, tests and build on every push and pull request.

Covered workflows include sign-up and login, radius search, booking and cancelling (including parallel requests), paid checkout and refunds, photos, chat, QR check-in, live updates and caching. The deployed site was also checked for sign-in, search, photos and health.

Some bugs found and fixed:

| Problem | Fix |
|---|---|
| A cancel racing a booking could free a seat that was never taken | Claim the seat first, then save the booking |
| One account could briefly see the previous account's cached data | Clear private data on login and logout |
| Sample events showed seats booked with no attendees behind them | The seed now creates a real booking for every seat |
| The map picker showed a broken pin image | Fixed the Leaflet icon path |
| The QR scanner sent the same code repeatedly | Wait until the code leaves the camera's view |

## Known limitations

- **One server only.** The cache, rate limits and live updates are held in memory.
- **Photos are in the database**, as explained above.
- **No waitlist, notifications, email verification or password reset.**
- **Payments are test or simulated only**, with no webhooks: status is checked every minute.
- **Anyone can register as an organizer**; there is no approval or moderation.
- **Logging out clears the cookie** but does not revoke a copied token, which lasts up to 7 days.
- **The camera scanner needs HTTPS** or `localhost`.
- **Dependency warnings:** `npm audit` reports advisories in `mongoose`/`mongodb`, `react-router` and `zod`. The fixes are version upgrades that need testing and have not been applied yet.
- **The live demo is shared:** visitors can edit or delete sample events, and they expire a few weeks after seeding.
