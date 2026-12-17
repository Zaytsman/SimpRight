# 1. Architecture

The framework tests a web app on two layers, its API and its UI, with Playwright and TypeScript. This page is the map: the layers, the folders, the core and the app, and what happens during a run. The template's examples test the [Toolshop demo app](https://practicesoftwaretesting.com) logged out; [SimpRight](https://github.com/Zaytsman/SimpRight) is a full project on the same core.

## The layers

```
  tests/                 specs: one per scenario file, steps only, no page or HTTP logic
     │  import { test, expect, ... } from '@fixtures'
     ▼
  src/fixtures/          the single `test`: shared + API + UI fixtures (mergeTests), helpers re-exported
     │
     ├──► src/api/fixtures/   clients and services per area and token, step helpers (apiSteps.ts, <area>Steps.ts)
     │        │
     │        ▼
     │    src/api/services/   happy-path operations: parse the body, throw on non-2xx
     │        │
     │        ▼
     │    src/api/clients/    one method per endpoint, raw responses, all HTTP through BaseClient
     │
     └──► src/ui/fixtures/    pages, flows, precondition fixtures, UI setup helpers
              │
              ▼
          src/ui/flows/ ─► src/ui/pages/ ─► components/, dialogs/   page objects: locators, actions, waits

  shared by every layer:
  src/config/  env.ts: the one place that reads the environment     src/data/   seeded constants, factories
               project.ts, roles.ts: the app's test ids, logins, run hooks and roles
  src/utils/   masking, assertion messages, the API checks
```

Each layer only calls the one below it:

- **Specs** describe a scenario step by step. They get everything (pages, clients, services, test data) from fixtures and the test-data modules, and they never construct objects, call `page.goto`, use selectors or send HTTP themselves.
- **Fixtures** build the objects a test asks for, set up its starting state and clean up after it. They're lazy: a test pays only for what it uses.
- **Services and page objects** hold the knowledge of the app: what a happy-path call returns, which element is which, what signal says an action is done.
- **Clients and `BaseClient`** are the only code that sends HTTP. That single path is what makes masking, coverage recording and error handling work everywhere.

## The folders

| Folder | Responsible for | Details |
|---|---|---|
| `tests/api/<area>/`, `tests/ui/<area>/` | Specs, one per scenario file, named after it | [5](05-api-specs.md), [7](07-ui-specs.md) |
| `test-scenarios/<layer>/<area>/` (`paths.scenarios`) | What to test: YAML scenarios, the source of truth for specs | [9](09-scenarios-and-bugs.md) |
| `bugs/` (`paths.bugs`) | Defects found in the app, one file per root cause | [9](09-scenarios-and-bugs.md) |
| `src/fixtures/` | `base.ts` (the shared fixtures), `fixtures.ts` (the merge), `index.ts` (what `@fixtures` exports) | [3](03-fixtures.md) |
| `src/api/` | `clients/`, `services/`, `dto/`, `auth/` (tokens), `fixtures/`, `coverage/` (the optional coverage hook) | [4](04-api-layer.md) |
| `src/ui/` | `pages/` (with `components/` and `dialogs/`), `flows/`, `fixtures/` (with `preconditions/`), `auth/` | [6](06-ui-layer.md) |
| `src/config/`, `src/envs/` | Typed, validated configuration per environment (`env.ts`), and the project file: the app's test ids, logins and run hooks (`project.ts`) and its roles (`roles.ts`) | [2](02-configuration.md) |
| `src/data/` | `TestConstants.ts` (seeded values), `factories/` (payload builders, unique names) | [8](08-test-data.md) |
| `src/utils/` | `assertHelpers.ts` (masking, messages, attachments), `httpChecks.ts` (the core's API checks), `apiChecks.ts` (the app's, which re-exports them), `envUtils.ts` | [10](10-reporting-and-secrets.md), [5](05-api-specs.md) |
| `src/globalSetup.ts` | Once per run: the project's `beforeRun` and `afterRun`, and the UI logins of the `storageState` mode | [2](02-configuration.md) |
| `scripts/` | The page inspector | [11](11-page-inspector.md) |
| `.github/` | CI: the template's own workflows, or, with the kit's CI part, the ones `npm run apply` writes from `simpright.yml` | the kit's [CI part](https://github.com/Zaytsman/SimpRightKit/tree/main/actions) |
| `.claude/` | The kit's Claude Code skills (`/simpright-setup`, `/simpright-doctor`) and, with the agents part, the QA agents, written by `npm run apply` | the [SimpRight Kit](https://github.com/Zaytsman/SimpRightKit) |
| `simpright.yml`, `.simpright/` | The project config the kit's commands and the agents read (tests never do), and what `npm run apply` wrote | [9](09-scenarios-and-bugs.md#the-project-config-simprightyml) |
| `docs/framework/` | These docs and the framework's [conventions](conventions.md) | |

The scenarios part, `doctor` and `apply` come from the [SimpRight Kit](https://github.com/Zaytsman/SimpRightKit)'s npm packages, devDependencies pinned to one version: `simpright` (`npm run doctor`, `npm run apply`, `npx simpright upgrade`, the schema of `simpright.yml`) and `@simpright/scenarios` (the scenario and bug schemas, the validator, the step-title check). The kit's other parts (CI, the portal on GitHub Pages, a wiki, the QA agents) are off in the template, and `/simpright-setup` turns on the ones a project wants.

Path aliases (`tsconfig.json`, resolved by Playwright): `@fixtures` (= `src/fixtures/index.ts`), `@api/*`, `@ui/*`, `@config/*`, `@data/*`, `@fixtures/*`, `@utils/*`.

## The core and the app

The framework's **core** is the part every project gets from [SimpRightTemplate](https://github.com/Zaytsman/SimpRightTemplate) and keeps as it ships: `env.ts`, `BaseClient`, `TokenService`, `BasePage`, `BaseComponent`, `BaseDialog`, the base fixtures, `globalSetup`, the assertion and HTTP check helpers, `fillSecret`, the page inspector, `playwright.config.ts`, the framework's [conventions](conventions.md) and these docs (the `core.files` list in `simpright.yml`). Everything else is the **app's**: its clients, services, pages, flows, fixtures, test data and specs. In the template, the app's part is the examples: a products client and service, a home page with its product grid, a precondition fixture, and two specs.

The core reaches the app only through two **seams**, the project's own files:

- [`src/config/roles.ts`](../../src/config/roles.ts): the roles tests act as;
- [`src/config/project.ts`](../../src/config/project.ts): the app's test-id attribute, its logins (API, browser state, login page) and what runs around a run ([2](02-configuration.md#the-project-file)).

A core code file imports only core files, the seams and packages, and `npm run doctor` fails otherwise. Where the app's code does a core job its own way, it builds on the core: `AppPage` extends `BasePage`, and `apiChecks.ts` and `apiSteps.ts` re-export the core's checks and send helpers (`httpChecks.ts`, `sendSteps.ts`) next to the app's own.

`template` in `simpright.yml` records the template version the core files came from, and `npm run doctor` compares them with that version's copies on GitHub. So a project never edits a core file: a change the core needs goes into the template, and the project moves to the new version with `npx simpright upgrade`, which replaces the core files, records the version, and names the project's own files that the template changed too. SimpRight is built this way: its core is the template's, and its app layer adds what the Toolshop needs (e.g. an `AppPage` with the nav bar and the toast, an API login, a customer registered for each run).

## What happens during a run

1. **Config load.** `playwright.config.ts` imports `src/config/env.ts`, which loads `.env`, reads `src/envs/<TEST_ENV>.json`, fills in the `${VAR}` placeholders, validates everything and freezes the result. A missing secret or a bad URL fails here, before any test.
2. **Global setup** (`src/globalSetup.ts`, the main process) runs the project's `beforeRun` (e.g. SimpRight's waits out the demo site's hourly re-seed on CI and registers a customer for the run). In the `storageState` mode (`UI_AUTH_MODE`, or `uiAuthMode` in the env file), it also logs every role in through the app's login page and saves `.auth/<role>.json`.
3. **Workers start** (2 on CI). Each worker gets the worker-scoped fixtures once: `config`, `tokenService` (one login per role per worker) and the auto `apiCoverage` hook.
4. **Each test** resolves only the fixtures it names. A UI test of a logged-in role starts with a browser that's already logged in, because the token is put into the browser's storage before the page loads; a precondition fixture may also open a page or prepare data through the API. An API test gets clients built with the right token. The steps run, then `cleanup` runs the test's undo steps, newest first, pass or fail.
5. **Reporters** write the list output, the HTML report and `results.json`, and on CI JUnit. The optional API coverage reporter compares the recorded calls with the contracts.
6. **Teardown:** the function `globalSetup` returned runs the project's `afterRun` (e.g. deleting the users `beforeRun` created).
7. **On CI**, with the kit's CI part, the step-title check reads `results.json`, and the report is published to the portal on GitHub Pages.

## Design principles

- **Scenarios first.** Every test comes from a YAML scenario, and its title, describe and step titles are the scenario's text verbatim. The validator checks the titles; the step-title check compares the step titles after a run.
- **One path for HTTP.** All requests go through `BaseClient.executeRequest`, so headers, the masking of request errors and coverage recording are the same everywhere.
- **Fixtures, not construction.** Specs never `new` a page or a client, so the wiring (tokens, config, roles) changes in one place.
- **Wait for the app's signal.** Page objects wait for markers, toasts or the app's own requests; there are no fixed sleeps.
- **Independent, parallel tests.** Every test can run alone or next to any other (`fullyParallel`). Data a test changes is its own: unique names, users of its own, records made through the API, and cleanup.
- **Reports may be public.** A public repository's reports and CI logs can be read by anyone, so secrets are masked everywhere, traces are off, and tests look records up at run time instead of hard-coding ids that a reset of the app's data changes.
- **Optional extras stay optional.** The API coverage package is an optional dependency loaded at runtime; a project without it runs the same tests.
- **API over UI.** A check goes to the API unless only the UI can prove it (the QA agents' [layer rules](https://github.com/Zaytsman/SimpRightKit/blob/main/plugins/simpright-qa/skills/analyze-requirements/references/layer-rules.md)). UI tests prepare their data through the API.
