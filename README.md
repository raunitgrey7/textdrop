# Textdrop

Share a text with a link. The text can expire after some time, after a number of views, or both.

Live: https://textdrop-pink.vercel.app

Built with Next.js, TypeScript and Postgres.

## Run it on your computer

You need Node.js 22 or newer. There is no database to set up.

```sh
npm install
npm run dev
```

Then open the address that it prints. For the production version use `npm run build` and `npm start`.

### Tests

```sh
npm run build
npm test
```

This starts the built app with an empty database and checks every rule over HTTP. The same checks run against a deployed app with `BASE_URL=https://your-app.example npm test`.

## Persistence

The texts are stored in **Postgres**, hosted by Neon. Serverless functions start and stop all the time and share no memory, so the app itself keeps nothing between two requests. It talks to Neon over HTTPS and holds no connection open.

Without a `DATABASE_URL` the app uses PGlite, which is Postgres running inside Node, and keeps its files in the folder `.data`. The SQL is the same in both places, so what works on a laptop works when deployed.

There is one table. The first request that needs it creates it, so a deployment has no migration step.

## API

| Request | Answer |
|---|---|
| `GET /api/healthz` | `200 {"ok": true}` when the database answers, otherwise `503 {"ok": false}` |
| `POST /api/pastes` with `content` and, if wanted, `ttl_seconds` and `max_views` | `201` with `id` and `url` |
| `GET /api/pastes/:id` | `200` with `content`, `remaining_views` and `expires_at`. Counts as a view |
| `GET /p/:id` | The page with the text. Counts as a view |

A text that never existed, has expired or has no views left always gives `404`. Every API error is JSON: `{"error": "what is wrong"}`.

## Decisions

- **Checking the limits and counting the view is one SQL statement** (`viewPaste` in `lib/pastes.ts`). With two steps, two requests could both see "1 view left" and both get the text. Postgres locks the row during the update, so only one of them can. A test sends 30 requests at the same moment to a text with 5 views and expects exactly 5 successes.
- **Opening the page counts like an API request.** Otherwise a text with one view could be read any number of times in the browser.
- **One answer for missing, expired and used up.** Nobody can find out whether a text ever existed.
- **Time is a parameter.** The functions that deal with expiry get the current time from outside. With `TEST_MODE=1` it may come from the header `x-test-now-ms`, so expiry can be tested without waiting.
- **Ids are 12 random characters (72 bits)**, too many to guess.
- **The text is always shown as text.** React escapes it, so HTML or scripts inside it never run.
- **Postgres instead of Redis.** Redis can delete keys by itself, but it uses its own clock, and here expiry has to follow the test clock. One SQL statement covers the time, the counter and the reading together.

## Known limits

- `TEST_MODE=1` is on in the live demo. With it, anyone can choose the time for expiry. For real use it has to be off.
- A chat app that loads a link to show a preview uses up a view, because the text is already in the first HTML answer. A "show the text" button would solve that.
- Expired texts are never shown again, but their rows stay in the table. A daily clean-up would be the next step.
- There is no limit on how many texts one visitor can create.
