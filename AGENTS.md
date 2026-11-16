Use `master` as the initial and default Git branch unless explicitly instructed otherwise.

This project is in architecture discussion. Documents marked proposed are not
final decisions. Never commit ship piers, login codes, cookies or credentials.

Keep this project's combined runtime, worktrees, caches and generated artifacts
under a soft 40 GB (40,000,000,000 byte) disk budget. Measure allocated blocks,
include temporary/private artifacts and shared runtime inputs, and stop new work
before exhausting the budget. The private storage watchdog stops the three bound
disposable project containers at 32 GB or abnormal event-log growth; do not disable
it to make a test pass. Never operate on `~sarlev` for this project's testing.

Framework Unix mounts must be temporary: unmount after the source commit, including
on failure. Do not leave full source trees importing into Clay during gameplay.
