<!-- Source: docs/wiki/Test-Cases-Pages.md in the repository. Edit it there: the Publish Wiki workflow overwrites changes made in the wiki. -->

# Test Cases Pages

The **[Test Cases page](https://zaytsman.github.io/SimpRight/test-cases/)** is a browsable catalog of every test scenario in `test-scenarios/`, UI and API. It answers "what do we test, and is it automated?" without opening YAML files: anyone can browse the scenarios, search them, see their steps, and jump to the spec that implements them or the user story they come from. The portal opens it with its **Test Cases** button.

Until SimpRight Kit 1.1 each layer had a page of its own. Links to those (`test-cases/ui/`, `test-cases/api/`) still work: they forward to this page, with the scenario they name.

## The page

### Header

- The portal's logo and **Automation Portal**, both leading back to the [Automation Portal](Automation-Portal), whose colors the page shares.
- A **UI | API** switch: the page opens on UI, and the switch shows the other layer's scenarios in place, keeping the search and the status filter.
- **Run on GitHub ↗** opens the shown layer's custom test workflow on the Actions tab.
- **+ Submit a scenario** opens the [Submit Scenario](Submit-Scenario) page, with the type, tag and suite of the scenario you're on.
- Four counters, for the shown layer: **Total**, **Automated** (with its percentage), **Manual** and **Known issues**. Clicking one filters the list.
- When the catalog was built, and from which commit.

### The tree (side panel)

```
UI TEST CASES                     [Expand all] [Collapse all]
▸ Cart                                                    1
▾ Products                                               29
   ▾ Product detail                                       5
      ● UI-013  The product page shows the product's information...
      ● UI-014  A discounted product shows the original price...
   ▸ Product quantity                                     9
```

- **Area → file → scenario**, following `test-scenarios/<layer>/<area>/<file>.yml`. API files are labelled with their endpoint (`GET /products/{productId}`), UI files with their name (`Product detail`). Each group shows how many scenarios it holds.
- A dot shows the status: **green** automated, **blue** manual (not automated yet, which isn't a failure); ⚠ marks a known issue.
- The tree **starts collapsed**. **Expand all** and **Collapse all** open or close every group; selecting a scenario opens its branch.
- **Search** looks through IDs, names, steps, suites, areas, file names, roles, tags, references, spec paths, known-issue texts and bug IDs.
- **Filters:** All, Automated, Manual, Known issue. A search or filter expands the matching groups.
- **Arrow keys** ↑ ↓ move through the scenarios in tree order.

### The scenario (main panel)

- **Breadcrumbs** (layer › area › file), the ID and name, and chips: status, known issue (with its bug ID), role (`default`, `admin`, `guest`) and tags.
- **Banners:**
  - **Automated:** a link to the spec on GitHub, at the test's line; the command to run it locally (`npx playwright test -g "UI-013:"`, with a **Copy command** button); and **Run on GitHub ↗**, which copies `UI-013:` and opens the custom workflow. GitHub can't pre-fill a manual run's inputs from a link, so you choose the area and paste the copied text as the title filter (`grep`).
  - **Manual:** how to run it by hand (**Execute**) or automate it (`/simpright-qa-implement-ui-scenarios UI-020`).
  - **Known issue:** the bug, linked to the [Bugs Page](Bugs-Page), the issue text, and that the test is expected to fail until the app is fixed.
  - **Source:** links to the scenario file and, for `ref`s in `docs/`, the user story or document it comes from.
- **Steps** tab: the numbered steps; `Verify` steps are highlighted as checks.
- **Execute** mode: tick off the steps while you run the scenario by hand. The ticks live only in that browser tab (nothing is saved or sent).
- **YAML** tab: the scenario exactly as it is in its file.
- **Copy link** copies a deep link to the scenario; **Copy YAML** copies the YAML.

Links to files point to GitHub's `main` branch, which is what the published pages were built from.

### Deep links

`#scenario=<ID>` opens a scenario directly, in its layer and with its branch of the tree open: [test-cases/#scenario=UI-013](https://zaytsman.github.io/SimpRight/test-cases/#scenario=UI-013). `#layer=api` opens a layer. Use them in bug reports, reviews and chats.

## How the page is built

`npm run test-cases:build` (`simpright-portal build-test-cases`, from [`@simpright/portal`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/portal)) reads `simpright.yml` and every scenario file, and writes:

| File | Content |
|---|---|
| `<dir>/index.html` | A copy of the package's page, `pages/test-cases.html` |
| `<dir>/layers.js` | The layers for the switch, with their ID prefixes |
| `<dir>/<layer>/index.html` | The forward from the layer's old page |
| `<dir>/<layer>/scenarios-data.js` | A layer's data, loaded only when the layer is shown. `window.SCENARIO_CATALOG = {...}`: the tree, every scenario with its steps and raw YAML, the counters, the spec line of each automated test, the commit, the portal's brand, and the links to the repository and the custom workflow |

The data is a script rather than JSON so the page also opens straight from disk.

```bash
npm run test-cases:build                       # into test-results/test-cases/
npm run test-cases:build -- some/other/folder  # into a folder of your choice
```

Then open `test-results/test-cases/index.html` in a browser.

## How it's published

- **On every push to `main`** that changes the scenarios, the bugs, the profile, `package-lock.json` (a new version of the kit's pages and builds) or the publish steps, **Publish Test Cases** validates the scenarios, builds the portal's pages and publishes `test-cases/` with the rest of them to `gh-pages` ([GitHub Pages Publishing](GitHub-Pages-Publishing#publishing-the-test-cases-and-bugs-pages-build-pages)). It can also be run by hand.
- **On every pull request,** `verify` builds the page too, so a scenario change that breaks the build fails the check before it reaches `main`.

So the page always shows the scenarios of the merged code: a scenario written on `develop` appears after the next merge to `main`.

## Changing the page

| Change | Where |
|---|---|
| Layout, filters, behaviour | The page in [SimpRightKit](https://github.com/Zaytsman/SimpRightKit), `packages/portal/pages/test-cases.html` (HTML, CSS and JavaScript in one file, no build step), then a kit release |
| The data: labels, sorting, counters, links | Its build in SimpRightKit, `packages/portal/src/test-cases.ts`, then a kit release |
| Which workflow **Run on GitHub** opens | The workflow of the layer's run with `areaPicker: true` in `simpright.yml` (`custom-ui`, `custom-api`) |
| The brand at the top | `portal` in `simpright.yml` |

Preview a change with `npm run test-cases:build` and the files in `test-results/test-cases/`, or served over HTTP as in [GitHub Pages Publishing](GitHub-Pages-Publishing#previewing-locally).

See also: [Submit Scenario](Submit-Scenario), [Add API Scenarios](Add-API-Scenarios), [Add UI Scenarios](Add-UI-Scenarios), [Automation Portal](Automation-Portal).
