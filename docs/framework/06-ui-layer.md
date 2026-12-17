# 6. UI layer

The UI layer is the page object model of the app: **pages** (one per route), **components** (reusable parts of pages, scoped to a container), **dialogs** (modals), and **flows** (journeys over several pages). Page objects know the app: which element is which, and what signal says an action is done. They hold no assertions.

```
src/ui/
  pages/
    BasePage.ts            the core: page, config, goto()
    AppPage.ts             the app's base page: what every page of the app has
    HomePage.ts            (example) search; holds productGrid
    waitForApiResponse.ts  wait for the app's own request
    fillSecret.ts          type a secret without printing it; clearSecretFields for the page fixture
    components/            BaseComponent + (example) ProductGrid
    dialogs/BaseDialog.ts  the base for modals
  flows/                   journeys over several pages, added with the first one
  fixtures/                the UI fixtures, precondition fixtures and setup helpers (3)
  auth/authState.ts        isStorageStateValid: whether a saved login still has 2 minutes left
```

## Pages

Every page extends the app's base page, `AppPage`, which extends the core [`BasePage`](../../src/ui/pages/BasePage.ts) (the page, the config and `goto()`). The template's [`HomePage`](https://github.com/Zaytsman/SimpRightTemplate/blob/main/src/ui/pages/HomePage.ts):

```ts
export class HomePage extends AppPage {
  private readonly searchInput: Locator;               // locators: private readonly, named with the element kind
  private readonly searchCaptionText: Locator;
  readonly productGrid: ProductGrid;                   // components: public readonly fields

  get searchCaption(): Locator { return this.searchCaptionText; }   // a getter, only when a test asserts on it

  async open(): Promise<void> { await this.goto('/'); await this.waitForLoaded(); }

  async search(term: string): Promise<void> {          // actions: verbs, and they wait for the app's signal
    await this.searchInput.fill(term);
    await this.searchButton.click();
    await expect(this.searchCompletedMarker).toBeAttached();
  }
}
```

| Rule | Why |
|---|---|
| Locators are `private readonly` fields assigned in the constructor, named with the element kind (`searchCaptionText`, `cartQuantityBadge`) | Tests can't reach into the page; the name says what the element is |
| A test reaches a locator only through a **noun getter** (`get searchCaption()`), added when a test asserts on it | The page's public surface is exactly what tests use |
| Dynamic locators are methods with parameters (`productGrid.card(name)`) | |
| Actions are verbs (`search`, `addToCart`); values come from `async get...()` methods (`getProductNames()`, `getTotal()`) | |
| A number the page shows is read by a parser that throws on text without digits (e.g. SimpRight's `parseAmount`) | A value that hasn't rendered never reads as 0 |
| `open()` calls the protected `goto(path)` and waits for the page's data (`waitForLoaded()`), not only its frame | An action started while the page is still loading can be overwritten by the late first load |
| No assertions; `expect(...)` inside an action only as a wait for the app's signal | Checks belong in specs |
| A secret (a password, a test user's email, a one-time code) is typed with `fillSecret(locator, value)` ([`fillSecret.ts`](../../src/ui/pages/fillSecret.ts)), never `fill`, `pressSequentially` or `keyboard.type` | Playwright titles those steps with the value (`Fill "<value>"`), and reports may be published. `fillSecret` sets the value in the page (a step titled "Evaluate") and fires `input` and `change`; the `page` fixture blanks the field after the test, before a failed test's page snapshot ([10](10-reporting-and-secrets.md)) |
| Locator priority: `getByTestId` (the project's test-id attribute) → `getByRole` / `getByLabel` / `getByText` → CSS with a comment saying why; never XPath | Test ids are the app's contract with its tests; ids that hold a record id change when the data does |

**`AppPage`** holds what every page of the app has, so every page object gets it: in the template it's empty. E.g. [SimpRight's](https://github.com/Zaytsman/SimpRight/blob/main/src/ui/pages/AppPage.ts) gives every page the nav bar, the app's toast message, the visitor's cart id, and a `goto` that fails with "Blocked by the site's Cloudflare bot check" when a bot check answers instead of the app, so the failure names the environment instead of a missing element.

## Components

A component extends [`BaseComponent(page, root)`](../../src/ui/pages/components/BaseComponent.ts) and looks up every locator **inside `root`**, its container. The same test id elsewhere on the page (a product name on a detail page, a second `<nav>`) is then never matched. Each component's constructor gives its container as the default `root`; a page can pass another one. `page` is only for what lies outside the container: the app's result markers and network waits. Inside `filter({ has })`, the inner locator starts from `page`, because Playwright resolves it inside each match.

The template's [`ProductGrid`](https://github.com/Zaytsman/SimpRightTemplate/blob/main/src/ui/pages/components/ProductGrid.ts) is the home page's grid of product cards (`cards`, `getProductNames()`), rooted at the results column. Components aren't fixtures: tests reach them through their page (`homePage.productGrid`).

Dialogs extend [`BaseDialog(page, root?)`](../../src/ui/pages/dialogs/BaseDialog.ts), a component whose `root` defaults to `getByRole('dialog')`; its Cancel, OK and Delete buttons are scoped to it.

## Flows

A flow (`src/ui/flows/`) is built from page objects. Each method is one user-level task a scenario step could name: e.g. SimpRight's `ShoppingFlow.openProduct(name)` opens the home page, searches and opens the product's card. A spec uses a flow in a step only when the flow does exactly what the step says; a flow that spans several steps is for setup.

## Waiting for the app

Every action returns only when the page shows its result. In order of preference:

1. **The app's own marker or message:** e.g. the Toolshop's grid sets its container's test id to the result state, so `HomePage.search()` waits for `search_completed`; an "Add to cart" action waits for the app's toast.
2. **The app's own request, when it renders no marker:** [`waitForApiResponse(page, method, path, matches?)`](../../src/ui/pages/waitForApiResponse.ts), started before the action and awaited after it.

   ```ts
   const cartLoaded = waitForApiResponse(this.page, 'GET', /\/carts\/[^/]+$/);
   await this.navBar.openCart();
   const response = await cartLoaded;
   ```

   `path` is a suffix of the URL's path or a RegExp; `matches` narrows it further (e.g. the criteria in a request's body).
3. **A visible change:** the next page's heading, a URL, an element that appears or disappears.

Never `waitForTimeout`, and never `networkidle` (an app may poll).

## How to add

| To add | Do |
|---|---|
| A page | A class in `pages/` extending `AppPage`, with an `open()` and a `waitForLoaded()`; register it as a fixture in `src/ui/fixtures/fixtures.ts` |
| A component | A class in `pages/components/` extending `BaseComponent`, with its container as the default `root`; a page holds it as a `readonly` field |
| A dialog | A class in `pages/dialogs/` extending `BaseDialog`, held by the page that opens it |
| A wait | The app's marker if it has one; otherwise `waitForApiResponse` around the action |
| Locators | From the page inspector ([11](11-page-inspector.md)), or the app's source (`paths.appSource` in `simpright.yml`) where the inspector can't reach, such as a page that needs data in place first |
