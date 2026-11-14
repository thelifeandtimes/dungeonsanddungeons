# Development network: findings and proposed setup

Inspected 2026-11-13. No ships or proxies have been created for this project.

The current `omabit` on PATH exposes only `tend` commands. The adjacent Omabit
source checkout describes a separate Go ship manager with development fake
support. Resolve the executable/version before writing project automation.

That checkout's 2026-10-14 fake-networking diagnostic shows fake Ames sockets
bound to loopback inside separate containers. Separate fake ships are therefore
not necessarily a communicating project network. A shared namespace or supported
fake-network topology needs explicit qualification. Do not assume that publishing
HTTP makes Ames work, and do not use duplicate fake identities in one network.

Proposed first topology: two distinct fake identities on a single Linux runner,
inside an isolated compatible fake network. Keep that network on the runner;
remote phones and Dustin's development machine access ship HTTP via the tailnet.
This avoids stretching fake Ames routing across developer laptops.

Use Omabit lifecycle management once the correct executable and project-network
capability are verified. Pin runtime/pill versions and persist project ownership,
ports and topology. Validate an agent-to-agent round trip before game work.

The inspected host already has active Tailscale Serve mappings. Add dedicated
unused HTTPS ports without resetting existing mappings. Proxy loopback Eyre
listeners with Tailscale Serve; keep ship authentication enabled. The web client
should use a same-origin development proxy for ship APIs and event streams.
Never commit piers, login codes, cookies or local network credentials.

Dustin needs tailnet membership or access to the shared development node in
addition to GitHub access. Validate HTTPS and an authenticated subscription from
his machine and both phones, including background/resume and reconnect. Local
status alone cannot prove remote access.

Completion checklist:

- [ ] Select correct Omabit ship-manager binary and version.
- [ ] Verify supported communicating fake-network topology.
- [ ] Provision two distinct fakes and prove agent-to-agent communication.
- [ ] Add dedicated tailnet HTTPS endpoints, preserving existing services.
- [ ] Verify remote login/subscriptions from Dustin and both phones.
- [ ] Automate repeatable creation, deployment, inspection and teardown.

References:
- https://github.com/thelifeandtimes/omabit
- https://tailscale.com/docs/features/tailscale-serve
