# SimpRight framework documentation

How the SimpRight test framework works, one document per area. The framework's core and its documents 1–11 are [SimpRightTemplate](https://github.com/Zaytsman/SimpRightTemplate)'s: SimpRight keeps them as the template ships them (they're core files, `core.files` in [`simpright.yml`](../../simpright.yml), and `npm run doctor` checks them), so they always describe the core it has. What SimpRight builds on that core for the Toolshop is in its own documents next to them.

| You want to... | Read |
|---|---|
| Install, run tests, schedule CI runs, use the agents | The [GitHub wiki](https://github.com/Zaytsman/SimpRight/wiki) (source in [`docs/wiki/`](../wiki/)) |
| Know the exact rules a new test must follow | [`conventions.md`](conventions.md): the framework's conventions, for any project built on it; [`CLAUDE.md`](../../CLAUDE.md) imports them and adds SimpRight's own. The agents follow both, and the validator checks part of them |
| See how the AI agents chain together | [`docs/AI_WORKFLOW.md`](../AI_WORKFLOW.md) |
| Read an API area's contract | [`docs/api/contracts/`](../api/contracts/) |

When a document here and the conventions (`conventions.md`, `CLAUDE.md`) disagree, the conventions are the rule.

## The framework's documents (SimpRightTemplate's)

| # | Document | What it covers |
|---|---|---|
| 1 | [Architecture](01-architecture.md) | The layers, the folders, the core and the app, what happens during a run, the design principles |
| 2 | [Configuration](02-configuration.md) | Environments, secrets, `env.ts`, `playwright.config.ts`, the projects, the project file and its logins, users created for the run |
| 3 | [Fixtures](03-fixtures.md) | The fixture tree: shared, API and UI fixtures, precondition fixtures, cleanup, what `@fixtures` exports |
| 4 | [API layer](04-api-layer.md) | `BaseClient`, clients, services, DTOs, tokens, error handling, the coverage hook |
| 5 | [API specs](05-api-specs.md) | How an API test is written: steps, the shared checks and send helpers, templates, attachments |
| 6 | [UI layer](06-ui-layer.md) | Pages, components, dialogs, flows, waiting for the app |
| 7 | [UI specs](07-ui-specs.md) | How a UI test is written: preconditions, setup helpers, steps and checks |
| 8 | [Test data](08-test-data.md) | Seeded constants, factories, unique names, users, cleanup, shared-data safety |
| 9 | [Scenarios and bugs](09-scenarios-and-bugs.md) | Scenario and bug files, `simpright.yml`, the validator, `doctor`, the step-title check, the smoke set |
| 10 | [Reporting and secrets](10-reporting-and-secrets.md) | Reporters, failure messages, attachments, masking, what never reaches a report |
| 11 | [The page inspector](11-page-inspector.md) | A live page's test ids and accessibility tree, read-only |

A change to one of them is made in the template first; SimpRight then moves to the new version with `npx simpright upgrade` ([1](01-architecture.md#the-core-and-the-app)).

## SimpRight's own documents

| Document | What it covers |
|---|---|
| [The Toolshop app layer](app-layer.md) | What SimpRight builds on the core for the Toolshop, one section per document above: the API login and the run's customer, the clients, checks and templates, `AppPage`, the visitor's state and the checkout, the fixtures and setup helpers, the test data, the smoke set |
| [13. Code review, October 2026](13-code-review-2026-10.md) | What the global review of October 2026 found and changed, slice by slice, with the numbers |

## Reading paths

- **New to SimpRight:** 1 → 2 → 3 and the [app layer](app-layer.md), then 4–5 (API) or 6–7 (UI), each with its section of the app layer.
- **Writing an API test:** 5, with 4 and 8, and the app layer's sections 4 and 5.
- **Writing a UI test:** 7, with 6, 8 and 11, and the app layer's sections 6 and 7.
- **Reviewing or maintaining CI:** the wiki's [CI Pipeline](https://github.com/Zaytsman/SimpRight/wiki/CI-Pipeline) and the pages next to it, then 10.
- **Working with the agents:** [`docs/AI_WORKFLOW.md`](../AI_WORKFLOW.md), then 9.

## The kit's parts

SimpRight has every part of the [SimpRight Kit](https://github.com/Zaytsman/SimpRightKit) on, and each documents itself: [CI](https://github.com/Zaytsman/SimpRightKit/tree/main/actions) (the workflows and the publishing), the [portal](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/portal) on GitHub Pages, the [wiki](https://github.com/Zaytsman/SimpRightKit/blob/main/docs/wiki.md), the [QA agents](https://github.com/Zaytsman/SimpRightKit/tree/main/plugins/simpright-qa), the [setup](https://github.com/Zaytsman/SimpRightKit/tree/main/plugins/simpright), and the commands of [`simpright`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/simpright) and [`@simpright/scenarios`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/scenarios). Every key of `simpright.yml` is in the kit's [reference](https://github.com/Zaytsman/SimpRightKit/blob/main/docs/simpright-yml.md). The wiki shows how SimpRight runs them.
