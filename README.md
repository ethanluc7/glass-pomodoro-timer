# Glass Pomodoro Timer

A minimalist glass timer with configurable focus and break sessions, tasks, and focus reports. The default cycle is 25 minutes of focus followed by a 5-minute break, with a 15-minute break after every fourth focus session.

## Open the offline edition

Extract `Pomofocus.zip` to a permanent folder, then double-click `Pomofocus.html` to open it in a current desktop browser. No installation, server, network connection, or sign-in is required.

Your browser stores sessions, tasks, the active task ID, and settings on this device. Reports are calculated from those local sessions. Reopen the same file at the same path in the same browser profile. Local-file storage varies by browser; private browsing, clearing browser data, or moving or renaming the file can make saved data unavailable. The ZIP and HTML do not contain your personal data.

To upgrade, close the old timer and replace `Pomofocus.html` at its original path. Keep using the same browser profile.

## Reports

- Select a date or click a chart column to see that day's sessions and compare with the same weekday one week earlier. Sessions count toward the local date on which they started.
- **7 days** compares the seven days ending on the selected date with the preceding seven. Trends use elapsed time, including partial sessions. “New” means the previous value was zero. The streak counts consecutive focus days ending on the selected date.
- **All time** includes every recorded session. The task breakdown tracks only active focus time, splitting it when you switch tasks. Pauses and breaks do not count toward task time. Older sessions without a task association and time without a selected task appear under **Unassigned**.

## Build from source

From the repository root with Node.js 22.13+ and npm:

```sh
npm ci --prefix client
npm test
npm run package
```

`npm run package` type-checks and builds the single-file app, then writes `client/dist/Pomofocus.zip` with instructions and third-party notices. For development, `npm run dev` serves the client at http://localhost:5173. Browser storage for the development site is separate from the downloaded file. The legacy server is neither started nor packaged.

## How it works

- React 19 and TypeScript drive the UI. Tailwind CSS v4 and native CSS backdrop filters create the glass surfaces. Inter, Lucide icons, and the illustrated background are bundled locally.
- The countdown ticks once per second in React. Finishing a focus session credits the active task and selects a break; finishing a break selects focus. Settings control auto-start and the Web Audio chime.
- Pause, reset, mode changes, completion, and page hide save elapsed time locally. Resuming in under five minutes updates the same entry, excluding time paused. Reloading resets the countdown and cycle count.
- To check a release, unzip it, disconnect from the network, open the HTML file, add and select a task, change a duration, and run a focus session. Reopen the file and check the saved task, setting, and Reports. The app should make no HTTP requests.

