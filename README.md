# VideoHub for Mac

**A local review studio and render queue for videos that Claude Code or OpenCode writes as code.**
Ask your agent for a video. It builds a film as a web page that draws every frame in code. VideoHub plays the film straight from its code, so you can watch it, step through frames, draw and leave notes before rendering. Send the notes back to your agent, review the fixes in the reloading preview, then render when you are ready. The queue keeps the computer usable and can re-render only the seconds that changed.

> **macOS only.** Tested on an Apple M4 MacBook Air (see the [test record](docs/MACOS-BASELINE.md)). Other Apple Silicon and Intel Macs have not been tested. It does not run on Windows or Linux.

## About
**Garry Lynn Baker**, Founder · [Fixintoo Media LLC](https://fixintoomedia.com/)

Marketer. Publisher. Creator. Business builder. I build and operate practical online businesses at the intersection of media, marketing, publishing, digital products and technology. [More about me](https://fixintoomedia.com/garry-lynn-baker.html).

VideoHub for Mac is for people who want to use videos to help build a profitable online business, with Smarter Soccer Starts Here as an example. **[Join me on Skool](https://www.skool.com/affiliating)**, where I share this tool.

![Live preview with a note on a frame](docs/screenshots/review-live-preview.png)

![The About page](docs/screenshots/about.png)

## Features
- **Folders** — organize Projects, Renders and Recent renders by video studio or by your own folders, then sort and
  group the lists. A studio’s `tutorials` and `edits` sub-folders show as one folder. Nothing moves on disk.
- **Projects** — every film in your watched folders with its videos, versions, notes and disk use; a live cover for
  films that have no video yet.
- **Live preview, no render** — plays a film from its page (`window.renderOut(t)`), frame-accurate, with its sound,
  scenes and narration on a timeline. Changing the code reloads the open preview in place.
- **Review notes** — click or draw on any frame (or pick a frame range), type what is wrong. **Send to Claude / OpenCode** (Settings → Agent name) copies
  a short message; your agent reads the notes (time, frame, chunk, a close-up picture of your drawing) with `hub_notes`.
- **Check fixes** — a tour through the notes your agent marked fixed, with before/after; "Still there" sends one back.
- **Render queue** — one render at a time on the PC, waits for renders started elsewhere, progress and ETA, a
  render dialog with size/fps/workers/encoder, a copy to any folder, a desktop notification when available.
- **Partial re-render** — a film rendered in 2-second chunks re-renders only the chunks your notes touched, joins the
  film again and saves `film_vN.mp4` with the changed ranges; **Watch only the changes** plays just those.
- **Render protection** (built in) — see below.
- **Recent renders & outputs folder** — every finished render, newest first; each one also hard-linked into one
  outputs folder (a folder per day, no extra disk space).
- **Disk cleanup** — what can safely go (old chunks, silent copies, browser profiles, check frames, old versions) and
  why; always to Trash or the archive, never deleted outright, always with your approval.
- **Sound** — mute/solo/levels per stem, remove the music, duck it under a range, add sounds from your library or
  disk on the timeline; renders use the rebuilt mix.
- **Thumbnail Studio** — sketch a thumbnail (posed mannequins, objects, text, camera/depth/light), send the brief to
  your agent, which makes the variants; annotate a variant, add the final text in code.
- **Agent tools (MCP)** — `hub_live`, `hub_notes`, `hub_note_update`, `hub_render`, `hub_job`, `hub_project`, `hub_workspace`,
  `hub_register_version`, `hub_cleanup`, `hub_thumb_*`; the same tools work from a shell (`node server/cli.js`).

![Projects](docs/screenshots/projects.png)

### Render protection and speed
Built into the Node server, with no compiled helper:
- **Low priority** — uses niceness and background QoS (`taskpolicy`) when a render slows down. macOS has no supported CPU-core affinity API, so VideoHub hides the Render power and slow CPU sliders and explains the limit. Priority and RAM protection remain available.
- **RAM slow mode** — when available RAM crosses a threshold, the newest render slows down; at critical RAM, every render slows down. macOS counts free, inactive and speculative memory through `vm_stat`.
- **Slow down / Normal speed / Stop** per render, or for all renders at once. Restoring a numerically lower nice value can require privileges, so a slowed render may retain its lower priority until it ends. VideoHub does not request elevated privileges; a new render starts with its configured priority.
- **One render at a time**, partial re-renders, workers / encoder / fps controls, and a list of other programs holding RAM (VideoHub never closes them).
- **Hardware encoder** — VideoToolbox, with x264 as the processor fallback. A short encode probe determines what works with the installed ffmpeg.

![Renders](docs/screenshots/renders.png)

## Requirements
A Mac with Node.js 22+, ffmpeg, Google Chrome (or Edge / Chromium) and Claude Code or OpenCode. With [Homebrew](https://brew.sh):

```bash
brew install node ffmpeg
```

```bash
brew install --cask google-chrome
```

## Install
Clone the repository into a folder you want to keep:

```bash
git clone https://github.com/30minutemarketing/videohub-mac.git
```

Open that folder in Claude Code or OpenCode and ask it to install VideoHub, or run the installer yourself. Preview first with `bash setup.sh --dry-run`, then:

```bash
bash setup.sh
```

Setup asks about the workspace, discovered video folders, graphics encoding, agents, review rule, shortcut, login startup and example film. Re-runs keep existing answers, folders and settings. Flags: `--yes`, `--workspace PATH`, `--agents claude,opencode`, and `--watch-found`, `--gpu-encoder`, `--global-rule`, `--shortcut`, `--startup`, `--example` with `yes` or `no`.

Launch with `bash open.sh`, or with the optional Desktop **VideoHub.command**, which briefly opens Terminal. If macOS blocks it the first time, go to **System Settings → Privacy & Security → Open Anyway**, confirm, and open it again.

### Claude Code and OpenCode
Setup detects the installed agents; select one or both with `--agents claude,opencode`. Each receives its own local MCP registration, the shared skill and the optional marked review rule. Restart the selected agent after setup. OpenCode's rules live in `~/.config/opencode/AGENTS.md`; when that file exists OpenCode reads it instead of Claude's global rules. Settings → Agent name controls the review button label.

## Your first film
1. If setup added the example film, its card is on the Projects page. Otherwise the page shows **Welcome to
   VideoHub** with your workspace and films folder (`<workspace>/films`): click **▶ Add the example film**.
2. Click its card: it opens in the **live preview**. Press Space, step with ← →, click on the video to leave a note.
3. Press **🎬 Render** → *Full film*: the queue renders 5 two-second chunks and saves `hello-film_v1.mp4` with sound.
4. Leave a note on a frame, change `film.js` (e.g. a colour), then **🎬 Render** → *Only the fixed parts*: only the
   touched chunks are rendered again → `hello-film_v2.mp4`, and **Watch only the changes** plays them.
What a film folder must contain for each feature: [docs/PROJECT-CONTRACT.md](docs/PROJECT-CONTRACT.md). New films start
from [templates/new-film](templates/new-film).

## Working with your agent
1. **Ask** Claude Code or OpenCode for a video. It builds the film from the template.
2. **Preview** — when it plays, the agent calls `hub_live`, opens the film in VideoHub and stops for your review.
3. **Notes** — watch, leave notes, press **Send to Claude / OpenCode** and paste the message into your chat.
4. **Fix** — the agent reads `hub_notes`, edits the code and marks the fixes. The preview updates itself; repeat as needed.
5. **Render** — when you ask, the agent calls `hub_render`, or you press Render. Later fixes can render only the changed chunks; use Watch only the changes and Check fixes to review them.

If MCP tools are not loaded, the same tools work through `node <VideoHub>/server/cli.js <tool> "<json>"`.

## Optional integrations
| Feature | Needs | Without it |
|---|---|---|
| Ready-made sound effects | a 3D studio engine with `engine/audio/synth.js` (`studioDir` in Settings) | your own sound folder and files from disk |
| Scene editor / 2D layers in the preview | the page includes the hooks from `engine-hooks/` | those editors are hidden |
| Snipp export status | Snipp writing `.renders\*.json` in a watched folder | not shown |
Settings → *Optional parts on this computer* shows what was found.

## Security
VideoHub is a local tool. The server listens on **127.0.0.1 only** and refuses requests with a foreign Host, cross-site
requests from other web pages and writes with a foreign Origin. Its render queue can run shell commands for your
projects, so **never expose port 7788** (no port forwarding, no tunnels, no `0.0.0.0` proxies). It only serves files
inside your watched folders, the archive and its own folders.

## Update
Download the new version into a separate folder. From the new copy preview with `bash update.sh --target /path/to/installed/VideoHub --dry-run`, then repeat without `--dry-run`. The update backs up replaced code and keeps the workspace, settings, queue, films and notes. Restart your agent session afterwards.

## Uninstall
From the installed folder run `bash uninstall.sh --dry-run`, then `bash uninstall.sh`. Only integrations owned by this install are removed: MCP entry, skill, managed rule block, shortcut and login startup. Films, notes, outputs, settings and the program folder remain.

## Troubleshooting
- **macOS Trash permission** — Finder may ask for Automation permission the first time VideoHub moves a file to Trash. Allow it in System Settings → Privacy & Security → Automation for the requesting terminal/process. If denied, VideoHub refuses the operation and keeps the source; it never falls back to permanent deletion.
- **macOS launcher blocked** — use Privacy & Security → Open Anyway after the first blocked launch of `VideoHub.command`, or run `./open.sh`. No `.app` bundle is shipped.
- **macOS Render power is missing** — macOS has no supported CPU-core limit. Low priority, background QoS and RAM protection remain available; the Renders page explains the limitation.
- **The page is blank** — open it in a browser and look at the console; a missing Node 22 or a broken update are the
  usual causes. Restart with the Desktop shortcut.
- **Your agent does not see `hub_*` tools** — start a new session; `claude mcp list` or `opencode mcp list` should show `videohub`. Re-run the installer for that agent if needed.
- **"This folder is not a project VideoHub knows"** — put the film inside a watched folder or add its parent folder
  in Settings → Watched folders.
- **"The live preview could not open"** — the page lacks `window.renderOut(t)` / `window.READY`; see
  PROJECT-CONTRACT.md. The message says what is missing.
- **Partial renders refused** — the render script is not chunked (family A) or the film length is unknown:
  `hub_project({set:{render:{env:{DUR:"…"}}}})`.
- **Renders fail at once** — ffmpeg or a native Chrome/Chromium/Edge browser missing (Settings → Tools), or `puppeteer-core` missing for a
  film's render script (VideoHub ships one; run `npm install` in VideoHub's folder).
- **Port 7788 is taken** — set `"port"` in `data/config.json`.

## Development
See the [change log](CHANGELOG.md). `npm test` runs the suites; see [CLAUDE.md](CLAUDE.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## License
[MIT](LICENSE). Based on the open-source [VideoHub by TensaikunYT](https://github.com/TensaikunYT/Videohub); Mac changes © 2026 Garry Lynn Baker, Fixintoo Media LLC.
