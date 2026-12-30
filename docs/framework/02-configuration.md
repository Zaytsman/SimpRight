# 2. Configuration

Everything that differs between environments or machines (URLs, timeouts, credentials, how the browser runs) is read in one place, [`src/config/env.ts`](../../src/config/env.ts), and handed to the rest of the code as a frozen, typed `env` object. Nothing else reads `process.env`, apart from the few runtime variables listed at the end of this page.

## The sources

| Source | Committed | Holds |
|---|---|---|
| `src/envs/<NAME>.json` | yes | `baseUrl`, `apiBaseUrl`, `defaultTimeoutMs`, `extendedTimeoutMs`, `testUsers` (a user per role, with `${VAR}` placeholders for the credentials) and, optionally, `uiAuthMode` ([below](#how-ui-tests-start-logged-in)) |
| `.env` | **no** (git-ignored) | Only secrets, such as a test user's password (the template's examples need none) |
| `.env.example` | yes | The same keys with empty values; kept in sync when a secret is added |
| Environment variables | | On CI the secrets come from the repository's secrets as variables (the kit's CI part passes the ones `ci.secrets` names); CI writes no `.env` |

`TEST_ENV` picks the JSON file (default `TEST`, case-insensitive), so adding an environment means adding `src/envs/QA.json` and running with `TEST_ENV=QA`.

## How `env.ts` loads it

1. `dotenv` loads `.env` (quietly; a missing file is fine on CI).
2. The selected JSON is read, and `resolvePlaceholders` ([`src/utils/envUtils.ts`](../../src/utils/envUtils.ts)) replaces every `${VAR}` with `process.env.VAR`. It collects **all** missing variables and throws once, so a new machine sees every gap in one message. On GitHub the values are the repository's secrets, and a run without them stops here, before any test.
3. Every field is validated: URLs must be `http(s)` (a trailing `/` is dropped), timeouts must be positive numbers, and each configured user needs a username and a password, under one of the roles in `src/config/roles.ts`. An unknown `TEST_ENV`, `UI_AUTH_MODE`, `uiAuthMode` or `HEADLESS` value fails with the list of allowed values.
4. The result is `Object.freeze`d and exported as `env`. Resolved config holds passwords, so it stays in memory and is never written to disk.

## `EnvConfig`

| Field | From | Used for |
|---|---|---|
| `name` | `TEST_ENV` | Logged at start: `Running against TEST: https://...` |
| `isCI` | `CI` (set by GitHub Actions) | Retries, workers, reporters, the headless default |
| `uiAuthMode` | `UI_AUTH_MODE`, else the JSON's `uiAuthMode`, else `api` (or `storageState`) | How UI tests start logged in (below) |
| `headless` | `HEADLESS` (`true`/`false`); default: headless on CI, headed locally | The `ui` project's browser |
| `baseUrl`, `apiBaseUrl` | the JSON | The UI and API projects' `baseURL`; clients build URLs from `apiBaseUrl` |
| `defaultTimeoutMs` | the JSON (10 s in the template) | Action and `expect` timeouts |
| `extendedTimeoutMs` | the JSON (60 s in the template) | Test and navigation timeouts |
| `testUsers` | the JSON and the secrets | The configured users by role (none in the template: its examples run logged out) |

Helpers next to it: `getUser(role)` (the user created for the run, else the configured one; a role with neither fails with a hint), `setRunUser`, `isRunUser` and `allUsers` (users created for the run, [below](#users-created-for-the-run)), `storageStatePath(role)` (`.auth/<role>.json`), and `findInspectRequest()` for the [page inspector](11-page-inspector.md). It also re-exports the roles from `src/config/roles.ts`: `ROLES`, the `UserRole` type derived from it, and `DEFAULT_ROLE` (the role of a test that sets none).

## `playwright.config.ts`

[`playwright.config.ts`](../../playwright.config.ts) reads only `env` and the project file; it never touches `process.env` for its settings.

| Setting | Value | Why |
|---|---|---|
| `fullyParallel` | `true` | Every test is independent |
| `retries` / `workers` | CI: 1 / 2; locally 0 / Playwright's default | Few workers on CI are kind to a shared app's rate limits |
| `forbidOnly` | on CI | A stray `test.only` fails the run |
| `timeout`, `expect.timeout`, `actionTimeout`, `navigationTimeout` | from `env` | One place to tune |
| `testIdAttribute` | `project.testIdAttribute` ([below](#the-project-file); `data-test` in the template) | What the app marks elements with, so `getByTestId` works |
| `trace` | `'off'` for every project | Traces store requests unmasked (passwords, tokens), and reports may be published ([10](10-reporting-and-secrets.md)) |
| `screenshot`, `video` | on failure only | |
| reporters | `list`, `html` and `json` (`test-results/results.json`, on every run); on CI also `junit`; plus the optional API coverage reporter | [10](10-reporting-and-secrets.md) |

### Projects

| Project | `testDir` | Notes |
|---|---|---|
| `api` | `tests/api` | `baseURL` = `apiBaseUrl`; `authMode: 'none'`, so no API test logs in unless it asks for a token |
| `ui` | `tests/ui` | Desktop Chrome, `headless` from `env` |
| `inspect` | `scripts/inspect-ui` | Exists only while `npm run inspect:ui` sets `SIMPRIGHT_INSPECT`, so `npm test` never runs it ([11](11-page-inspector.md)) |

Why `api` sets `authMode: 'none'`: every test resolves the `storageState` fixture (Playwright's tracing reads the context options). Without `none`, each API test, even one for a public endpoint, would log the default user in, and one failed login would fail the whole API suite.

## The project file

What the framework's core needs from the app under test is in [`src/config/project.ts`](../../src/config/project.ts), typed by `defineProject` ([`src/config/defineProject.ts`](../../src/config/defineProject.ts)), and the roles are in [`src/config/roles.ts`](../../src/config/roles.ts). The core (`env.ts`, `TokenService`, the base fixtures, `globalSetup`, the page inspector, `playwright.config.ts`) reads the project only through these two files.

| Field | What it is | In the template | E.g. [SimpRight's](https://github.com/Zaytsman/SimpRight/blob/main/src/config/project.ts) |
|---|---|---|---|
| `testIdAttribute` | The attribute `getByTestId` looks up | `data-test` (the Toolshop's) | `data-test` |
| `login` | The API login: a user's bearer token and its lifetime, for `TokenService` | Throws "No login is set up" | `POST /users/login`, its `access_token` and `expires_in` |
| `browserState` | The browser storage state of a page logged in with a token | Throws "No login is set up" | The JWT in `localStorage['auth-token']` for the app's origin |
| `uiLogin` (optional) | The login through the app's own page, for the `storageState` mode | none | Its `LoginPage`; a wrong password fails with the site's message |
| `beforeRun`, `afterRun` (optional) | Around the run, in `globalSetup` | none | On CI a wait for the site's hourly re-seed, then a customer registered for the run |

`simpright init` (the [`simpright`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/simpright) package) writes two login presets: `none`, and `bearer`, an API login that returns a bearer token (its path, body fields, token field and lifetime, and the localStorage key the browser keeps it under). `/simpright-setup` writes any other login with you: a token in a cookie, a login page only, a login of the app's own.

Roles: `ROLES` in `roles.ts` (the template has `default`), the same list in `simpright.yml` (`roles`, where the scenarios' `guest` adds a logged-out visitor), and each role's user in `testUsers` or created for the run.

## Users created for the run

A `beforeRun` can create a user for the run instead of a configured one: for an app whose shared accounts are a problem, such as published credentials that strangers' failed logins lock, or data other runs change.

1. `project.beforeRun` creates the user (through the API, with a unique name) and checks that it can log in.
2. `setRunUser(role, user)` hands its credentials to the workers through `SIMPRIGHT_RUN_USERS` (JSON by role), which only `env.ts` reads (`getUser`, `isRunUser`, `allUsers`). They're masked in reports like the configured users' ([10](10-reporting-and-secrets.md)).
3. `project.afterRun`, which `globalSetup` returns as the teardown, deletes it; a failed delete should only warn. When `globalSetup` fails after `beforeRun`, it runs `afterRun` before rethrowing, because Playwright skips the teardown then.

SimpRight's [`runUser.ts`](https://github.com/Zaytsman/SimpRight/blob/main/src/api/auth/runUser.ts) does this for its `default` role, retrying a 5xx, a dropped connection or a timeout with a new customer for a few minutes, since a delayed run can start while the demo site re-seeds.

## How UI tests start logged in

`authMode` (a test option, default `env.uiAuthMode`) decides what the `storageState` fixture ([`src/fixtures/base.ts`](../../src/fixtures/base.ts)) returns:

| Mode | What happens |
|---|---|
| `api` (default) | `tokenService.getAccessToken(role)` logs in through the API (`project.login`), and `project.browserState` turns the token into the browser's storage state. No UI login, nothing on disk. |
| `storageState` | `globalSetup` logs every role in through the app's login page (`project.uiLogin`) and saves `.auth/<role>.json` (git-ignored; it holds a live token). Locally, a saved state is reused while its token has more than 2 minutes left; on CI it's always new. The state of a user created for the run is always new. |
| `none` | No login: the test starts logged out (`test.use({ authMode: 'none' })`, the `guest` role in scenarios). The template's examples all run this way. |

The mode is `env.uiAuthMode`: `UI_AUTH_MODE` when it's set, else `uiAuthMode` in the env file, else `api`. An app that logs in only through its login page, with no API token to put in a page, sets `"uiAuthMode": "storageState"` in its env files, so every run, local or on CI, logs in through the page with no variable to set; `UI_AUTH_MODE` still overrides it for one run.

`TOKEN_EXPIRY_MARGIN_MS` (2 minutes) is the one margin for both logins: `TokenService` refreshes a token that long before it expires, and a saved state is reused only with that much left.

## Runtime variables

| Variable | Read by | Meaning |
|---|---|---|
| `TEST_ENV`, `UI_AUTH_MODE`, `HEADLESS`, `CI` | `env.ts` | Above |
| `DISABLE_API_COVERAGE=true` | the optional coverage package (its recorder and reporter) | No coverage recording or report (UI runs and the QA agents' runs set it) |
| `SIMPRIGHT_RUN_USERS` | `env.ts` | The users created for the run, by role, set by `setRunUser` in `project.beforeRun` |
| `SIMPRIGHT_INSPECT` | `env.ts` (`findInspectRequest`) | The page inspector's request; creates the `inspect` project |
