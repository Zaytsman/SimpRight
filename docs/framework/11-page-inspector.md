# 11. The page inspector

The page inspector shows what a test writer needs from a live page: every element with the app's test-id attribute and the page's accessibility tree, as a role sees it. Page objects and UI scenarios take their locators and labels from it instead of guessing them. It's part of the core ([`scripts/inspect-ui.mts`](../../scripts/inspect-ui.mts) and [`scripts/inspect-ui/inspect-page.spec.ts`](../../scripts/inspect-ui/inspect-page.spec.ts)), and `simpright.yml` names it as `commands.inspectUi` with `parts.inspector`.

```bash
npm run inspect:ui -- <path> [--role <role> | --logged-out] [--then <step> ...]

npm run inspect:ui -- /                                   # the home page as the default role
npm run inspect:ui -- /auth/login --logged-out            # the login page, logged out
npm run inspect:ui -- /account --role default            # a page as a role, once a login is set up
npm run inspect:ui -- / --then click:nav-menu             # after opening a menu
npm run inspect:ui -- / --then "check:Hammer" --then "select:sort=Price (High - Low)"
```

## What you give it

- **The path**, relative to `baseUrl`; the leading `/` is optional (Git Bash on Windows rewrites a leading `/` into a Windows path, which the inspector undoes).
- **Who looks:** `--role <role>` (one of `src/config/roles.ts`; the default role when left out) or `--logged-out`.
- **Steps**, made in order after the page loads, each repeatable with `--then`:

| Step | Does |
|---|---|
| `click:<test-id>` | Clicks an element: a tab, a menu, a link |
| `check:<label>` | Checks a checkbox found by its label (filter checkboxes often have record ids) |
| `select:<test-id>=<option label>` | Picks an option of a list, such as a sort order |

## What it prints

- **The test-id elements:** one row per test id, with record ids collapsed (`product-01JZ...` becomes `product-<id>`, so a grid of cards is one row): how many there are and how many are visible, the element and its role, the first texts (up to a few, then "+N more"), and whether it's disabled. When the page has none with the project's attribute (`testIdAttribute` in `src/config/project.ts`) but has some with another common one, such as `data-qa`, it says which and what to set.
- **The accessibility tree** of the page (Playwright's ARIA snapshot): roles, names and labels, for `getByRole` and `getByLabel`.

The output is masked like the reports ([10](10-reporting-and-secrets.md#masking)) and saved in `test-results/inspect/` (emptied by the next test run). A secret the page itself shows is masked too: an element that its test id, `aria-label` or `title` names as one (secret, token, password, key, OTP), unless it's a link, a button or a field (a field never shows its value here), has its text masked wherever it appears, the accessibility tree included; so has a secret in a URL's query string (`secret=`, `token=`, `key=`, `code=`, ...), such as a two-factor QR code's link.

## How it works

- `inspect-ui.mts` checks the arguments and runs Playwright's `inspect` project, which exists only while it sets `SIMPRIGHT_INSPECT` ([2](02-configuration.md#projects)), so `npm test` never runs it. It uses the `line` reporter, so an inspection writes no HTML or coverage report, and it sets `DISABLE_API_COVERAGE`.
- Like any run, `globalSetup` runs the project's `beforeRun` first and its `afterRun` at the end, except for `--logged-out`, which needs no user.
- The page opens as the role logs in for any UI test ([2](02-configuration.md#how-ui-tests-start-logged-in)): a role needs a login (`project.login` and `browserState`, or `uiLogin` in the `storageState` mode). The template's examples have none, so they inspect with `--logged-out`.
- Before it reads the page, it waits until the page stops loading and rendering: the network goes idle, then the page's text and element count stay the same for a second (it gives up waiting after about 10 seconds). A tool may poll; tests never do.

## What it never does

It's **read-only**: its steps change only what the page shows, and it never types or submits. So it can't log in through a form, fill a field, or reach a page that needs data first (a checkout with a cart, say). For those, the locators come from the app's source (`paths.appSource` in `simpright.yml`), checked against the live page once a test gets there.

## Who uses it

Test writers, while writing page objects and UI scenarios; and the kit's QA agents, whose UI scenario writer and UI test engineer run `commands.inspectUi` so scenarios and locators use the app's real labels (the agents' UI part needs `parts.inspector`).
