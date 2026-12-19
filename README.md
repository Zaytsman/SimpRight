<a href="https://zaytsman.github.io/SimpRight/"><picture><source media="(prefers-color-scheme: dark)" srcset="./.github/assets/banner-dark.svg" /><img src="./.github/assets/banner-light.svg" alt="SimpRight: AI-assisted test automation with Playwright and TypeScript" width="100%" /></picture></a>

# SimpRight

Automated test framework built with **TypeScript + Playwright**. It covers UI and API tests for the [Practice Software Testing](https://practicesoftwaretesting.com) Toolshop demo app ([API](https://api.practicesoftwaretesting.com)), and it's an example of AI-assisted test automation: Claude Code agents write contracts, scenarios and specs, review the tests and diagnose failures, and a person approves each step.

Every test starts as a scenario in YAML, and the spec follows it step for step:

```yaml
# test-scenarios/ui/products/product-search.yml
- id: UI-001
  name: Search by name shows only matching products
  tags: ["@smoke"]
  preconditions:
    - The home page is open.
  steps:
    - Search for "pliers".
    - 'Verify the caption reads "Searched for: pliers".'
```

```ts
// tests/ui/products/product-search.spec.ts
import { openHomePageTest as test, expect } from '@fixtures';

test('UI-001: Search by name shows only matching products', { tag: '@smoke' }, async ({ homePage }) => {
  await test.step('Search for "pliers".', async () => {
    await homePage.search('pliers');
  });

  await test.step('Verify the caption reads "Searched for: pliers".', async () => {
    await expect(homePage.searchCaption, 'The caption names the search term').toHaveText('Searched for: pliers');
  });
});
```

A validator checks that every scenario and its test match: IDs, names, tags and step titles.

## Features

✅ **Automation Portal** - [Site](https://zaytsman.github.io/SimpRight/) with links to all features and real-time charts and dashboards.<br>
✅ **YAML test scenarios** - the source of truth for what gets automated, checked by a schema and a validator.<br>
✅ **API contracts** - every API area documented, with an optional coverage report against them.<br>
✅ **API Coverage Tool** - measure API test coverage against documented API contracts.<br>
✅ **Test cases** - a searchable catalog of every scenario, with steps, status, known issues and links to the specs.<br>
✅ **Submit Scenario** - a [form](https://zaytsman.github.io/SimpRight/submit-scenario/) where anyone can propose a scenario, which arrives as a pull request.<br>
✅ **Bug tracking** - one file per root cause, linked to the tests that hit it.<br>
✅ **AI agents** - contracts → scenarios → specs → review → healing, with human checkpoints.

## Built with SimpRight Kit

```mermaid
flowchart LR
  template["SimpRightTemplate 1.x<br/>the core and its docs, two seams"]
  kit["SimpRight Kit 1.x<br/>CLI, scenarios, portal, CI actions,<br/>setup and QA skills, in one release"]
  coverage["API coverage package<br/>private, optional"]
  subgraph own [SimpRight]
    app["The Toolshop's app layer"]
    tests["About 770 scenarios and their specs,<br/>13 API contracts, 49 bugs"]
    config["simpright.yml"]
  end
  template -- "a tag, by npx simpright upgrade" --> own
  kit -- "Dependabot's pull request, then npm run apply" --> own
  coverage -.-> own
  own -- "CI on GitHub Actions" --> portal["Automation Portal<br/>on GitHub Pages"]
  own -- "docs/wiki on main" --> wiki["The wiki"]
```

- [SimpRightTemplate](https://github.com/Zaytsman/SimpRightTemplate) holds the framework's core: the base classes and fixtures, the configuration, the page inspector, the conventions and the [framework's docs](docs/framework/README.md). SimpRight keeps them as the template ships them and moves to a new version with `npx simpright upgrade`; a new project starts from the template, set up with Claude Code by `/simpright-setup`.
- The [SimpRight Kit](https://github.com/Zaytsman/SimpRightKit) is everything else, in one release: the `simpright` CLI and the `@simpright/scenarios` and `@simpright/portal` packages on npm, the CI actions, and the Claude Code skills for the setup and the QA agents. Dependabot proposes a new release in one pull request, and `npm run apply` writes the generated files (the workflows, the agents) from `simpright.yml`.
- SimpRight's own part is the [Toolshop's app layer](docs/framework/app-layer.md), the scenarios, specs, contracts and bugs, and its `simpright.yml`. A private package measures the API tests against the contracts when it's installed.

## How the AI agents work together

Each step is a Claude Code slash command from the SimpRight Kit's `simpright-qa` plugin, and every command stops for your approval before it writes anything.

```mermaid
flowchart LR
  story["Story or bug"] --> analyze["/simpright-qa-analyze-requirements"]
  source["API source or spec"] --> contracts["/simpright-qa-write-api-contracts"]
  contracts --> fromContract["/simpright-qa-write-api-scenarios-from-contract"]
  steps["Your test steps"] --> fromSteps["/simpright-qa-write-api-scenarios-from-steps<br/>/simpright-qa-write-ui-scenarios-from-steps"]
  analyze --> scenarios[("YAML scenarios")]
  fromContract --> scenarios
  fromSteps --> scenarios
  scenarios --> implement["/simpright-qa-implement-api-scenarios<br/>/simpright-qa-implement-ui-scenarios"]
  implement --> review["/simpright-qa-review-tests"]
  review --> ci["CI + Automation Portal"]
  ci -- "failed" --> heal["/simpright-qa-heal-tests"]
  heal -- "test fix" --> review
  heal -- "app bug" --> bug["/simpright-qa-report-bug"]
```

## Quick start

```bash
npm install
npm run install:browsers
cp .env.example .env   # then fill in ADMIN_USER and ADMIN_PASSWORD
npm run test:smoke
```

You need Node.js 22.18 or later. [Installation & Setup](https://github.com/Zaytsman/SimpRight/wiki/Installation-&-Setup) covers the rest.

## Try it yourself: the study case

Want to see how the AI skills build tests, step by step? The [Study Case](https://github.com/Zaytsman/SimpRight/wiki/Study-Case) walks you through it on the `study-case` branch, where two features have no coverage yet. You write an API contract, scenarios and specs for one endpoint, then analyse a user story and automate it on both layers, record the bugs you find and review the tests, approving each step. When you are done, compare your work with the coverage on `main`.

## Documentation

Everything is in the **[wiki](https://github.com/Zaytsman/SimpRight/wiki)**:

| | |
|---|---|
| [Installation & Setup](https://github.com/Zaytsman/SimpRight/wiki/Installation-&-Setup) | Install, configure and run the first tests |
| [Test Scenarios](https://github.com/Zaytsman/SimpRight/wiki/Add-API-Scenarios), [Automation](https://github.com/Zaytsman/SimpRight/wiki/API-Automation), [Test Runs](https://github.com/Zaytsman/SimpRight/wiki/Local-Runs) | Add scenarios, automate them, run the tests locally and on CI |
| [Study Case](https://github.com/Zaytsman/SimpRight/wiki/Study-Case) | Build API and UI tests with the AI skills, step by step |
| [Skills](https://github.com/Zaytsman/SimpRight/wiki#skills) | The Claude Code slash commands and the agents they start |
| [Continuous Integration](https://github.com/Zaytsman/SimpRight/wiki/CI-Pipeline) | The workflows, schedules, publishing and the dashboard |
| [Framework](docs/framework/README.md) | How the framework is designed, area by area: SimpRightTemplate's documents and SimpRight's app layer |

The exact conventions a new test must follow are in [docs/framework/conventions.md](docs/framework/conventions.md), the framework's, and [CLAUDE.md](CLAUDE.md), SimpRight's own.

## Contributing

To propose a test scenario, fill in the portal's [Submit Scenario](https://zaytsman.github.io/SimpRight/submit-scenario/) form: you only need a GitHub account ([how it works](https://github.com/Zaytsman/SimpRight/wiki/Submit-Scenario)).

For a code change, fork the repository, branch from `develop` and open a pull request into `develop`. Pull requests run the `verify` check (typecheck, scenario validation, `doctor` with the core files against SimpRightTemplate, and the build of the portal's pages), so run the specs you changed locally before you push.

## Security

Please don't open public issues for security problems. Follow [SECURITY.md](SECURITY.md) to report them privately.

## Status

> [!NOTE]
> SimpRight is a demo framework. It tests a public demo shop that other people use at the same time and that re-seeds its data every hour, so the tests are written to cope with shared, changing data. Every API scenario is automated; the UI suite is partly automated, and its remaining scenarios are written and waiting. SimpRight is also the first project built on SimpRightTemplate and the SimpRight Kit, and takes each of their releases first, on the way to their 1.0.

## License

[MIT](LICENSE) © Andrii Zaitsev
