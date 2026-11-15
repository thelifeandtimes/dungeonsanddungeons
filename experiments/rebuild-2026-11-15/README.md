# Fresh three-ship recovery qualification

The three disposable fake ships were recreated and freshly installed with the
locked Grubbery framework and game **0.7.2**. The polished client again supports
three players, movement, room travel, saved positions, reconnect and simulator
handoff over actual WebRTC and Ames. The ships were left running, with all test
players home and no pending game requests.

The owner authorized desk creation and commits only for these three new project
members. Global and unrelated ship policies were preserved; desk publication
remains blocked. Omabit management is running. Unrelated failed/stopped fleet
members were left as found, and no operation targeted `~sarlev`.

## Preventing another disk incident

The retired destination pier contained 55,240 repeated framework `%into` events,
about 402 GB of event payload. Its full Unix source mount had remained open.
Bootstrap now unmounts immediately after its one source commit, including when
the commit response fails. The fresh destination's inspected event history had
one full framework import; final filesystem checks confirmed that all three
framework mounts were absent.

The private storage timer measures allocated blocks every 30 seconds. It counts
both worktrees, project piers, private/temporary artifacts, boot-pill copies,
reused test tools, container layers/logs and a shared image/runtime reserve.
The measured project allocation at handoff was approximately **6 GB**, including
the 1 GB reserve. The soft budget is 40 GB; the brake stops only the three bound
disposable containers at 32 GB or event growth above 128 MiB/minute. It remained
enabled and untriggered throughout qualification. Its tested executable is
installed outside the checkout so a branch switch cannot remove the safeguard.

The private Lens adapter also verifies project/storage bindings, discovers each
ship's actual loopback port and checks its identity before an administrative
request. Ports are not inferred from member order. This was verified again
after the real destination restart.

## Validation

- All 105 installed source/client checks passed. Text and served clients matched
  exact bytes; canonically rendered JSON matched semantically.
- All 11 durable Ames/checkpoint/home-replica checks passed.
- All 9 checks on the exercised actual destination stop/start path passed,
  including offline queuing, home nexus reload, exactly-once checkpoint recovery
  and restored home replication.
- All 36 hybrid browser checks passed on the final run, including actual data
  channels, owner absence/return, handoff, forged-checkpoint refusal and reload
  recovery. No browser errors were recorded in that run.
- All 14 polished-client UI checks passed: three rendered players, tap/keyboard/
  touch movement, both rooms, saved-position reload, landscape/portrait layouts,
  handoff controls and durable returns. No browser errors were recorded.
- All 15 Python regression tests and all 15 Node test entries passed.

One earlier browser run completed the gameplay/recovery assertions but recorded
an HTTP 400 without its originating URL. Console diagnostics now retain that
location; the error did not recur in the final hybrid or UI runs. It is not
claimed as a diagnosed application defect. The harness also now establishes
the intended visitor host before opening a participant that may legitimately
resume an earlier hosting session. No application source change was required.

These are three ships on one isolated host, tested in Chromium over private
HTTPS. Phone input/layout was emulated, not tested on physical mobile devices.
This is functional exploration qualification, not public-network performance
qualification. Raw reports, screenshots, runtime IDs, machine addresses and
fresh login codes remain private. The sanitized results are in
[`qualification.json`](qualification.json).

See [the playtest guide](../../docs/shared-playtest.md) and
[installation/storage operations](../../docs/exploration-setup.md).
