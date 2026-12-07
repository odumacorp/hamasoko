# HamaSoko

A move-out sale marketplace for Kenya, by [Oduma Corp](https://www.odumacorp.com). People who are moving sell what they will not carry; neighbours find it, ask for it and collect it. It installs on a phone like any other app.

## Run it

Needs Node 20 or newer.

```bash
npm install
npm run setup     # creates .env, the database and the demo data
npm run dev       # http://localhost:3000
```

For the installable app and offline support, use a production build: `npm run build && npm start`.

## Demo mode

`DEMO_MODE=true` (the default in `.env`) means:

- SMS messages are not sent. They appear under Admin → SMS log.
- The one-time code is `123456` for members.
- M-Pesa payments are simulated.
- The sign-in page has "Try as…" buttons.

| Demo member | Story | Phone |
| --- | --- | --- |
| Achieng Otieno | Moving from Kilimani to Kisumu | 0711 000 001 |
| Brian Mwangi | Leaving a hostel in Juja | 0711 000 002 |
| Fatuma Ali | Moving abroad from Nyali | 0711 000 003 |
| Kevin Kiprop | Furnishing a bedsitter in Ruaka | 0711 000 004 |
| Grace Wanjiku | Buyer in Rongai | 0711 000 005 |
| Mzee Okello | No smartphone, helped by an agent | 0711 000 006 |

Members use the password `demo1234`.

The admin signs in at `/signin` with `admin@odumacorp.com` and the value of `ADMIN_PASSWORD` in `.env`. The admin account has no one-tap button, and the demo code does not reset its password. Change `ADMIN_PASSWORD` before loading demo data to choose your own.

`npm run db:seed` empties the local database and loads the demo data again.

## Tests

```bash
npm test            # unit tests
npm run build
npm run test:e2e    # browser tests at 360×740 and 1440×900
```

Browser tests use Google Chrome and their own database (`prisma/e2e.db`). To use Playwright's bundled browser, run `npx playwright install chromium` and set `PW_CHANNEL=""`. The crawler takes the longest; leave it out with `npx playwright test flow access clock admin navigation`.

## Landing page on GitHub Pages

<https://odumacorp.github.io/hamasoko/> is a static "opening soon" page served from `docs/` on `main`. It needs no server, and the app itself does not run there: its "Try the demo" button opens <https://hamasoko-demo.onrender.com>. `npm run landing` rebuilds it after wording or drawing changes.

## Public demo on Render (free)

`render.yaml` runs a demo with no other accounts to set up. Open
<https://dashboard.render.com/blueprint/new?repo=https://github.com/odumacorp/hamasoko>, and enter a value for `ADMIN_PASSWORD` when asked.

Know what it is:

- Anyone with the link can use the demo members, and sign up with the code `123456`. Do not enter real personal details.
- No real SMS or money moves.
- The service sleeps when idle, so the first visit afterwards takes about a minute.
- Every restart wipes it back to fresh demo data, including sign-ups and uploaded photos.

## Deploy the live app to Render

1. Create a Blueprint and choose `render.production.yaml` as its file (paid plans).
2. Fill in the values the dashboard asks for. `APP_URL` is the public `https://` address. `ADMIN_PHONE` and `ADMIN_PASSWORD` create the first admin.
3. Photos need an S3-compatible bucket with public read access. Set `S3_PUBLIC_URL` to its public address.
4. Africa's Talking: set the incoming message callback to `APP_URL/api/sms/inbound?token=SMS_INBOUND_TOKEN`.
5. M-Pesa: the callback address is sent with each request. Use `MPESA_ENV=sandbox` until Safaricom approves the live account.

On start the app applies database migrations and adds categories, search words, prohibited items and the first admin if they are missing. It never removes data. The demo data refuses to load in a live setup.

Keep to one instance: live chat updates and rate limits are held in memory.

## Layout

| Folder | What is in it |
| --- | --- |
| `src/app` | Pages and the API entry point |
| `src/components` | Interface |
| `src/lib/domain` | Rules with no database: distance, matching, waiting line, expiry, permissions |
| `src/lib/server` | Database, sign-in, SMS, M-Pesa, storage, API routes |
| `src/lib/i18n` | Swahili wording (English text is the key) |
| `prisma` | Schema, migrations and demo data |
| `tests` | Unit and browser tests |

The product name is set once, in `src/lib/config.ts`.

When the schema changes, add a PostgreSQL migration under `prisma/postgres/migrations` for production.
