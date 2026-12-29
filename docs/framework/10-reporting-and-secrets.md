# 10. Reporting and secrets

Reports may be **public**: with the kit's CI part, every run publishes its HTML report to the portal on GitHub Pages, which anyone can read on a public repository, and so are a public repository's CI logs. So the framework treats everything that can reach a report or a log (assertion messages, attachments, errors, warnings) as published, and masks secrets before they get there.

## What a run produces

| Output | Where | When |
|---|---|---|
| List output | the console | always |
| HTML report | `playwright-report/` | always (opens on failure locally) |
| JUnit | `test-results/junit.xml` | CI |
| JSON | `test-results/results.json` | every run: for the step-title check, and with the portal for the small summaries it publishes; not published itself |
| Screenshots, videos | `test-results/<test>/`, in the report | UI failures only |
| Error context (`error-context.md`: the error, a snapshot of the page, the test's source) | `test-results/<test>/`, in the report | failures |
| API coverage | `test-results/api-coverage/` (`index.html`, `summary.json`) | when the optional package is installed and `DISABLE_API_COVERAGE` isn't set |
| Traces | **never** | `trace: 'off'` for every project (below) |

## What a failure says

**API assertions** pass `assertMessage({ request, expected, actual })` ([`src/utils/assertHelpers.ts`](../../src/utils/assertHelpers.ts)):

```
[Request] {"method":"GET","path":"/products/search","query":{"q":"pliers","page":2}}
[Expected] current_page is 2
[Actual] 1
```

The request record says what was sent and, in the scenarios' words, with which token ([5](05-api-specs.md#sending-sendandattach-and-request-records)); `expected` says the check in words; `actual` shows the value or the relevant part of the body. The shared checks (`expectStatus`, `parseJson`, ...) build their messages the same way, so a status failure shows the start of the body, and a body that isn't JSON shows the status and the body's start instead of a bare `SyntaxError`.

**UI assertions** carry a plain-text message saying what is checked: `expect(homePage.searchCaption, 'The caption names the search term')`.

**Setup failures** start with `Setup:` (UI setup helpers) or come from a service's `ApiError` (`Failed to search products "pliers": 500 ...`), so a broken setup reads differently from a failed check.

## Attachments

Every API step attaches what it sent and what came back, so a reader can follow the test in the HTML report:

- `sendAndAttach(name, request, call)` attaches "<name> Request" and "<name> Response" (status and body; `withHeaders` adds the headers).
- `attachJson(name, data)` attaches anything else as pretty JSON.
- A page that may list other people's records (an admin's list of users, say) is attached as a **summary**: the pagination fields and a reduced view of each item, never other people's names, emails or addresses (e.g. SimpRight's `describePage`).

Both go through `redact` (below). Specs never call `test.info().attach` directly.

## Masking

`redact(value)` returns a masked copy of anything that goes into a message or an attachment:

- **Secret keys**, at any depth and in any case: `password`, `current_password`, `new_password`, `new_password_confirmation`, `access_token`, `token`, `authorization`, `totp_secret`, `totp`. Their values become `***`.
- **Secret values:** the test users' emails and passwords, the configured ones and those created for the run, wherever they appear in a string. Read on each call, because the run's users exist only after `globalSetup`.
- **JSON in strings:** a raw response body is parsed first, so its keys are masked too.

What masking can't cover, and how the framework handles it:

| Leak path | Handling |
|---|---|
| A matcher's own diff (`expect(email).toBe(user.username)` prints both) | Compare secrets as a condition: `expect(a === b, message).toBe(true)` |
| The titles of Playwright's typing steps in the HTML report (`Fill "<value>"`; `pressSequentially` and `keyboard.type` print their text too) | Secrets are typed with `fillSecret` ([6](06-ui-layer.md#pages)), whose step is titled "Evaluate" |
| A failed test's page snapshot (in its error context), which records every field's value, password fields included | The `page` fixture blanks the fields `fillSecret` filled after the test, before the snapshot. The failure screenshot and video are taken earlier: they show an email in clear, a password as dots |
| Playwright's call log in a failed request's error (it lists the `Authorization` header) | `BaseClient` masks the credential headers in the error before rethrowing it ([4](04-api-layer.md#baseclient-srcapiclientsbaseclientts)) |
| Traces (every request and response, unmasked: login bodies, tokens, other people's data) | `trace: 'off'` for every project; don't turn it back on |
| A secret the app shows on a page (a two-factor setup secret, an API key), in the page inspector's output | The inspector masks the text of an element whose test id or name says it's a secret, wherever it appears, and secrets in URLs' query strings ([11](11-page-inspector.md#what-it-prints)) |
| The saved UI logins (`.auth/<role>.json` holds a live token) | Git-ignored, never published |
| Resolved config (passwords) | Kept in memory only, never written to disk |
| CI logs | GitHub masks the secrets it injects; the framework never prints credentials |
| Scenario and bug files (published as pages with the portal) | Never hold secret values: "the default user's email", not the address |

## The portal

With the kit's portal part, [`@simpright/portal`](https://github.com/Zaytsman/SimpRightKit/tree/main/packages/portal) publishes a dashboard to the `gh-pages` branch, which GitHub Pages can serve. It reads small history files built at publish time (never a run's full `results.json`) and shows the run history and trends, the known issues (tests with a `Known issue` annotation, linked to their bug), the API coverage when it exists, when the next scheduled runs start (Runs Schedule), and the [pages built from the scenarios and bugs](09-scenarios-and-bugs.md#pages-built-from-the-files). One of them, Submit Scenario, is a form whose requests are GitHub issues: on a public repository anyone can read them, so they hold no secret values or personal data either. SimpRight's [Automation Portal](https://zaytsman.github.io/SimpRight/) is one.

GitHub Pages is optional: `npm run portal:open` fetches the newest portal and opens it on your machine, with your own access to the repository. For a private repository that keeps the reports private, since a Pages site is public on most plans ([the portal without GitHub Pages](https://github.com/Zaytsman/SimpRightKit/blob/main/docs/private-portal.md)).
