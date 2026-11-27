DUNGEONS & DUNGEONS — THE HEARTH
vibeCDA Freeplay judge demo • v0.0.1-rc1 (internal app version 0.8.0)

START
1. Extract the ZIP for your computer into a normal folder.
2. macOS: open Play.command. Linux: run ./play.sh in a terminal.
   If your extractor removed execute permissions, run: sh Play.command
3. Wait for the first boot and installation (several minutes). Your browser opens
   directly into the game. No Urbit account, Docker, Node, Python install or +code
   entry is required. Keep the launcher terminal open while playing.
4. Stop with Ctrl-C in the launcher terminal. Run it again to resume your save.

Use the ARM64 download for Apple Silicon; use x86_64 for an Intel Mac or Linux PC.
The binaries are not notarized by Apple. If macOS blocks them, use the system's
per-app Open Anyway option only if you trust this download. Do not disable
Gatekeeper globally. The macOS packages are assembled and hash-checked on Linux;
native macOS execution has not yet been verified.

PLAY
WASD / arrow keys: walk. Click ground: walk there.
Click a door to select it; click again or press E / Space to approach and enter.
M or click the minimap: toggle room overview. + / - buttons: zoom.
Escape: stop walking / clear selection / close the session panel.
Explore the fortress grounds, keep and dungeon. Watch the top-left status change
to Saved to your ship after movement before stopping. Progress is stored locally.

This is an exploration prototype: shared movement, room travel, persistent
positions and simulation handoff. Combat, crafting and inventory are future work.
This download starts one isolated local test ship (~wes) for solo judging. It
uses the same Urbit backend and browser simulator as our three-ship WebRTC test,
but does not connect judges to the private test network or public Urbit network.
All required code, art and rendering modules are bundled for local/offline play.

SAVES / TROUBLESHOOTING
Linux: ~/.local/share/DungeonsAndDungeons
macOS: ~/Library/Application Support/DungeonsAndDungeons
The terminal prints the exact folder. urbit.log contains startup diagnostics.
Do not delete the save folder while the launcher is running.
The launcher refuses unrelated data folders, binds HTTP to loopback, prevents
two writers, and stops its own instance at 8 GB allocated storage.
First boot requires several GB of free disk space and memory; allow 8 GB disk
and 8 GB RAM. A modern WebGL-capable browser is required.

Advanced: DND_DATA_ROOT=/absolute/empty/folder sh Play.command
Advanced: sh Play.command --no-browser (prints a single-use local launch URL).
Never share the save folder, logs, login codes or browser cookies publicly.

CREDITS / AI DISCLOSURE
Project: Stuart (@thelifeandtimes), Dustin (@jestryn), and contributors
https://github.com/thelifeandtimes/dungeonsanddungeons
Dungeons & Dungeons: GNU GPL version 3 only (GPL-3.0-only); see LICENSE.
Third-party dependencies and artwork retain their own licenses and notices.
Urbit/Vere: Urbit contributors (MIT). Grubbery: nisfeb and contributors (MIT).
Rendering: Three.js contributors (MIT).
Art: KayKit outdoor/dungeon assets; Duelyst; CozyRic Pixel Character Creator.
See licenses/ for the bundled notices. Selected art is used within the game;
this download is not an asset pack.
Python: CPython contributors, distributed by Astral python-build-standalone.
Its distribution license information is included in runtime/python/.
Code, implementation, testing and packaging were developed with AI assistance.

FOR SOURCE BUILDERS
Pin dev/dependencies.json's base pill and Grubbery revision. Use a disposable
builder ship, commit the framework and a %dungeons desk containing game.json,
desk.bill (~) and sys.kelvin ([%zuse 408]); unmount both desks in finally blocks.
Do not use gameplay piers or export saved application state.
Export with +pill/brass %base %grubbery %dungeons. Lens's output-pill sink takes
"dungeons/pill" and returns binary bytes, not JSON/base64. Save as dungeons.pill.
Build with: python3 release/judge/package.py --pill /path/to/dungeons.pill
Dependency archives are verified against release/judge/dependencies.json.
