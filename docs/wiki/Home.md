<!-- Source: docs/wiki/Home.md in the repository. Edit it there: the Publish Wiki workflow overwrites changes made in the wiki. -->

# SimpRight

**SimpRight** is an automated test framework built with **TypeScript** and **Playwright**. It tests the UI and API of the [Practice Software Testing](https://practicesoftwaretesting.com) Toolshop, a public demo web shop.

It is also an example of **AI-assisted test automation**: Claude Code agents write API contracts, test scenarios and specs, review the tests and diagnose failures, and a person approves each step.

## Highlights

- **UI tests** built on page objects, reusable components and multi-page flows.
- **API tests** built on typed clients, services and DTOs.
- **One set of fixtures** for both layers, with role-based test users. Tests start already logged in.
- **Per-environment config** in JSON. Secrets stay in a git-ignored `.env`.
- **Test scenarios in YAML** are the source of truth for what gets automated. A schema and a validator keep scenarios and specs in sync.
- **API contracts** document each API area. An optional coverage report measures the tests against them.
- **CI on GitHub Actions** with daily regressions, pull request checks and a dashboard on GitHub Pages.
- **AI agents** for the whole cycle: contracts → scenarios → specs → review → healing.

## Getting Started

1. [Installation & Setup](Installation-&-Setup): install the framework, configure it and run the first tests.
2. [Project Structure](Project-Structure): what lives where, and where new code goes.

## Test Scenarios

1. [Add API Scenarios](Add-API-Scenarios): from a story or bug (`/simpright-qa-analyze-requirements`), a contract (`/simpright-qa-write-api-scenarios-from-contract`), your test steps, request/response JSON or a Bruno collection (`/simpright-qa-write-api-scenarios-from-steps`), or by hand.
2. [Add UI Scenarios](Add-UI-Scenarios): from a story or bug (`/simpright-qa-analyze-requirements`), your test steps in plain text (`/simpright-qa-write-ui-scenarios-from-steps`), or by hand.
3. [Submit Scenario](Submit-Scenario): propose a scenario from a form on the portal, which arrives as a pull request.

## Automation

1. [API Automation](API-Automation): turn API scenarios into tests with the API test engineer: plan, approve, implement, review, heal.
2. [UI Automation](UI-Automation): the same for UI scenarios, with the page inspector and the UI test engineer.

## Test Runs

1. [CI Runs](CI-Runs): starting custom and smoke runs by hand on GitHub Actions, and reviewing their results on the Automation Portal.
2. [Local Runs](Local-Runs): running tests on your machine, and scheduling unattended runs with Task Scheduler or cron.

## Study Case

A hands-on exercise: build API and UI coverage with the AI skills on the `study-case` branch, then compare it with `main`.

1. [Overview](Study-Case): what you build, prerequisites, set-up, comparing and starting over.
2. [API Tests](Study-Case-API-Tests): an endpoint from its source code: contract, scenarios, specs, bugs, review.
3. [UI Tests](Study-Case-UI-Tests): a user story: analysis, API and UI scenarios, page objects, specs, bugs, review.

## Skills

Each slash command, the agent it starts and what you get:

| Skill | Agent | Does |
|---|---|---|
| [/simpright-qa-analyze-requirements](Analyze-Requirements) | `requirements-analyst`, then `api-scenario-writer` and `ui-scenario-writer` | An analysis and a test plan from a story or bug, API first, then scenarios for both layers |
| [/simpright-qa-write-api-contracts](Write-API-Contracts) | `api-contract-writer` | API contracts from source code or an OpenAPI spec |
| [/simpright-qa-write-api-scenarios-from-contract](Write-API-Scenarios-From-Contract) | `api-scenario-writer` | API scenarios from a contract, endpoint by endpoint |
| [/simpright-qa-write-api-scenarios-from-steps](Write-API-Scenarios-From-Steps) | `api-scenario-writer` | API scenarios from your test steps, request/response JSON or a Bruno collection |
| [/simpright-qa-write-ui-scenarios-from-steps](Write-UI-Scenarios-From-Steps) | `ui-scenario-writer` | UI scenarios from your test steps in plain text |
| [/simpright-qa-implement-api-scenarios](Implement-API-Scenarios) | `api-test-engineer` | API specs and framework code from scenarios |
| [/simpright-qa-implement-ui-scenarios](Implement-UI-Scenarios) | `ui-test-engineer` | UI specs, page objects and flows from scenarios |
| [/simpright-qa-review-tests](Review-Tests) | `test-reviewer` | Ranked review findings, then the fixes you pick |
| [/simpright-qa-heal-tests](Heal-Tests) | `test-healer` | Why tests failed, then the fixes you pick |
| [/simpright-qa-report-bug](Report-Bug) | `bug-reporter` | Bugs in the app, one per root cause, linked to their scenarios; imports and re-checks |

## Continuous Integration

1. [CI Pipeline](CI-Pipeline): the GitHub Actions workflows, the reusable test job, the `verify` pull request check and its test scopes, secrets, permissions and Dependabot.
2. [Scheduled Runs](Scheduled-Runs): the nightly regressions, and how to change, add, pause or stop a schedule.
3. [GitHub Pages Publishing](GitHub-Pages-Publishing): what the CI publishes to `gh-pages`, by which script, and how the branch stays small.
4. [Automation Portal](Automation-Portal): the dashboard: status, charts, known issues, coverage and run history.
5. [Test Cases Pages](Test-Cases-Pages): the browsable catalog of UI and API scenarios on one page, and how it is built and published.
6. [Bugs Page](Bugs-Page): the bugs found in the app, the tests that hit them and their latest results.

## Framework

How the framework is designed, one document per area, in the repository's [`docs/framework/`](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/README.md). Documents 1–11 are [SimpRightTemplate](https://github.com/Zaytsman/SimpRightTemplate)'s, kept as the template ships them, so they always describe the core SimpRight has; the app layer is SimpRight's own. The rules a new test must follow are in [conventions.md](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/conventions.md), SimpRight's own in [CLAUDE.md](https://github.com/Zaytsman/SimpRight/blob/main/CLAUDE.md).

1. [Architecture](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/01-architecture.md): the layers, the folders, the core and the app, what happens during a run, the design principles.
2. [Configuration](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/02-configuration.md): environments, secrets, `env.ts`, `playwright.config.ts`, the projects, the project file and its logins, users created for the run.
3. [Fixtures](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/03-fixtures.md): the fixture tree: shared, API and UI fixtures, precondition fixtures, cleanup, what `@fixtures` exports.
4. [API Layer](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/04-api-layer.md): `BaseClient`, clients, services, DTOs, tokens, error handling, the coverage hook.
5. [API Specs](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/05-api-specs.md): how an API test is written: steps, the shared checks and send helpers, templates, attachments.
6. [UI Layer](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/06-ui-layer.md): pages, components, dialogs, flows, waiting for the app.
7. [UI Specs](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/07-ui-specs.md): how a UI test is written: preconditions, setup helpers, steps and checks.
8. [Test Data](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/08-test-data.md): seeded constants, factories, unique names, users, cleanup, shared-data safety.
9. [Scenarios, Bugs and Validation](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/09-scenarios-and-bugs.md): scenario and bug files, `simpright.yml`, the validator, `doctor`, the step-title check, the smoke set.
10. [Reporting and Secrets](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/10-reporting-and-secrets.md): reporters, failure messages, attachments, masking, what never reaches a report.
11. [The Page Inspector](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/11-page-inspector.md): a live page's test ids and accessibility tree, read-only.

SimpRight's own: [The Toolshop App Layer](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/app-layer.md), what SimpRight builds on the core for the Toolshop, one section per document above: the API login and the run's customer, the clients, checks and templates, `AppPage`, the visitor's state and the checkout, the fixtures and setup helpers, the test data, the smoke set.

## Links

| | |
|---|---|
| Repository | [github.com/Zaytsman/SimpRight](https://github.com/Zaytsman/SimpRight) |
| Automation Portal (dashboard) | [zaytsman.github.io/SimpRight](https://zaytsman.github.io/SimpRight/) |
| Test Cases, UI and API | [zaytsman.github.io/SimpRight/test-cases](https://zaytsman.github.io/SimpRight/test-cases/) |
| Submit Scenario | [zaytsman.github.io/SimpRight/submit-scenario](https://zaytsman.github.io/SimpRight/submit-scenario/) |
| Bugs | [zaytsman.github.io/SimpRight/bugs](https://zaytsman.github.io/SimpRight/bugs/) |
| The AI workflow | [docs/AI_WORKFLOW.md](https://github.com/Zaytsman/SimpRight/blob/main/docs/AI_WORKFLOW.md) |
| Conventions in detail | [conventions.md](https://github.com/Zaytsman/SimpRight/blob/main/docs/framework/conventions.md) (the framework's), [CLAUDE.md](https://github.com/Zaytsman/SimpRight/blob/main/CLAUDE.md) (SimpRight's own) |

## Tech stack

| | |
|---|---|
| Language | TypeScript 7 (strict) |
| Test runner | Playwright Test 1.63 (Chromium for UI tests) |
| Runtime | Node.js 22.18 or later (developed on 24) |
| Config | JSON per environment, `.env` for secrets (dotenv) |
| Scenarios | YAML, checked against JSON Schemas by `@simpright/scenarios` |
| Checks, portal | The [SimpRight Kit](https://github.com/Zaytsman/SimpRightKit)'s npm packages: `simpright` (`doctor`), `@simpright/scenarios` (the validator), `@simpright/portal` (the pages and publishing) |
| CI | GitHub Actions, reports on GitHub Pages |
| AI | Claude Code agents and skills (the SimpRight Kit's `simpright-qa` plugin) |
