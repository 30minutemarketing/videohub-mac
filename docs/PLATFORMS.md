# Platform support

**VideoHub for Mac runs on macOS only.** The hub and installer refuse to start on Windows or Linux. It has been tested on an Apple M4 MacBook Air ([test record](MACOS-BASELINE.md)). Other Apple Silicon Macs and Intel Macs have not been tested. Not every feature in the table has been tried on real hardware; the test record lists what was.

`server/platform.js` owns operating-system integrations. Everything stays local: the hub listens on `127.0.0.1`.

| Feature | How it works on macOS |
|---|---|
| Workspace, scan, notes and live preview | Tested on an Apple M4 MacBook Air (see the test record) |
| Settings location | `~/Library/Application Support/VideoHub` protection settings; install `data/` for hub data |
| Desktop and Documents | `~/Desktop` and `~/Documents` |
| ffmpeg and ffprobe | Native executables on PATH (including Homebrew paths supplied by the launcher) |
| Browser discovery | Chrome, Edge and Chromium in `/Applications` or `~/Applications`; `VIDEOHUB_BROWSER` override |
| App-style hub window | Chrome/Edge via `open -na` with `--app`; default-browser `open` fallback |
| Open media and folders | `open` with default application |
| Reveal a selected file | `open -R` |
| Folder dialog | AppleScript `choose folder`; cancellation leaves the selection unchanged |
| Reversible deletion | Finder Trash via AppleScript; Automation permission may be requested; refusal preserves source |
| Volume information | `df -kP` |
| Render notifications | AppleScript desktop notification; best effort |
| Process list and RAM hogs | `ps -axo`; macOS system processes excluded |
| Render tree stop | Detached render process group; TERM, then KILL after grace period |
| Render priority | Per-process niceness; `taskpolicy` background QoS in slow mode |
| CPU core limit | Unavailable: no supported affinity API; CPU sliders and presets hidden with explanation |
| RAM protection | `vm_stat`: free + inactive + speculative pages × page size |
| Autostart | `~/Library/LaunchAgents/com.videohub.hub.plist`; `launchctl bootstrap` / `bootout` |
| Custom render commands | `/bin/sh -c`, with the same approval step |
| Video encoders | VideoToolbox and x264; Apple Silicon quality / Intel bitrate candidates probed |
| Render template browser lookup | Application browser paths plus `VIDEOHUB_BROWSER` |
| Install, update and uninstall | `setup.sh`, `update.sh`, `uninstall.sh` |
| Desktop launcher | Optional executable `VideoHub.command`; no `.app` bundle |
| Claude Code integration | CLI registration (JSONC-tolerant fallback for OpenCode without its CLI), skill and managed rule |
| OpenCode integration | CLI registration (JSONC-tolerant fallback for OpenCode without its CLI), skill and managed rule |

## macOS permissions and limits

The optional Desktop `VideoHub.command` launcher opens Terminal briefly. No unsigned `.app` bundle is created. After a blocked first launch, use System Settings → Privacy & Security → Open Anyway, then open the launcher again; `bash open.sh` from the installation is an alternative.

Finder may request Automation permission when VideoHub first sends files to Trash. If permission is denied or Finder reports an error, VideoHub keeps the source and reports the refusal. It does not fall back to permanent deletion. macOS has no supported CPU-core affinity API, so the Renders page hides core-power controls while retaining niceness, background QoS and RAM protection.

Raising priority after a slow period can require privileges. Restoration is best effort without elevation; an existing render may keep its lower nice priority until completion. A new render starts with its configured priority. The UI does not promise a precise CPU percentage when affinity is unavailable.

## Agent integration

Setup can target Claude Code, OpenCode or both. Skills share one source file and rules are limited to VideoHub's marked block. Existing unrelated settings and rules remain in their respective agent files. An OpenCode `AGENTS.md` causes OpenCode to prefer that rules file over Claude's global rules; setup prints this consequence and does not copy unrelated rules between agents.

## Not supported

- Windows and Linux.
- CPU core limits; low priority and RAM protection still work.
- Guaranteed restoration of niceness without the required privileges; no elevated helper is installed.
- Permanent deletion as a fallback for an unavailable Trash.
- Native modules, compiled helper programs and unsigned `.app` bundles.
- Renders made from an older template are not rewritten. Their own browser lookup may need updating or the script may need to honor `VIDEOHUB_BROWSER`.

## Still to be tried on real hardware

Other Apple Silicon Macs and Intel Macs. On any Mac not yet covered by the test record: install from a fresh clone, live preview, notes, one render with sound, Stop, Trash restore, `.command` first launch, login startup, update and uninstall.
