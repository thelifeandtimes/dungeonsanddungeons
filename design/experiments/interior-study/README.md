# Interior rendering study

**Proposed visual experiment, 2026-11-13.** Open [study.html](study.html) as a local HTML file or in the inline preview. It needs WebGL and network access to jsDelivr for the pinned Three.js 0.180.0 and PixiJS 8.13.2 modules. Character images are embedded; there is no game server, account, API key or asset service dependency.

The same six LPC layers form one character in two renderers. Compare three material palettes, compact versus docked UI, four character facings, two shirt tints, three placements and room illumination. Position changes are preset inspection views, not movement commands. The inventory is a layout mockup.

The Three.js example uses textured box geometry, a lit camera-facing character mesh, alpha testing, a contact shadow and a furnace light. The PixiJS example projects the same room boxes into 2D faces and sorts objects by ground depth. Neither example has bloom, depth of field, combat, animated walking, pathfinding, remote scry, real inventory or authoritative collision. This is deliberately simple test art, not an approximation of finished Octopath assets. The renderer comparison is qualitative, not a performance benchmark.

Edit [study.template.html](study.template.html), then rebuild using only Python's standard library:

```sh
python3 design/experiments/interior-study/build.py
```

The build verifies every local LPC source digest and embeds the PNGs and credits into the output. It performs no downloads. [sources.json](lpc/sources.json) retains immutable upstream URLs, licenses and hashes for reacquisition. [CREDITS.md](CREDITS.md) describes authorship and changes. Keep these records with any extracted sprites.

The report and proposed integration plan are in [visual library research](../../../docs/visual-library-research.md). No production dependencies, game desk files or transport fixtures were changed for this study.
