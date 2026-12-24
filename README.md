# Glass Pomodoro Timer

A minimalist glass timer with configurable focus and break sessions, tasks, and focus reports. The default cycle is 25 minutes of focus followed by a 5-minute break, with a 15-minute break after every fourth focus session.

## Run locally

From the repository root with Node.js 22 and npm:

```sh
npm ci
npm ci --prefix client
npm ci --prefix server
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the Express server on port 3001. No credentials are needed for the local demo. `npm run build` type-checks and bundles the client.

## How it works

- React 19 and TypeScript drive the UI. Tailwind CSS v4 and native CSS backdrop filters create the glass surfaces. Inter, Lucide icons, and the illustrated background are bundled locally.
- The countdown ticks once per second in React. Finishing a focus session credits the active task and selects a break; finishing a break selects focus. Settings control auto-start and the Web Audio chime.
- Browser local storage holds settings, tasks, and the active task ID. Reloading resets the countdown and cycle count.
- Reports read session logs from the Express API. The client currently bypasses sign-in (`SKIP_AUTH` in `AuthContext`); without Supabase credentials the server keeps sessions in memory until restart. The demo is not a multi-user setup.

