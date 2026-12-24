import { readFileSync, writeFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";

const html = readFileSync("client/dist/index.html", "utf8");
if (/<script\b[^>]*\bsrc=|<link\b[^>]*\bhref="(?!data:)/i.test(html) ||
    !html.includes("data:image/webp;base64,") || !html.includes("data:font/woff2;base64,")) {
  throw new Error("Expected a self-contained HTML file with embedded artwork and font.");
}

const instructions = `Pomofocus — offline edition

1. Extract the entire ZIP to a permanent folder on your computer.
2. Double-click Pomofocus.html to open it in a current desktop browser (Chrome recommended).
3. Select Focus, Short break or Long break, then press Start. The gear opens Settings.

No account, installation, internet connection or server is needed.

Upgrading? Close the old timer and replace Pomofocus.html at the same path.
Use the same browser profile to keep your local history.

In Reports, choose a date to compare that day with the same weekday last week.
Choose 7 days to compare the week ending on that date with the preceding week.
All time shows your complete history. "New" means a previous value was zero.
Select a task while focusing to track its time. Switching tasks splits the time.
Older sessions without task details appear as Unassigned.

Sessions, tasks and settings stay in your browser's local storage. Reports are
calculated from those sessions. Reopen the same file in the same browser profile.
Private browsing, clearing browser data, or moving or renaming the file can make
saved data unavailable. Your data is not written into the HTML or the ZIP.
Closing the timer ends the current run. Reopening starts a fresh focus cycle.
`;

const libraries = ["react", "react-dom", "scheduler", "lucide-react", "@fontsource-variable/inter", "tailwindcss"];
const notices = libraries.map((name) =>
  `${name}\n\n${readFileSync(`client/node_modules/${name}/LICENSE`, "utf8")}`
).join("\n\n");

const archive = zipSync({
  "Pomofocus.html": strToU8(html),
  "Read me.txt": strToU8(instructions),
  "Third-party notices.txt": strToU8(notices),
});
writeFileSync("client/dist/Pomofocus.zip", archive);
console.log("Created client/dist/Pomofocus.zip");
