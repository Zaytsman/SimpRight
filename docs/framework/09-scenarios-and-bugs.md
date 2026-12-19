# 9. Scenarios, bugs and validation

The framework is **scenario-driven**: every test comes from a YAML scenario, every known failure from a bug file, and a validator keeps the three (scenarios, specs, bugs) in step. People or the kit's QA agents write the scenarios and the specs; the validator and the step-title check catch what drifts. The formats and both checks come from the kit's [`@simpright/scenarios`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/scenarios) package (`parts.scenarios`).

```
API contracts, user stories, your own test cases                 the inputs
        │
        ▼
<paths.scenarios>/<layer>/<area>/<name>.yml  ──────────►  tests/<layer>/<area>/<name>.spec.ts
        │  knownIssue + bug                                    the known-issue line
        ▼
<paths.bugs>/BUG-001.yml
        all three checked by:   npm run validate:scenarios    (static; in the pull request check too)
        step titles checked by: npm run check:step-titles     (after a run)
```

## Scenario files

`<paths.scenarios>/<layer>/<area>/<name>.yml` (`test-scenarios/` by default), validated by the scenario schema that `paths.scenarioSchema` points to in `node_modules`, as does each file's first line, for the editor:

```yaml
# yaml-language-server: $schema=../../../node_modules/@simpright/scenarios/schemas/scenarios.schema.json
suite: Product search
tags: ["@products"]
scenarios:
  - id: UI-001
    name: Search by name shows only matching products
    tags: ["@smoke"]
    status: automated
    automatedIn: tests/ui/products/product-search.spec.ts
    role: guest
    preconditions:
      - The home page is open.
    steps:
      - Search for "pliers".
      - 'Verify the caption reads "Searched for: pliers".'
      - Verify at least one product is shown.
      - Verify every product name contains "pliers" (case-insensitive).
```

| Part | Rule |
|---|---|
| Location | `<paths.scenarios>/<layer>/<area>/<name>.yml`, the same folders as the spec, with an area from `ids.areas`. API: one file per endpoint, `<method>-<path>.yml` (`get-products-search.yml`, `get-products-by-product-id.yml`); UI: named after the spec |
| File keys | `suite`, `tags` (at least one: `@<area>` for UI, `@<area>-api` for API), `scenarios` |
| Scenario keys, in order | `id`, `name`, `ref`, `tags`, `status`, `automatedIn`, `role`, `knownIssue`, `bug`, `preconditions`, `steps` |
| IDs | The layer's prefix and digits from `ids.layers` (`API-0001`, `UI-001`), numbered across the whole layer; the validator prints the next free one |
| `status` | `manual` for a new scenario; `automated` together with `automatedIn` (the spec's path) |
| `role` | One of `roles` in `simpright.yml`; absent = the default role; `guest` = logged out |
| `preconditions` (UI) | Statements, not actions: "A product that is in stock is in the cart." |
| `steps` | Start with the first user action. Checks are steps that start with `Verify`, in the order they happen; every scenario has at least one. No secret values ("the default user's email", never the address) |

## Bug files

`<paths.bugs>/<ID>.yml` (`bugs/` by default), one per **root cause**, validated by the bug schema (`paths.bugSchema`): `id`, `title`, `status` (`open`, `fixed`, `wont-fix`), `severity`, `layer`, `area`, `affects` (endpoints or pages), `found`, `resolved` (exactly when not open), `ref`, `upstream`, `description`, `steps`, `expected`, `actual`, `evidence`. The folder's `README.md` shows an example.

The lifecycle:

1. A scenario that hits a bug gets `knownIssue` (one sentence naming the wrong behaviour) and `bug: BUG-001`; several scenarios with the same cause share one bug.
2. Its test gets the known-issue line (`test.fail(true, 'Known issue BUG-001: <the same sentence>')`) right before its first `test.step`, after setup. The test passes while the bug is there, and **fails when the bug is fixed**, which is the signal to check it again.
3. When the bug is fixed: `status: fixed` with `resolved`, and the `knownIssue`, `bug` and known-issue line are removed from every scenario and test. With the QA agents, `/simpright-qa-report-bug recheck` does this.

Bug files may be published (the portal's Bugs page), so they never hold secret values.

## The project config: `simpright.yml`

`simpright.yml` (its schema ships in the kit's [`simpright`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/simpright) package) is the project config that the kit's commands and the QA agents read; tests never read it (their config is `src/envs/<ENV>.json` and `.env`, [2](02-configuration.md)).

- **For the scenarios and the agents:** the paths (`paths`, the app's source checkout in `paths.appSource` too), the commands (`runSpec`, `inspectUi`, ...), the ID prefixes and digits, the area folders and file-name patterns (`ids`), and the roles. The agents' facts are under `agents`: per layer the exemplar files, the known-issue line and the agent-critical rules (`agents.api`, `agents.ui`), and the live app's guardrails (`agents.liveApi`: whether the agents may write, the dangerous actions, the app's known transient problems).
- **For the framework's parts:** `parts` (the optional parts in use), `core` (the core files and the seams, [1](01-architecture.md#the-core-and-the-app)), `template` (the template version the core files came from), `ci` (the branches, the Node version and the secret names), `runs` (one entry per test run on CI) and `portal` (the portal's text and health thresholds).
- It points to the conventions (`project.conventions`: `CLAUDE.md` and [`conventions.md`](conventions.md)) instead of repeating them.

## The validator: `npm run validate:scenarios`

`simpright-scenarios validate` is static: it reads files and runs no tests, locally and in the pull request check (`verify`). It checks that:

- the ID settings hold together (each layer its own prefix, the bugs' settings all or none, the file-name patterns), and `paths.scenarioSchema` and `paths.bugSchema` are the package's own schemas;
- every bug file is `<paths.bugs>/<ID>.yml`, matches the bug schema, keeps the key order, and has a `resolved` date exactly when it isn't open;
- every scenario file is in `<layer>/<area>/` with a valid file name, matches the schema, and keeps the key order;
- IDs are unique and well-formed; roles are known; a `knownIssue` comes with an open bug, and a bug with a `knownIssue`;
- a `@smoke` scenario is automated, has no known issue, and its test's tag option matches;
- `automatedIn` exists and is named after the scenario file, and the spec has the `// Scenarios:` comment, the describe `'<tags> - <suite>'`, a test titled `'<ID>: <name>'` verbatim, and the known-issue line with the right bug and text;
- every test in `tests/` has an ID with a scenario automated in that spec.

It ends with the counts and the next free IDs; in the template:

```
Scenarios OK: 10 scenario(s), 10 automated.
Bugs OK: 0 bug(s), 0 open, 0 without a scenario.
Next free IDs: UI-006, API-0006, BUG-001
```

**It finds titles as literal `test('<ID>: <name>'` calls**, which is why tests are never generated in a loop, and templates are called from one `test()` per scenario ([5](05-api-specs.md#templates-tests-that-differ-only-in-data)).

## The project check: `npm run doctor`

`simpright doctor` (the `simpright` package) checks the rest of the setup, statically too, locally and in `verify`: that `simpright.yml` matches its schema and every path it names exists; that the parts in `parts` fit together; that the kit's packages share one version; that the files `npm run apply` wrote are still what it writes; that the core files exist and the core code imports only core files, the seams and packages; and, online, that the core files equal SimpRightTemplate's at the version `template` names. With the CI part it also checks the runs against their workflows and the kit's action pins, and with the agents part the agents' files. The [`simpright` README](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/simpright#what-doctor-checks) has the whole list.

It prints a line per check; in the template, offline:

```
Config OK: simpright.yml matches its schema, and every path it names exists.
Kit OK: simpright, @simpright/scenarios at 1.1.0.
Generated OK: 9 file(s) as simpright apply writes them (.simpright/state.json).
Package OK: package.json has the kit's packages and scripts as simpright apply writes them.
Core OK: 34 file(s), the code importing only each other, 2 seam(s) and packages.
Template: not checked (--offline).
```

`/simpright-doctor` runs it, explains each problem with its fix, and also checks the GitHub settings the parts need.

## The step-title check: `npm run check:step-titles`

Step titles are often template parameters, so only a run shows them. `simpright-scenarios check-step-titles` reads a Playwright JSON report (by default `test-results/results.json`, which every run writes) and compares each test's top-level `test.step` titles with its scenario's steps, verbatim and in order. A failed or skipped test is compared only up to the step it reached.

- Locally: `npm run check:step-titles` after any run. It exits with 1 on a mismatch.
- On CI, with the kit's CI part: a step after the tests adds a warning on the spec for each mismatch. It doesn't fail the job, because a wrong title is a naming defect, not an app failure.

## The smoke set

The scenarios tagged `@smoke`: critical happy paths only, automated, no known issue, only writes the test cleans up itself, fast and stable. You pick the set; the QA agents remove `@smoke` only together with a new known issue, and say so. `npm run test:smoke` runs it locally (`--grep @smoke`, both projects); with the CI part, a run with `grep: '@smoke'` runs it on CI.

## Pages built from the files

With the kit's portal part (`parts.portal`), the scenarios and bugs become pages on the portal:

- **Test Cases:** every scenario, with a switch between the layers: a tree by area and file, with search, status and known-issue filters, the steps, the YAML, and links to the spec and the user story.
- **Submit Scenario:** a form where anyone can propose a scenario, on with the Test Cases page unless `parts.portal.submitScenario` is `false`. It opens a GitHub issue, and a workflow checks the scenario with the validator, gives it the next free ID and opens a pull request with it as `status: manual`. Nothing gets in without your merge.
- **Bugs:** every bug with its linked tests and their latest result; an open bug whose known-issue test passed is flagged for a re-check.

See [`@simpright/portal`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/portal).

## The page inspector

`npm run inspect:ui` shows a live page's test-id elements and accessibility tree, read-only, for writing UI scenarios and page objects: [11. The page inspector](11-page-inspector.md).
