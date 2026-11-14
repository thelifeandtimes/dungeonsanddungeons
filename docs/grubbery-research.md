# Grubbery source and application-model research

Inspected November 13, 2026, US/Pacific (some source timestamps are already
November 14 UTC). This is a source audit, not a live-ship deployment or performance
qualification. Recommendations for this game are in [architecture.md](architecture.md).

## Which code is current?

Lattice's [README](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/README.md)
links to `gwbtc/grubbery` as the framework and names `~ricsul-bilwyt` as its desk
publisher. Following its actual build/distribution path gives a more specific answer:

- Upstream `gwbtc/grubbery` default `main` was
  `e2cc23a1cdfa2416239242cad4a0317f1248af64` (October 28).
  Its `develop` tip was `0a175f9c1f1168bfbc1d1d0d12f9255f0cdeea96`.
- Lattice's [current CI](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/.github/workflows/ci.yml)
  boots Grubbery from **`nisfeb/grubbery`, `dist/single-release`**, with Vere 4.6
  and `https://bootstrap.urbit.org/urbit-v4.6.pill`.
- That distribution branch's inspected tip is
  **[`ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b`](https://github.com/nisfeb/grubbery/commit/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b)**,
  merged November 14 at 03:02 UTC (November 13 at 19:02 Pacific).
  [Release PR #19](https://github.com/nisfeb/grubbery/pull/19) addresses migrated
  sharing groups, public permissions, and an unintended upstream kernel mirror.
- GitHub returned **no release entries or tags** for either Grubbery repository.
  This is the newest inspected distribution source, not a semantic-versioned
  Grubbery release and not proof of what `~ricsul-bilwyt` currently serves.
- Lattice `main` was
  [`78c055fb742bb516a7114a9049e59145b85d3945`](https://github.com/nisfeb/lattice/commit/78c055fb742bb516a7114a9049e59145b85d3945),
  with app `code/version.json` **133**. GitHub's latest Lattice release was
  [`v1.0.33`](https://github.com/nisfeb/lattice/releases/tag/v1.0.33), published
  November 10. The app's code version, desktop package release, and framework
  source SHA are different identifiers.

The older [operations notes](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/docs/grubbery-ops.md)
explicitly warn that their branch comparisons go stale. Current CI and fresh
branch queries corroborate the distribution branch; old PR counts do not.

**Recommendation:** qualify the distribution SHA above on disposable fakes,
then lock the successful combination. To establish exact parity with the live
publisher, a mounted export of `%grubbery` from a ship following `~ricsul-bilwyt`
is still useful. Record publisher, Clay revision, Kelvin and export hashes, and
compare the desk tree with Git. Source is available now; no export is required to
begin research or the fake-ship spike. An export is required if source-to-live
parity cannot otherwise be established. Never export the whole pier or secrets.

## Application vocabulary

From the [framework README](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/README.md)
and [nexus types](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/desk/lib/nexus.hoon):

- A **grub** joins stored file content to a process. Its path is an address for
  messages and reads, not just a Unix filename.
- A **nexus** defines a directory's behavior, its loading rules and file processes.
- The **tarball/ball** holds the tree and versioned state. This is framework
  terminology, not a tar archive to rebuild on every request.
- A **fiber** is a resumable monadic process yielding effects (**darts**) and
  receiving events (**intakes**). Reload rebuilds processes from their nexuses.
- A **weir** filters access across directory boundaries; make, poke and peek are
  separate capabilities. App installation and peer access need explicit grants.

For us: persistent game data belongs in grubs, process policy in a small nexus,
and deterministic game calculations in libraries. This is a foundation, not an
existing combat or game engine. Its storage vocabulary "vault" must not be
confused with our protected in-game inventory vault.

## Lifecycle and fast iteration

The [loader implementation](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/desk/lib/loader.hoon)
constructs a new tree from declared rows. Uncovered paths are dropped. `%fall`
preserves an existing value/subtree or supplies a default; `%over` replaces it;
`%stay` carries existing data; `%load` supports transformations. This is a major
persistence boundary: list every saved game subtree and test migrations from
realistic old states, not only from empty worlds.

Lattice's [app nexus](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/code/nex/lattice/app.hoon)
uses a single mutation writer and separate HTTP request fibers. It lays UI assets
as data grubs instead of embedding large byte strings in each process core.
These are useful patterns for our command writer and sprite packs. Reuse the
pattern; do not copy a large application wholesale.

Its [development deploy script](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/scripts/dev-deploy.py)
compares code, writes changes into a local source tree, stamps a version and
lets the app desk sync. Its [build checker](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/scripts/hoon-build-wait.py)
examines file build results and instance errors. Our future deploy helper should
check those plus an actual command round trip and persisted-state invariants.

## Distribution and permissions

Lattice's [release guide](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/docs/releasing.md)
describes two separate update systems: app desks follow a source code tree's
`version.json`; the framework itself follows Clay/Kiln updates. A code edit without
an app version change need not reach subscribers. An app version match does not
prove the code built, the instance restarted, or its routes work.

The pinned [desk nexus](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/desk/gub/nex/desk.hoon)
aggregates each instance's `weir.json` into a desk permission request. Current
Lattice also declares group exposure through `groups.json` and identifies itself
with alias/link metadata. Use these current mechanisms and minimum rights;
older notes about a handwritten `ask.json` or fixed `/apps/shell.shell/...`
address are insufficient as a new application's contract. The latest release's
permission migrations reinforce the need to verify foreign access explicitly.

## Reads, notifications and remote scry

A Grubbery **peek** reads its process/tree model; a **keep** subscribes to changes.
Neither word alone proves sprite bytes traveled through remote scry. Urbit's
[remote-scry guide](https://docs.urbit.org/build-on-urbit/userspace/remote-scry)
describes a separate asynchronous namespace read of published revisions. It does
not invoke an ordinary current-time `on-peek` for arbitrary game state.

The pinned [fiber I/O library](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/desk/lib/fiberio.hoon)
provides `grow`, `keen`, `yawn`, and `cull-farm` through `/sys/scry/main.sig`.
`keen` returns an optional marked noun; validate its body. Supply deadlines and
cancel abandoned requests. `grow` and cull are fire-and-forget at this layer;
verify publication with a second ship. `cull-farm` concerns the published farm,
not ordinary tree deletion, and its comments identify repeated-cull hazards.

Lattice's [publication helper](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/code/lib/lattice-pub.hoon)
uses salted page identifiers. Its app source contains exact-revision readers and
subscription waves as well as fallback paths. Some comments still describe early
unexercised phases, while others describe live findings and newer behavior. The
README is useful orientation, not sufficient proof of all current call paths.
Our requirement is stricter: sprite payloads must never fall back to remote
Grubbery peek or remote HTTP. Instrument and test that explicitly.

Use immutable asset IDs and published paths, with a small control channel for
manifest discovery. Remote-scry paths carry agent, namespace version and revision;
the empty path segment in `/g/x/1/grubbery//1/...` matters. Verify the path generated
by our adapter, especially if framework service namespacing changes. Public art
may be cached by others; do not include private gameplay data in it.

## Dependency boundaries and open checks

[Grubbery declares MIT](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/LICENSE.txt).
[Lattice declares PolyForm Noncommercial 1.0.0](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/LICENSE.md).
The proposed dependency is Grubbery; Lattice is an inspected reference. No code,
UI assets or helper scripts from either have been vendored in this change.

Before adoption, verify: a clean nexus compile on the selected Kelvin; two-way
peer permissions; binary asset publication/read equality; bounded cancellation;
reload during a pending command/transfer/challenge; app version update with data
preserved; behavior under CPU and asset load. Follow with a controlled live-ship
pair: loopback fakes cannot establish public-network latency or real-key behavior.
