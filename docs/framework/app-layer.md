# The Toolshop app layer

SimpRight tests [practicesoftwaretesting.com](https://practicesoftwaretesting.com), the Toolshop demo app, on two layers: its REST API (api.practicesoftwaretesting.com, Laravel) and its Angular UI. The framework's core, and the documents 01–11 next to this page, are [SimpRightTemplate](https://github.com/Zaytsman/SimpRightTemplate)'s, kept as the template ships them: `template` in [`simpright.yml`](../../simpright.yml) names the version, and `npm run doctor` checks it ([1](01-architecture.md#the-core-and-the-app)).

This page is what SimpRight builds on that core for the Toolshop: its seams, clients, checks, pages, fixtures and test data, and the quirks of the app that shaped them. Each section follows one of the core documents; read that one first for how the part works.

## 1. The app and SimpRight's folders ([1](01-architecture.md))

**The Toolshop is a shared, public demo.** Its data re-seeds every hour at :00 UTC (every id changes, every user is deleted), other visitors change records at any time (product writes need no token), every run of every machine uses the same database, and SimpRight's reports are published. Most of the rules below follow from that: tests find records by name, make their own data and clean it up, and keep secrets out of reports.

The app's source is cloned next to this repository, and `paths.appSource` in `simpright.yml` points to the version the site runs (`sprint5`: `API/` in Laravel, with its OpenAPI spec, and `UI/` in Angular). The QA agents read it, read-only.

What SimpRight adds to the core's folders ([1](01-architecture.md#the-folders)):

| Folder | SimpRight's |
|---|---|
| [`src/config/`](../../src/config/) | The seams: `project.ts` (the test ids, the API and UI logins, the re-seed wait and the run's customer, [2](#2-configuration-and-the-runs-customer-2)) and `roles.ts` (`default`, `admin`) |
| [`src/api/`](../../src/api/) | 14 clients, their services and DTOs; `auth/apiLogin.ts` and `auth/runUser.ts`; `fixtures/` with the API fixtures, `apiSteps.ts` and a step module per area ([4](#4-the-api-layer-4), [5](#5-api-specs-5)) |
| [`src/ui/`](../../src/ui/) | `AppPage` and the Toolshop's pages, components and `ShoppingFlow`; `visitor/` (the visitor's location and cart); `fixtures/` (the UI fixtures, the precondition fixtures, the cart, product and customer setup) ([6](#6-the-ui-layer-6), [7](#7-ui-specs-7)) |
| [`src/utils/`](../../src/utils/) | `apiChecks.ts` (the Toolshop's checks, with the core's re-exported), `amounts.ts` (`parseAmount`), `totp.ts` |
| [`src/data/`](../../src/data/) | `TestConstants.ts` and a factory per area ([8](#8-test-data-8)) |
| [`src/envs/TEST.json`](../../src/envs/TEST.json) | The Toolshop's URLs and timeouts, and the admin |
| `tests/`, `test-scenarios/`, `bugs/` | 85 API and 11 UI specs, their scenarios, and the Toolshop's bugs ([9](#9-scenarios-bugs-and-the-project-9)) |
| [`docs/api/contracts/`](../api/contracts/) | The 13 API areas' contracts, untested endpoints included; the coverage report measures against them |
| [`docs/ui/user-stories/`](../ui/user-stories/), [`docs/analysis/`](../analysis/) | 9 user stories and their analyses (the scenarios' `ref`s) |
| `.github/` | The workflows and Dependabot's config, written by `npm run apply` (the kit's CI part) |
| `.claude/` | The QA agents and the setup skills, written by `npm run apply` (the kit's agents part) |
| [`docs/wiki/`](../wiki/) | The wiki's source, published from `main` |

SimpRight has every part of the [SimpRight Kit](https://github.com/Zaytsman/SimpRightKit) on (scenarios, the page inspector, CI with five runs, the portal, the wiki, the QA agents), and the private API coverage package as an optional dependency ([4](04-api-layer.md#api-coverage-optional)).

**A run, SimpRight's way** ([1](01-architecture.md#what-happens-during-a-run)): `beforeRun` waits out the re-seed on CI and registers the run's customer; 2 workers on CI keep the site's per-IP limits safe; `afterRun` deletes the customer as admin; on CI the step-title check runs, then the report is published to the Automation Portal.

## 2. Configuration and the run's customer ([2](02-configuration.md))

- **`src/envs/TEST.json`:** the site's and the API's URLs, 10 s for actions and checks, 60 s for tests and navigation, and `testUsers` with the admin only. `.env` holds its secrets, `ADMIN_USER` and `ADMIN_PASSWORD`; on CI they come from the Actions secrets of the same names. `env.isCI` also turns on the re-seed wait.
- **The JWT:** the app keeps it in `localStorage['auth-token']` (no auth cookie), and it lives 5 minutes. Its `role` claim is `admin` or `user`; `/users/me` returns `role` only for the admin.

**The project file** ([`project.ts`](../../src/config/project.ts), [2](02-configuration.md#the-project-file)):

| Field | SimpRight's |
|---|---|
| `testIdAttribute` | `data-test` |
| `login` | `apiLogin` ([`src/api/auth/apiLogin.ts`](../../src/api/auth/apiLogin.ts)): `POST /users/login`, its `access_token` and `expires_in` (300 s) |
| `browserState` | The JWT in `localStorage['auth-token']` for the app's origin |
| `uiLogin` | `LoginPage`; a wrong password fails with the site's message |
| `beforeRun`, `afterRun` | On CI the re-seed wait, then the run's customer (below) |

### The run's customer (the `default` role)

The demo site publishes its default customer's credentials, and other people's failed logins kept locking that account (423). So each run makes its own customer, as a user created for the run ([2](02-configuration.md#users-created-for-the-run)):

1. `project.beforeRun` calls `createRunUser()` ([`src/api/auth/runUser.ts`](../../src/api/auth/runUser.ts)): it registers a customer with `UserFactory.registerCustomer()` (a unique email, a random strong password) and checks that it can log in.
2. A 5xx answer, a dropped connection or a timeout is retried with a new customer every 20 s for up to 4 minutes, because a delayed scheduled run can start during the hourly re-seed and the site sometimes answers too slowly. Any other error (a 4xx, a wrong admin password) fails at once. A 4xx and a 5xx are told apart by `ApiError.status`, a dropped connection and a timeout by the error's text.
3. `setRunUser('default', ...)` hands the credentials to the workers; they're masked in reports like the admin's. The customer's id stays in `runUser.ts` for the teardown, which runs in the same process.
4. `project.afterRun` deletes the customer as admin; a failed delete only logs a warning. A customer that fails the login check is deleted at once.

**The re-seed wait.** The re-seed at :00 UTC deletes every user, the run's customer too. On CI, `project.beforeRun` makes a run that would start between :45 and :02 wait until :03 (a full run takes about 10 minutes; the job's timeout allows for the wait). Locally there's no wait: don't start a run in that window.

## 3. Fixtures ([3](03-fixtures.md))

- **Roles:** `default` (the run's customer) and `admin` ([`roles.ts`](../../src/config/roles.ts)); a scenario's `guest` is a test with `authMode: 'none'`.
- **API fixtures** ([`src/api/fixtures/fixtures.ts`](../../src/api/fixtures/fixtures.ts)): every area has the variants its scenarios need (`xClient`, `xClientWithToken`, `xClientWithInvalidToken` with the malformed token `invalid-token`, `xClientForToken(token)`, `adminXService`, ...), plus `accessToken`, `authClient` and `authService`. Role tokens are read per request (`roleToken`), which the invoice PDF polls need: they run longer than a token lives. The variants are an explicit list rather than one factory fixture because their names follow the scenarios' token wording and show in each test's parameters; a factory would have saved about 300 lines but rewritten all 85 API specs (decided in the [review](13-code-review-2026-10.md)).
- **Cleanup order:** a cart item blocks deleting its product (409), so a test registers the cart after the product, and the cart is removed first.
- **UI fixtures** ([`src/ui/fixtures/fixtures.ts`](../../src/ui/fixtures/fixtures.ts)): `homePage`, `productPage`, `cartPage`, `rentalsPage` and `shoppingFlow`. Components are reached through their page (`homePage.productGrid`, `homePage.filters`).

**The precondition fixtures** ([`src/ui/fixtures/preconditions/`](../../src/ui/fixtures/preconditions/), [3](03-fixtures.md#precondition-fixtures-srcuifixturespreconditions)):

| Fixture | Starts the test with |
|---|---|
| `openHomePageTest` | The home page open and loaded |
| `openHomePageInLondonTest` | The visitor in London (`setVisitorLocation`), the home page open |
| `openProductPageTest` | The product named by the option `productName` (`test.use({ productName })`) open |
| `openProductPageInLondonTest` | The same, for a visitor in London (location offers show their discount) |
| `openProductPageWithNewCustomerTest` | `openProductPageTest`, logged in as a customer registered for this test |
| `openProductPageWithNewProductTest` | `openProductPageTest` for a product created for this test through the API (`createProductInStock`: a unique name, in stock, removed after the test), so other visitors can't change it |
| `openRentalsPageTest` | The rentals page open |
| `openHomePageWithProductInCartTest` | A cart with the in-stock product, made through the API and given to the browser, the home page open |
| `openHomePageWithRentalAndProductInCartTest` | A rental and a product in the cart (the 15% combined discount checked as setup) |

**The states** the fixtures apply are helpers: the visitor's location (`setVisitorLocation`), a cart (`setVisitorCart`, `putProductsInCart`) and a new customer (`newCustomerFixtures`, applied with `.extend`: it registers a customer through the API, logs the browser in as that customer, and after the test removes the customer's favourites, then the customer, since a user with favourites can't be deleted: 409).

**`@fixtures`** ([`src/fixtures/index.ts`](../../src/fixtures/index.ts)) exports, next to `test` and `expect`: the nine precondition fixtures; the UI setup helpers (`putProductsInCart`, `putProductInCart`, `assertNoEcoRating`, `createProductInStock`, `findProductByName`, `catalogueProductNames`, `registerCustomerForTest`, `removeCartAfterTest`, `AMSTERDAM`); and every API step module with `export *`.

## 4. The API layer ([4](04-api-layer.md))

- **14 clients** ([`src/api/clients/`](../../src/api/clients/)), one per API area: Auth, Brands, Carts, Categories, Favorites, Images, Invoices, Messages, Payment, Postcode, ProductSpecs, Products, Reports, Users. Their write methods take the area's DTO or any object, so validation scenarios can send invalid bodies; the PATCH method is `partialUpdate`, because `patch` is the verb helper.
- **12 services** ([`src/api/services/`](../../src/api/services/)): every area but Payment and Reports, whose specs check statuses only. `ProductsService` and `UsersService` add `deleteUnlessInUse` ([8](#8-test-data-8)).
- **14 DTO modules** ([`src/api/dto/`](../../src/api/dto/)), written from the contracts: one per area, and `common.ts` with Laravel's page (`Paginated<T>`), `FieldValidationError` and `ValidationErrors`. Shared shapes are reused: a cart item's or a favourite's product is the `Product` type.
- **The login** is `POST /users/login` ([2](#2-configuration-and-the-runs-customer-2)); `TokenService` logs each role in through `apiLogin`, and a 5xx on login means the site, not the credentials.
- **The contracts** ([`docs/api/contracts/`](../api/contracts/)): one per area, `<Area>_API.md`, each fact tagged `_(verified)_`, `_(source)_` or `_(spec)_` (`conventions.md`, "API contracts"); suspected bugs, such as a 500 for an unknown id, are written down as they are. The private coverage package reads them for its report.

## 5. API specs ([5](05-api-specs.md))

The agents copy [`tests/api/products/get-products-search.spec.ts`](../../tests/api/products/get-products-search.spec.ts), with [`apiChecks.ts`](../../src/utils/apiChecks.ts) and [`apiSteps.ts`](../../src/api/fixtures/apiSteps.ts) as the shared helpers (`agents.api.exemplars` in `simpright.yml`).

- **`AUTH` labels** ([`apiSteps.ts`](../../src/api/fixtures/apiSteps.ts)): the token's name in a request record, in the scenarios' wording: `AUTH.none`, `malformed`, `admin`, `defaultUser`, `throwaway`, `customer`, `second`, `newUser`, `customerA`, `customerB`, `restricted`; the login, logout and refresh specs name their token by its state: `newLogin`, `loggedOut`, `refreshed`, `replacedByRefresh`. `JSON_QUERY_HEADERS` and `sendQueryAndAttach` send the API's `QUERY` requests.
- **The Toolshop's checks** in `apiChecks.ts`, next to the core's HTTP checks it re-exports: `expectSuccess`, `expectErrorText` (the body's `success`, `error`), `expectErrorKeys`, `expectErrorKeysPresent`, `expectNoOtherKeys` (Laravel's 422 `errors` keys), `expectFieldMessages`, `expectFieldMessageIncludes` (422 bodies without the `errors` wrapper), `expectAcceptQuery`, `expectItemNamesContain`.
- **Templates:** the core's `checkStatusAndMessage` carries over 80 access, 404 and 415 tests; `apiSteps.ts` adds `checkRejectedBody` (with `fieldMessagesStep`) and `checkValidationRedirect` (the Location compared with the configured `apiBaseUrl`); the areas add their own (`checkInvalidProductChange`, `checkRejectedRegistration`, `checkUnknownRef`, ...).

**The area modules** (`src/api/fixtures/<area>Steps.ts`, [5](05-api-specs.md)):

| Module | Holds, for example |
|---|---|
| `apiSteps.ts` | `AUTH`, the QUERY sends, page summaries, the validation templates; the core's `sendSteps.ts` re-exported |
| `productSteps.ts` | `createProduct` (with cleanup), `takeProductRefs`, `takeFirstProductId`, `checkInvalidProductChange`, `sendCreateProduct` |
| `userSteps.ts` | `registerThrowawayCustomer`, `loginThrowawayCustomer`, `readCurrentUser`, user page summaries |
| `cartSteps.ts` | `createCart`, `createProductAndCart`, `getCartOk`, `expectSingleItem` |
| `invoiceSteps.ts` | Invoice setups for customers and guests, `createProductToOrder` (a product of the test's own to order, so orders don't drain a seeded product's stock), `pollPdfStatus`, invoice page summaries |
| `brandSteps.ts`, `categorySteps.ts` | Create with cleanup, read back, slug lookups |
| `favoriteSteps.ts`, `messageSteps.ts`, `productSpecSteps.ts`, `reportSteps.ts` | The same for their areas |

**The Toolshop's quirks** that specs work around ([5](05-api-specs.md#things-that-bite-on-a-live-app)):

- **Server-side caches:** `GET /products` 5 minutes, reports 5 minutes, product-spec names 300 s. A test never reads a record before changing it, and reads back only records it created.
- **The hourly re-seed** changes every id, so ids are looked up at run time; `UNKNOWN_ID` in [`TestConstants.ts`](../../src/data/TestConstants.ts), a well-formed ULID no record has, is the one constant id, for 404 checks.
- **Shared data:** product writes need no token, so other visitors change seeded products, and a list filtered by brand or category can hold other tests' records (`ProductFactory.isTestProduct` recognises them).
- **Rate limits:** anonymous calls share a per-IP limit of 60 a minute, and reports are throttled per user.

## 6. The UI layer ([6](06-ui-layer.md))

```
src/ui/
  pages/
    AppPage.ts            the app's base page: navBar, toast, getCartId(), goto() with the Cloudflare check
    HomePage.ts           search, sort; holds productGrid, filters, pagination, priceRange
    ProductPage.ts        the product detail: prices, quantity, add to cart, favourites, related
    CartPage.ts           the checkout wizard: cart lines, totals, proceed; holds signInStep
    RentalsPage.ts        the rentals overview; holds rentalGrid
    LoginPage.ts          project.uiLogin, for the storageState mode
    components/           NavBar, ProductGrid, ProductFilters, Pagination, PriceRangeSlider, RentalGrid,
                          CheckoutCartLine, CheckoutSignInStep
  flows/ShoppingFlow.ts   openProduct(name): home, search, the product's card
  visitor/                setVisitorLocation, setVisitorCart
```

**`AppPage`** ([`src/ui/pages/AppPage.ts`](../../src/ui/pages/AppPage.ts)) extends the core's `BasePage` and gives every page:

- `navBar`, the [`NavBar`](../../src/ui/pages/components/NavBar.ts) component: `userMenu` (shown only when logged in: the check that a login worked), `cartQuantity`, `openCart()`, `openRentals()`, `openCategoriesMenu()`;
- `toast`, the app's ngx-toastr message (role `alert`);
- `getCartId()`, the visitor's cart id from sessionStorage;
- `goto(path)`, which throws **"Blocked by the site's Cloudflare bot check (environment): <path>"** when Cloudflare answers with its bot check instead of the app (the `cf-mitigated: challenge` header or the "Just a moment..." title), so the failure names the environment instead of a missing element.

Prices are read with `parseAmount` ([`src/utils/amounts.ts`](../../src/utils/amounts.ts)): it throws on text without digits, so a price that hasn't rendered never reads as 0.

| Component | Responsibility |
|---|---|
| `NavBar` | The top navigation on every page; the cart link shows only when the cart has items |
| `ProductGrid` | The home and search grid: cards, names, prices, `openProduct(name)`, `waitForQueryResults` |
| `ProductFilters` | The category and brand checkboxes in the sidebar |
| `Pagination`, `PriceRangeSlider` | The page numbers; the ngx-slider price range |
| `RentalGrid` | The rentals page's cards |
| `CheckoutCartLine` | One line of the checkout's cart step: prices, quantity change, delete |
| `CheckoutSignInStep` | Step 2 of the wizard: the login form, TOTP, proceed |

**The app's signals** ([6](06-ui-layer.md#waiting-for-the-app)): the home grid's container `data-test` is the result state (`search_completed` after a search, `sorting_started` → `sorting_completed`, `filter_completed`); `ProductPage.addToCart()` waits for the "Product added to shopping cart" toast; where the app renders no marker, `waitForApiResponse` waits for its request (the cart's `GET /carts/{id}` is `CART_REQUEST_PATH`).

**Locators** come from `data-test`; ids that end in a record id change with the re-seed. The page inspector can't put anything in a cart, so it can't reach the checkout's steps after the cart: their locators come from the app's source (`UI/src/app/checkout/` under `paths.appSource`), checked against the live page.

### The visitor's state ([`src/ui/visitor/`](../../src/ui/visitor/))

The app keeps some of the visitor's state in browser storage. Tests set it with init scripts, before any page loads, and only in their own browser context:

| Helper | Sets | Effect |
|---|---|---|
| `setVisitorLocation(page, LONDON)` | `localStorage.GEO_LOCATION` | Location offers show their city's discount (London: 25%) |
| `setVisitorCart(page, cartId, quantity)` | `sessionStorage.cart_id` and `cart_quantity`, once per tab | The browser owns a cart made through the API, and the nav bar shows its cart link |

### The checkout and Cloudflare

Cloudflare in front of the site answers most direct loads of `/checkout` from GitHub-hosted runners with an interactive bot check (never seen locally). So **[`CartPage.open()`](../../src/ui/pages/CartPage.ts) never loads `/checkout`**:

1. When no page of the app is open, it opens the home page and waits until it has loaded: a click on the cart link right after a fresh load can be lost.
2. It clicks the nav bar's cart link (a move inside the app loads no page).
3. It waits for the app's `GET /carts/{id}`, and fails with "The cart didn't load: ..." when there's no answer or the status isn't 2xx.
4. It waits for the cart step to render.

Only `openWithoutCart()` (a visitor without a cart, so there's no link) still loads `/checkout` directly.

## 7. UI specs ([7](07-ui-specs.md))

The agents copy [`tests/ui/products/product-search.spec.ts`](../../tests/ui/products/product-search.spec.ts), with [`HomePage.ts`](../../src/ui/pages/HomePage.ts) as the page object (`agents.ui.exemplars` in `simpright.yml`).

**The UI setup helpers** ([`src/ui/fixtures/`](../../src/ui/fixtures/)) prepare data through the API and register its cleanup:

```ts
// Precondition: The customer's location is Amsterdam, and a product with a location offer is added to the cart.
const { product } = await putProductInCart(page, productsService, cartsService, cleanup, TestConstants.products.locationOfferProduct, 1, {
  location: AMSTERDAM,
});
```

| Helper | Prepares |
|---|---|
| `putProductsInCart(page, productsService, cartsService, cleanup, items, { location? })` | A cart made through the API with the named seeded products (in order, with quantities or rental hours), given to the browser with `setVisitorCart`; removed after the test |
| `putProductInCart(...)` | The same for one product (the seeded in-stock product by default) |
| `findProductByName(productsService, name)` | The seeded product with exactly that name |
| `createProductInStock(...)` | A product of the test's own, in stock, removed after the test |
| `catalogueProductNames(...)` | The names the API lists for a category and brand in the page's default price range, for the filter checks to compare the grid with |
| `registerCustomerForTest(services, cleanup)` | A customer registered for this test only, logged in through the API; returns its body, id and token |
| `removeCartAfterTest(page, cartsService, cleanup)` | Registers the removal of a cart the app made itself after a UI "Add to cart" |
| `assertNoEcoRating(products)` | Fails setup when a product has an eco rating that would add a discount |

**Roles:** a scenario without `role` runs as the run's customer, logged in from the start; `admin` is `test.use({ role: 'admin' })`; `guest` is `test.use({ authMode: 'none' })`; a test that needs a customer of its own uses `openProductPageWithNewCustomerTest` or `registerCustomerForTest`.

**What bites here:**

- **Other visitors** change seeded products (stock, price, category): a test that depends on exact values uses a product of its own (`createProductInStock`, or `openProductPageWithNewProductTest` for a test that starts on its page) or checks what the API says first.
- **The checkout** is opened with `cartPage.open()`, never by loading `/checkout` ([6](#the-checkout-and-cloudflare)).
- **Locations and discounts:** a cart with a city's coordinates gives every product the city's discount ([BUG-024](../../bugs/BUG-024.yml)), and eco ratings A and B add a discount of their own, so the cart setups guard against both.

## 8. Test data ([8](08-test-data.md))

- **`TestConstants`** ([`src/data/TestConstants.ts`](../../src/data/TestConstants.ts)) groups the seeded values by area, each with a comment saying what makes it useful (`products.inStockProduct` = "Combination Pliers", in stock, which several UI tests open).
- **The factories** ([`src/data/factories/`](../../src/data/factories/)):

| Factory | Builds |
|---|---|
| `ProductFactory` | Create and update payloads from the seeded refs the test passes in (`createProduct(refs, overrides)`, `createProductInStock`, `updateRefs`), invalid payloads (`nameTooLong`, `descriptionTooLong`), and `isTestProduct(name)` to recognise test-made products in lists |
| `BrandFactory`, `CategoryFactory` | Name and slug payloads, through the shared `nameAndSlugPayloads(area)` |
| `UserFactory` | `registerCustomer()` (a unique email, a random strong password), profile updates, emails and passwords of given lengths and character classes, TOTP secrets |
| `FavoriteFactory`, `InvoiceFactory`, `MessageFactory`, `PaymentFactory`, `ProductSpecFactory` | Their areas' payloads |

**The users** ([8](08-test-data.md#users)):

| User | What it is | Use for |
|---|---|---|
| `admin` | The configured admin (`.env`, the CI secrets) | Admin endpoints, setup and cleanup (`adminXService`) |
| `default` | The run's customer ([2](#the-runs-customer-the-default-role)) | Read-only customer checks |
| A throwaway customer | Registered by the test itself: `registerThrowawayCustomer` (API), `registerCustomerForTest` or `openProductPageWithNewCustomerTest` (UI) | Anything that changes a user's own data: profile, password, favourites, invoices, TOTP, a lockout |
| `guest` | No login | Logged-out scenarios |

**Never send a wrong password for a shared account:** the app locks an account after failed logins (423), so a lockout test registers its own customer.

**Records the API can't delete** ([8](08-test-data.md#cleanup)): invoices (there's no `DELETE /invoices`), messages, customers that hold an invoice, and products on an invoice line (their cleanup, `deleteUnlessInUse`, counts the 409 as done). Tests that make them stay out of the smoke set, and the re-seed removes them within the hour. A cart item blocks deleting its product, and favourites block deleting their user (409), so cleanup removes carts and favourites first; `createBrand` and the other area helpers register their own removal.

**Shared-data safety** ([8](08-test-data.md#shared-data-safety)): the caches survive writes and the re-seed (above), and runs avoid :55–:03 UTC, when the re-seed deletes users and changes ids; CI waits by itself ([2](#the-runs-customer-the-default-role)).

## 9. Scenarios, bugs and the project ([9](09-scenarios-and-bugs.md))

- **The inputs:** the 13 contracts in [`docs/api/contracts/`](../api/contracts/) for the API scenarios, and the 9 user stories in [`docs/ui/user-stories/`](../ui/user-stories/) with their analyses in [`docs/analysis/`](../analysis/) for both layers; a scenario's `ref` names its source (UI-001: `docs/ui/user-stories/Product_Overview.md#AC4`).
- **The numbers** (`npm run validate:scenarios`, 2026-12-06): `Scenarios OK: 770 scenario(s), 732 automated.` (every API scenario, and 61 of the 99 UI ones), `Bugs OK: 49 bug(s), 48 open, 1 without a scenario.`
- **`doctor`** ([9](09-scenarios-and-bugs.md#the-project-check-npm-run-doctor)): with every part on, it also checks SimpRight's five runs against their workflows, the kit's action steps pinned to the release commit, the files `npm run apply` wrote, and the QA agents' skills and agents in `.claude/`.
- **The smoke set** ([9](09-scenarios-and-bugs.md#the-smoke-set)): 25 scenarios (16 API, 9 UI), run with `npm run test:smoke` locally and `smoke-tests.yml` on CI by hand (about 2–3 minutes). Left out: invoices and messages (the API can't delete them), reports (cached and throttled) and the UI login (no scenario).
- **The pages** built from the files, Test Cases, Submit Scenario and Bugs, are published from `main` on the portal (the wiki's [Test Cases Pages](../wiki/Test-Cases-Pages.md), [Submit Scenario](../wiki/Submit-Scenario.md) and [Bugs Page](../wiki/Bugs-Page.md)). A submitted scenario arrives as a pull request to `develop`.

## 10. Reporting ([10](10-reporting-and-secrets.md))

SimpRight's reports are public: every CI run publishes its HTML report to the Automation Portal on GitHub Pages, and anyone can read the CI logs of a public repository. So everything in the core's masking applies here in full, and:

- **The run's customer** is masked like the admin, wherever its email or password appears, and is never printed in CI logs; its credentials exist only after `globalSetup`, which is why `redact` reads the secret values on each call.
- **Lists of other visitors** (an admin's users, invoices or messages) are attached as page summaries (`describePage`, `pageSummary` in `apiSteps.ts`): pagination fields and a reduced view of each item, never other people's names, emails or addresses.
- **A failure message** shows the request record in the scenarios' words, e.g. for an invoice's PDF:

  ```
  [Request] {"method":"GET","path":"/invoices/INV-2026000035/download-pdf-status","auth":"the new user's access_token"}
  [Expected] status is "COMPLETED"
  [Actual] { "status": "INITIATED" }
  ```

- **A failed setup** reads differently from a failed check: `Setup: ...` in UI setup code, and a service's `ApiError` (`Failed to create product "...": 500 ...`).

The portal itself is described on the wiki's [Automation Portal](../wiki/Automation-Portal.md) page.
