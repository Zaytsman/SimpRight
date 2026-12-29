<!-- Source: docs/wiki/Project-Structure.md in the repository. Edit it there: the Publish Wiki workflow overwrites changes made in the wiki. -->

# Project Structure

SimpRight keeps **framework code** (`src/`) apart from **specs** (`tests/`), and both apart from the **descriptions of what to test** (`test-scenarios/`, `docs/`). Specs hold no page logic and no selectors: they call page objects, flows, clients and services through fixtures.

## The tree

```
SimpRight/
├── src/                          framework code
│   ├── config/
│   │   ├── env.ts                loads .env and the environment JSON, validates them; exports env, getUser(role)
│   │   ├── roles.ts              the roles tests act as (ROLES, UserRole, DEFAULT_ROLE)
│   │   ├── project.ts            the app's test ids, logins and run hooks (beforeRun, afterRun)
│   │   └── defineProject.ts      the shape of project.ts
│   ├── envs/
│   │   └── TEST.json             one file per environment: URLs, timeouts, the admin user (${VAR} placeholders)
│   ├── fixtures/                 what specs import as @fixtures
│   │   ├── index.ts              exports test, expect, the UI precondition fixtures and the API step helpers
│   │   ├── base.ts               fixtures shared by both layers: role, authMode, config, user, tokenService, storageState, cleanup
│   │   └── fixtures.ts           merges the API and UI fixtures (mergeTests)
│   ├── api/
│   │   ├── clients/              one client per API area, methods 1:1 with endpoints, on top of BaseClient
│   │   ├── services/             domain operations over clients; parse responses, throw on errors
│   │   ├── dto/                  request and response types
│   │   ├── auth/                 TokenService (token cache per role), apiLogin (the app's login), runUser (the run's customer)
│   │   ├── fixtures/             API fixtures (clients, services, tokens) and step helpers: apiSteps (AUTH, templates; re-exports sendSteps: sendAndAttach), <area>Steps
│   │   └── coverage/             loader of the optional API coverage plug-in
│   ├── ui/
│   │   ├── pages/                page objects, on top of AppPage (the app's base page) and the core BasePage
│   │   │   ├── components/       parts shared by pages, on top of BaseComponent: NavBar, ProductGrid, ProductFilters
│   │   │   └── dialogs/          dialogs, on top of BaseDialog
│   │   ├── flows/                multi-page user journeys (ShoppingFlow)
│   │   ├── auth/                 whether a saved login is still valid (authState)
│   │   ├── visitor/              visitor state the app keeps in browser storage: location, cart
│   │   └── fixtures/             UI fixtures (pages, components, flows), the new-customer state, setup helpers (cartSetup, productSetup)
│   │       └── preconditions/    where a test starts, open<Page><State>Test: openHomePageTest, openProductPageTest, their InLondon / WithNewCustomer / WithNewProduct variants
│   ├── data/
│   │   ├── TestConstants.ts      seeded app values that several tests rely on
│   │   └── factories/            payload builders per area, uniqueName() for created records
│   ├── utils/                    assertHelpers (assertMessage, attachJson, redact), apiChecks (the app's checks; re-exports httpChecks: parseJson, expectStatus, ...), amounts (parseAmount), totp, envUtils
│   └── globalSetup.ts            runs the project's beforeRun and afterRun (the run's customer); UI login in storageState mode
├── tests/                        specs only, one per scenario file
│   ├── api/<area>/*.spec.ts      products/, users/, carts/, ... (13 areas)
│   └── ui/<area>/*.spec.ts       cart/, products/
├── test-scenarios/               what gets automated: the source of truth (format: @simpright/scenarios)
│   ├── api/<area>/*.yml          one file per endpoint (get-products-search.yml)
│   └── ui/<area>/*.yml           one file per feature (product-search.yml)
├── bugs/                         bugs in the app under test: BUG-001.yml, one per root cause
├── docs/
│   ├── api/contracts/            API contracts, one per API area; the reference for API coverage
│   ├── api/CONTRACT_FORMAT.md    the contract format
│   ├── ui/user-stories/          user stories and bug reports with acceptance criteria, the input for the analyst and UI scenarios
│   ├── analysis/                 analysis documents: a summary and test plan per work item (/simpright-qa-analyze-requirements)
│   ├── framework/                how the framework works, one document per area, and conventions.md (the framework's rules)
│   ├── wiki/                     these wiki pages (published by the Publish Wiki workflow)
│   └── AI_WORKFLOW.md            the AI-driven automation cycle
├── scripts/                      the page inspector (see below)
├── .claude/                      the QA agents and the setup's skills: the SimpRight Kit's plugins as plain files, written by npm run apply
├── .github/
│   ├── workflows/                CI (see below), written by npm run apply from simpright.yml
│   └── dependabot.yml            weekly dependency updates, written by npm run apply too
├── .simpright/state.json         what npm run apply last wrote: the kit version and a hash per file
├── package.json                  npm scripts and dependencies, the SimpRight Kit's packages among them (see below)
├── playwright.config.ts          projects, reporters, timeouts, login mode
├── simpright.yml                 the project config for the agents and the kit's commands (the template version, paths, commands, IDs, roles, the core files, test runs)
├── CLAUDE.md                     SimpRight's own rules; imports docs/framework/conventions.md, the framework's
├── .env.example                  the secrets the framework needs (copy to .env)
├── .npmrc / .npmrc.example       registry of the optional coverage package / the user-level token line
└── tsconfig.json                 TypeScript settings and path aliases
```

## How a test is wired

```
tests/ui/products/product-search.spec.ts
   │  import { test, expect } from '@fixtures'
   ▼
src/fixtures/  ──  base.ts (role, config, user, cleanup)
   │               + src/api/fixtures (clients, services, accessToken)
   │               + src/ui/fixtures  (pages, flows, logged-in browser)
   ▼
src/ui/pages, src/ui/flows          src/api/services → src/api/clients → BaseClient
   │                                    │
   ▼                                    ▼
the browser (Playwright page)       Playwright APIRequestContext
   │                                    │
   └────────────── src/config/env.ts (URLs, timeouts, users) ──┘
```

- A spec asks for what it needs by name (`async ({ homePage, productsService }) => ...`). Fixtures are lazy: a UI test that doesn't ask for an API client never creates one.
- The `role` option picks the test user (`test.use({ role: 'admin' })`), and the test starts logged in as that user. `test.use({ authMode: 'none' })` starts logged out.
- Records a test creates are removed by the `cleanup` fixture after the test, pass or fail.

## Playwright projects

| Project | Specs | Notes |
|---|---|---|
| `api` | `tests/api` | No browser. `baseURL` is the API's URL. Starts logged out; tests log in through the fixtures that need a token. |
| `ui` | `tests/ui` | Desktop Chrome. `baseURL` is the site's URL. |
| `inspect` | `scripts/inspect-ui` | The page inspector. Exists only while `npm run inspect:ui` runs, so `npm test` never runs it. |

## Path aliases

Defined in `tsconfig.json` and resolved by Playwright, so imports don't climb folders:

| Alias | Points to |
|---|---|
| `@fixtures` | `src/fixtures/index.ts` (what specs import) |
| `@fixtures/*` | `src/fixtures/*` |
| `@api/*` | `src/api/*` |
| `@ui/*` | `src/ui/*` |
| `@config/*` | `src/config/*` |
| `@data/*` | `src/data/*` |
| `@utils/*` | `src/utils/*` |

## Where new code goes

| You're adding | Put it in | Then |
|---|---|---|
| A test scenario | `test-scenarios/<layer>/<area>/<name>.yml`, with the next free ID | `npm run validate:scenarios` |
| A bug in the app | `bugs/<ID>.yml` with the next free `BUG-` ID; the scenarios that hit it get `knownIssue` and `bug` | `npm run validate:scenarios` |
| A spec | `tests/<layer>/<area>/<name>.spec.ts`, named after its scenario file | |
| A page object | `src/ui/pages/<Name>Page.ts`, extending `AppPage` | Register a fixture in `src/ui/fixtures/fixtures.ts` |
| A part shared by pages | `src/ui/pages/components/` | Expose it from the pages that contain it |
| A dialog | `src/ui/pages/dialogs/`, extending `BaseDialog` | |
| A multi-page journey | `src/ui/flows/` | Register a fixture |
| A UI precondition (the test starts somewhere specific) | `src/ui/fixtures/preconditions/open<Page><State>Test.ts`, extending the merged `test` | Export it from `src/fixtures/index.ts` |
| An API endpoint call | A method on the area's client in `src/api/clients/` | A service method in `src/api/services/` for the happy path |
| A new API area | A client, a service and DTOs | Register them in `src/api/fixtures/fixtures.ts`; document the area in `docs/api/contracts/` |
| Data a test creates | A builder in `src/data/factories/<Area>Factory.ts` | Name records with `uniqueName()` |
| A seeded value several tests use | `src/data/TestConstants.ts` | |
| An environment | `src/envs/<NAME>.json` | Run with `TEST_ENV=<NAME>` |
| A secret | `.env` and `.env.example` (empty value) | A `${VAR}` placeholder in the environment JSON; a GitHub secret for CI |
| A test area folder | `tests/<layer>/<area>/` and `test-scenarios/<layer>/<area>/` | Add it to `ids.areas` in `simpright.yml`, and run `npm run apply` (the custom workflow's area options); `npm run validate:scenarios` checks the first, `npm run doctor` the second |
| A test run (a report family) | An entry in the `runs` list of `simpright.yml` | `npm run apply` writes its caller of `playwright-run.yml` ([Scheduled Runs](Scheduled-Runs#add-a-new-scheduled-run)) |
| A CI step | The SimpRight Kit's actions, in a kit release | The new kit version, then `npm run apply` ([CI Pipeline](CI-Pipeline#changing-the-pipeline)) |
| An agent or skill | The SimpRight Kit's `simpright-qa` plugin, in a kit release | The new kit version, then `npm run apply`, which writes the plugin's new plain files in `.claude/` ([the plugin's README](https://github.com/Zaytsman/SimpRightKit/blob/main/plugins/simpright-qa/README.md#install)) |

## Scripts and the kit's commands

`scripts/` holds the page inspector. The other tools come from the [SimpRight Kit](https://github.com/Zaytsman/SimpRightKit)'s npm packages (`simpright`, `@simpright/scenarios`, `@simpright/portal`; devDependencies pinned to one version), which also hold the scenario and bug formats and the portal's pages:

| Command | Run by | What it does |
|---|---|---|
| `node scripts/inspect-ui.mts` | `npm run inspect:ui` | Starts the page inspector |
| `simpright-scenarios validate` | `npm run validate:scenarios`, CI | Checks the bug files, the scenario files, their IDs and that specs match them; prints the next free IDs |
| `simpright-scenarios check-step-titles` | `npm run check:step-titles`, CI | Compares each test's step titles in a run's JSON report with its scenario's steps |
| `simpright doctor` | `npm run doctor`, CI | Checks `simpright.yml`, that the runs match their workflows, the kit's action steps, the parts' rules, the generated files (the workflows and the plugins' plain files), the kit's entries in `package.json`, what the core files import, and the core files against SimpRightTemplate at the version `template` names |
| `simpright apply` | `npm run apply` | Writes the workflows and `dependabot.yml` (`parts.ci`), the plugins' plain files in `.claude/` and the kit's entries in `package.json` from `simpright.yml`; `--dry-run` shows the diff and writes nothing |
| `simpright-portal build-test-cases` | `npm run test-cases:build` | Builds the Test Cases page (UI and API) from the scenarios |
| `simpright-portal build-bugs` | `npm run bugs:build` | Builds the Bugs page from `bugs/` and the scenarios that name them |
| `simpright-portal build-config` | `npm run portal:build` | Writes `portal.json`, what the portal shows (the brand, the runs, the thresholds), from `simpright.yml` |
| `simpright-portal publish-run` | the `publish-run` action, or by hand on any OS | Writes a run's report into a site folder, keeps the latest runs (`keep-runs`, 10 by default) and refreshes the portal |
| `simpright-portal build-pages` | the `publish-pages` action, CI | Writes the Test Cases, Submit Scenario and Bugs pages and the portal into a site folder |
| `simpright-portal preview` | by hand | Serves a site folder on `http://127.0.0.1:4173/` |
| `simpright-portal open` | `npm run portal:open` | Fetches the newest published portal (`gh-pages`), serves it from git on `http://127.0.0.1:4173/`, only to this machine, and opens it in the browser |

## CI actions

The workflows' steps are the [SimpRight Kit's actions](https://github.com/Zaytsman/SimpRightKit/tree/main/actions) (`Zaytsman/SimpRightKit/actions/<name>`), pinned to the commit of the kit release the npm packages pin; the shell scripts only do git, and `simpright-portal` writes the files.

| Action (script) | Used by | What it does |
|---|---|---|
| `setup` | `playwright-run.yml`, `pr-checks.yml`, `publish-test-cases.yml`, `submit-scenario.yml` | Node.js, `npm ci --ignore-scripts`, and the browsers for UI runs |
| `run-tests` | `playwright-run.yml` | The tests, then the step-title check |
| `publish-run` (`publish-run.sh`) | `playwright-run.yml` | Publishes a run to `gh-pages`: checkout, `simpright-portal publish-run`, push |
| `publish-pages` (`publish-pages.sh`) | `publish-test-cases.yml` | Publishes the Test Cases, Submit Scenario and Bugs pages and the portal to `gh-pages`: checkout, `simpright-portal build-pages`, push |
| `submit-scenario` (`submit-scenario.sh`) | `submit-scenario.yml` | Turns a scenario submitted in an issue into a pull request (`simpright-scenarios add`), or comments what to fix |
| `squash-pages` (`squash-pages.sh`) | `squash-gh-pages.yml`, monthly | Replaces the `gh-pages` history with one commit of the current site |
| `publish-wiki` (`publish-wiki.sh`) | `publish-wiki.yml` | Copies `docs/wiki/` to this wiki |
| `lib/gh-pages-lib.sh` (not an action) | `publish-run.sh`, `publish-pages.sh` | The git steps: checkout of `gh-pages` and push with retries |

## CI workflows

`npm run apply` writes them from `simpright.yml`; they're never edited by hand.

| Workflow | When | What |
|---|---|---|
| `pr-checks.yml` (`verify`) | every pull request to `main` or `develop` | Typecheck, scenario validation, `doctor` (the setup, the generated files and the core against SimpRightTemplate), the build of the portal's pages (no tests) |
| `run-api-tests.yml` | weekdays 02:15 UTC, or by hand | Full API regression, with the coverage report |
| `run-ui-tests.yml` | weekdays 06:15 UTC, or by hand | Full UI regression |
| `custom-api-tests.yml`, `custom-ui-tests.yml` | by hand | One area, optionally filtered with `--grep` |
| `smoke-tests.yml` | by hand | The smoke set (tests tagged `@smoke`) of both projects |
| `playwright-run.yml` | called by the five above | Runs one project (or both) and publishes its report |
| `publish-test-cases.yml` | the scenarios, the bugs, `simpright.yml` or the kit's version change on `main` | Rebuilds the Test Cases, Submit Scenario and Bugs pages and the dashboard |
| `submit-scenario.yml` | an issue made with the scenario form | Opens a pull request to `develop` with the scenario, or comments what to fix ([Submit Scenario](Submit-Scenario)) |
| `publish-wiki.yml` | `docs/wiki/` changes on `main` | Copies `docs/wiki/` to this wiki |
| `squash-gh-pages.yml` | the 1st of each month, or by hand | Replaces the `gh-pages` history with one commit |

## Generated and ignored files

None of these are committed:

| Path | What |
|---|---|
| `.env` | Your secrets |
| `.auth/` | Saved logins in `storageState` mode |
| `node_modules/` | Dependencies |
| `test-results/` | Raw results, the coverage report, inspector output, the built Test Cases page |
| `playwright-report/` | The HTML report (`npm run report`) |
| `.gh-pages/` | The `gh-pages` checkout made by the publish actions, or a site folder built locally |

Previous: [Installation & Setup](Installation-&-Setup).
