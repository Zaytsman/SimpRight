# 7. UI specs

A UI spec turns a scenario file into browser tests. Its tests start from a prepared state (a precondition fixture, or setup code that prepares data through the API), then make the scenario's steps through page objects and check what a user sees with web-first assertions.

The exemplar the QA agents copy is the template's [`tests/ui/products/product-search.spec.ts`](https://github.com/Zaytsman/SimpRightTemplate/blob/main/tests/ui/products/product-search.spec.ts) (`agents.ui.exemplars.spec` in `simpright.yml`).

## Anatomy of a test

```ts
// Every scenario here has the precondition "The home page is open.": the fixture opens it before the steps.
import { openHomePageTest as test, expect } from '@fixtures';
import { TestConstants } from '@data/TestConstants';
import type { HomePage } from '@ui/pages/HomePage';

/** The checks of a "Verify every product name contains "<term>" (case-insensitive)." step: the grid's page 1. */
async function expectEveryNameContains(homePage: HomePage, term: string): Promise<void> {
  for (const name of await homePage.productGrid.getProductNames()) {
    expect(name.toLowerCase(), `Product "${name}" should contain "${term}"`).toContain(term);
  }
}

// Scenarios: test-scenarios/ui/products/product-search.yml
test.describe('@products - Product search', () => {
  // The scenarios' role is guest: a visitor who isn't logged in.
  test.use({ authMode: 'none' });

  test('UI-001: Search by name shows only matching products', { tag: '@smoke' }, async ({ homePage }) => {
    const term = TestConstants.products.searchTerm;

    await test.step('Search for "pliers".', async () => {
      await homePage.search(term);                       // waits for the search_completed marker itself
    });

    await test.step('Verify the caption reads "Searched for: pliers".', async () => {
      await expect(homePage.searchCaption, 'The caption names the search term').toHaveText(`Searched for: ${term}`);
    });

    await test.step('Verify at least one product is shown.', async () => {
      await expect(homePage.productGrid.cards.first(), 'At least one product card is shown').toBeVisible();
    });

    await test.step('Verify every product name contains "pliers" (case-insensitive).', async () => {
      await expectEveryNameContains(homePage, term);
    });
  });
});
```

## Where a test starts

A scenario's `preconditions` are **statements** about the starting state ("The home page is open.", "A product that is in stock is in the cart."). They're set up before the first step, **never in a `test.step`**:

| Situation | How |
|---|---|
| Several tests share the precondition | A precondition fixture, imported **as `test`**: `import { openHomePageTest as test } from '@fixtures'` ([3](03-fixtures.md#precondition-fixtures-srcuifixturespreconditions)) |
| Tests in one file have different preconditions | Wrap those that share a fixture in an anonymous `test.describe(() => { const test = openProductPageTest; ... })` |
| Only one test has it | Setup code at the top of the test with a `// Precondition: <text>` comment |

Setup code uses **UI setup helpers** in `src/ui/fixtures/`, which prepare data through the API and register its cleanup. E.g. [SimpRight's](https://github.com/Zaytsman/SimpRight/tree/main/src/ui/fixtures):

```ts
// Precondition: The customer's location is Amsterdam, and a product with a location offer is added to the cart.
const { product } = await putProductInCart(page, productsService, cartsService, cleanup, TestConstants.products.locationOfferProduct, 1, {
  location: AMSTERDAM,
});

await test.step('Open the checkout page.', async () => {
  await cartPage.open();
});
```

Its helpers put products in a cart made through the API and give the cart to the browser, find a seeded product by name, create a product of the test's own, and register a customer for one test. **Setup errors start with `Setup:`** (`Setup: no product named exactly "..."`), so the report tells a broken setup from a failed check. Data a test needs is never created by clicking through the UI, unless creating it is what the scenario tests.

## Steps and checks

- **Action steps** call one page object, component or flow action per user action in the step. Page objects wait for the app's signal themselves; specs never sleep or wait for `networkidle`. An action step may read a value a later check needs (`unitPrice = await productPage.getUnitPrice()`).
- **Verify steps** only read the page. Every assertion has a **plain-text message** saying what is checked (`'The caption names the search term'`); UI specs don't use `assertMessage`.
- **Web-first assertions** on locators (`toHaveText`, `toBeVisible`, `toHaveCount`, `toBeChecked`) retry until the page settles. A value read once (`getProductNames()`) is only for checks a locator assertion can't express (an order, a sum, "every name contains"), and only after the action has waited for its signal.
- **"Shown" means visible:** `toHaveText` and `toHaveCount` pass on hidden elements, so a step about what the user sees needs `toBeVisible` too.
- **Every-item and order checks** first check that the list isn't empty. An order check compares the list with a sorted copy, using the comparison the step implies (names case-insensitively, prices as numbers), and puts the list in the message.
- **Approved readings:** when the user approved how to read a step ("the first page of all products" = the same names in the same order), a comment above the check records it.
- **Repeated checks** that several tests of a spec make go in a function in that spec (`expectEveryNameContains`, `expectGridUnchanged`), not copied.
- **No selectors** in specs: a check goes through a page object's getter.

## Roles and logins

| Scenario `role` | Spec |
|---|---|
| absent (the default role) | nothing to set: the browser starts logged in as the default role's user (once `project.login` is set up, [2](02-configuration.md#the-project-file)) |
| another role, such as `admin` | `test.use({ role: 'admin' })` |
| `guest` (logged out) | `test.use({ authMode: 'none' })`: the template's examples |
| a user of the test's own | a setup helper that registers one (e.g. SimpRight's `registerCustomerForTest`), or a precondition fixture extended with such a state |

## Known issues and tags

The same as API specs ([5](05-api-specs.md#known-issues-roles-and-tags)): the known-issue line (`agents.ui.knownIssue`) right before the first `test.step`, after setup; `{ tag: '@smoke' }` for smoke scenarios.

## Things that bite

- **Data resets** change record ids: find records by their visible name, never by id.
- **Other visitors** can change seeded records (stock, price, category). Tests that depend on exact values use a record of their own, made through the API, or check what the API says first.
- **Re-renders:** a list that re-renders after an action can be read half-updated; the action must wait for its signal first.
- **Bot checks:** a site behind a bot check may challenge direct loads of some pages from CI runners (never locally). A move inside the app loads no page, so a test can reach such a page by clicking through (SimpRight's checkout).
