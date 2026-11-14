# Development workflow

`master` is the integration and default branch. Use short-lived branches such as
`dustin/ios-connection` or `stuart/android-connection`, push them, open a PR targeting
`master`, and ask the other developer to review before merging. Shared backend or
protocol changes should include client compatibility notes and fixtures.
Branch protection is not yet configured; review is currently a team convention.

```sh
git clone git@github.com:thelifeandtimes/dungeonsanddungeons.git
cd dungeonsanddungeons
git switch -c yourname/feature
```

Proposed source layout when implementation starts:

- `urbit/`: desk, Gall agent, Hoon rules and tests
- `clients/web/`: shared reference client
- `clients/android/`: Stuart's client
- `clients/ios/`: Dustin's client
- `protocol/`: versioned schemas, examples and conformance fixtures
- `dev/`: Omabit project network configuration and scripts

Each developer should have an independent disposable fake network and private
state outside the checkout. A third shared integration network runs reviewed
builds for phone testing. Do not run divergent builds against the same mutable
pier. Record runtime, pill and desk revisions so environments can be recreated.

Initial setup findings and remaining work are in [dev network](docs/dev-network.md).
There is no build/test command yet. Add CI with the first runnable component:
protocol validation, Hoon rule/agent tests, and relevant client checks. A release
candidate should also pass the two-ship smoke test and both physical phone tests.
