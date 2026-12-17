# 3. Fixtures

Fixtures are how a spec gets everything it uses: pages, flows, API clients and services, the test user, the cleanup list, and its starting state. Specs never construct these objects, so the wiring (which token, which role, which config) lives in one place.

## The tree

```
@playwright/test  test
        │ .extend
        ▼
src/fixtures/base.ts            role, authMode (options), config*, tokenService*, apiCoverage* (auto), storageState, page, user, cleanup
        │                                                  * worker-scoped
        ├── .extend ─► src/api/fixtures/fixtures.ts   clients and services per area and token
        └── .extend ─► src/ui/fixtures/fixtures.ts    pages, flows
                         │
src/fixtures/fixtures.ts │  mergeTests(apiTest, uiTest)  ──►  the one `test`
        │
        ├── .extend ─► src/ui/fixtures/preconditions/open<Page><State>Test.ts   (precondition fixtures)
        ▼
src/fixtures/index.ts   = `@fixtures`: test, expect, the precondition fixtures, UI setup helpers, API step helpers
```

Fixtures are **lazy**: a test that never names a token fixture never logs in through the API, and an API test never starts a browser. Specs import only from `@fixtures`.

## Shared fixtures ([`src/fixtures/base.ts`](../../src/fixtures/base.ts))

| Fixture | Scope | Responsibility |
|---|---|---|
| `role` | option | The test user, one of the roles in `src/config/roles.ts` (default `DEFAULT_ROLE`). Set with `test.use({ role: 'admin' })`. |
| `authMode` | option | `api`, `storageState` or `none`: how the test starts logged in ([2](02-configuration.md#how-ui-tests-start-logged-in)) |
| `config` | worker | The frozen `env` ([2](02-configuration.md)) |
| `tokenService` | worker | Logs each role in once per worker through the project's `login` and refreshes the token 2 minutes before it expires. Worker-scoped, with its own request context, because the built-in `request` is test-scoped. |
| `apiCoverage` | worker, auto | Records every API call through `BaseClient.onApiCall` when the optional coverage package is installed; does nothing otherwise |
| `storageState` | test | Overrides Playwright's: the browser starts logged in as the test's role (`project.browserState` with its token, or the saved state), or logged out with `none` |
| `page` | test | Overrides Playwright's: after the test, before the context closes, blanks the fields `fillSecret` filled, so a failed test's page snapshot (published in its error context) doesn't show them ([10](10-reporting-and-secrets.md)) |
| `user` | test | The test user's credentials, `getUser(role)` |
| `cleanup` | test | Undo steps for records the test creates (below) |

### `cleanup`

```ts
const brand = await adminBrandsService.create(body);
cleanup.add(() => adminBrandsService.delete(brand.id));
```

After the test, pass or fail, the steps run **newest first**, so records that depend on others go first (e.g. a cart item that blocks deleting its product: the cart is registered after the product and removed before it). A failing undo step only logs a warning, so cleanup never hides the test's own result. It's test-scoped on purpose: clients and services are built on the test-scoped `request`, so `afterAll` couldn't use them.

## API fixtures (`src/api/fixtures/fixtures.ts`)

Every API area gets the variants its scenarios need, named after the scenarios' wording:

| Variant | Token | Typical use |
|---|---|---|
| `xClient`, `xService` | none | Public endpoints, the "without a token" 401 checks |
| `xClientWithToken`, `xServiceWithToken` | the test's `role` | "with the default user's token"; `test.use({ role: 'admin' })` for admin checks |
| `xClientWithInvalidToken` | a fixed malformed token | The "invalid token" 401 checks |
| `xClientForToken(token)`, `xServiceForToken(token)` | a token the test got itself | A throwaway user's own calls |
| `adminXService` | always admin | Setup creates and cleanup deletes |

Not every area has every variant: only those its scenarios use. The template's examples call public endpoints, so they have `productsClient` and `productsService` only.

**A role's token is read per request.** A role or admin client gets its token as a function, `() => tokenService.getAccessToken(role)`, which `BaseClient` calls when it sends each request (SimpRight names it `roleToken`). `TokenService` caches the token and refreshes it before it expires, so a test that runs longer than a token lives never sends an expired one. A token the test obtained itself is passed as a plain string.

**Why an explicit list and not one factory fixture:** the names match the scenarios' token wording and show in each test's parameter list (`async ({ productsClientWithInvalidToken }) => ...`), which agents and reviewers read directly. A factory (`api.client('products', { token: 'invalid' })`) would be shorter to declare and harder to read.

## UI fixtures (`src/ui/fixtures/fixtures.ts`)

Page objects and flows, built with `page` and `config`: in the template, `homePage`. Components aren't fixtures: a page holds them as fields (`homePage.productGrid`), so they're reached through the page. A component or dialog used outside any page is registered here too.

## Precondition fixtures (`src/ui/fixtures/preconditions/`)

A scenario's `preconditions` ("The home page is open.") are set up **before** the first step and never inside a `test.step`. When several tests share one, a precondition fixture does it, and the spec imports it **as `test`**, so the validator still finds literal `test('<ID>: <name>'` calls:

```ts
import { openHomePageTest as test, expect } from '@fixtures';
```

Each one is named `open<Page><State>Test` after the page the test starts on and the state, if any. The template has [`openHomePageTest`](https://github.com/Zaytsman/SimpRightTemplate/blob/main/src/ui/fixtures/preconditions/openHomePageTest.ts) (the home page open and loaded); SimpRight has [nine](https://github.com/Zaytsman/SimpRight/tree/main/src/ui/fixtures/preconditions), such as `openProductPageTest` (the product named by the option `productName`, `test.use({ productName })`) and `openHomePageWithProductInCartTest` (a cart made through the API and given to the browser).

A **state** is a helper the fixtures call, not a fixture of its own: e.g. a visitor's location, a cart, or a user registered for the test, applied with `.extend(...)` (SimpRight's `newCustomerFixtures` turns `openProductPageTest` into `openProductPageWithNewCustomerTest`).

A precondition only one test has stays **setup code** at the top of that test, with a `// Precondition: <text>` comment.

## What `@fixtures` exports

`src/fixtures/index.ts`:

- `test`, `expect`, `TestFixtures`;
- the precondition fixtures;
- the UI setup helpers in `src/ui/fixtures/`, as the app adds them;
- every API step-helper module with `export *` (`apiSteps.ts` and one `<area>Steps.ts` per area). A new helper needs no change to the index; a name that only its own module uses stays unexported, and two modules exporting the same name is a compile error.

## How to add

| To add | Do |
|---|---|
| A client or service | Register it in `src/api/fixtures/fixtures.ts` in the variants the scenarios need, built like the others; role tokens as a function |
| A page, flow or dialog | Register it in `src/ui/fixtures/fixtures.ts` in its section |
| A precondition shared by two or more tests | A new `open<Page><State>Test.ts` in `preconditions/`, extending the merged `test` (or another precondition fixture), with no `test.step` inside, exported from `index.ts` |
| An API step helper | A function in the area's `src/api/fixtures/<area>Steps.ts`, or `apiSteps.ts` when several areas share it; nothing to change in `index.ts` |
