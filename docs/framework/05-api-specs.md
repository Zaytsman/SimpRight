# 5. API specs

An API spec turns a scenario file into tests, step by step. Most of a step's code is shared: the send and its attachments (`sendAndAttach`), the checks (`src/utils/apiChecks.ts`), and the setup of the area (`src/api/fixtures/<area>Steps.ts`). So a spec reads like its scenario, and the same check fails with the same message everywhere.

The exemplar the QA agents copy is the template's [`tests/api/products/get-products-search.spec.ts`](https://github.com/Zaytsman/SimpRightTemplate/blob/main/tests/api/products/get-products-search.spec.ts) (`agents.api.exemplars.spec` in `simpright.yml`).

## Anatomy of a test

```ts
// Scenarios: test-scenarios/api/products/get-products-search.yml
test.describe('@products-api - Products API', () => {
  test('API-0002: Search page 2 returns the second page', async ({ productsClient }) => {
    let request: SearchRequest;
    let response: ApiResponse;
    let body: Paginated<Product>;

    await test.step('Send GET /products/search with q=pliers and page=2.', async () => {
      ({ request, response } = await sendSearch(productsClient, TestConstants.products.searchTerm, 2));
    });

    await test.step('Verify the response status is 200.', async () => {
      body = expectStatusAndBody<Paginated<Product>>(request, response, 200);
    });

    await test.step('Verify current_page is 2.', async () => {
      expect(body.current_page, assertMessage({ request, expected: 'current_page is 2', actual: body.current_page })).toBe(2);
    });
  });
});
```

`sendSearch` is the spec's own send helper: it builds the request record and calls `sendAndAttach('Search', request, () => productsClient.search(q, page))`.

What the validator checks ([9](09-scenarios-and-bugs.md)): the `// Scenarios:` comment, the describe `'<tags> - <suite>'`, the title `'<ID>: <name>'` verbatim, and the tag option matching the scenario's `tags`. The step titles are the scenario's steps verbatim; `npm run check:step-titles` compares them after a run.

## The rules, in short

The full list is in [`conventions.md`](conventions.md) ("Spec style, both layers", "API spec style"):

- One `test.step` per scenario step, titled verbatim. Action steps act; `Verify` steps only check (they may read, never write).
- State shared between steps goes in `let` variables at the top of the test.
- **Happy paths and setup go through a service; a step that checks a status code goes through the client.**
- Every assertion passes `assertMessage({ request, expected, actual })`.
- Secrets are compared as a condition, `expect(a === b, message).toBe(true)`, because a matcher's diff isn't masked.
- A check over "every item" starts with `expectSomeItems`, or it passes on an empty page.
- Records a test creates are removed with `cleanup.add(...)`, registered right after the create succeeds.

## Sending: `sendAndAttach` and request records

```ts
const request = { method: 'POST', path: '/brands', auth: AUTH.admin, body };
const { response } = await sendAndAttach('Create Brand', request, () => brandsClientWithToken.create(body));
```

`sendAndAttach(name, request, call, describe?)` ([`sendSteps.ts`](../../src/api/fixtures/sendSteps.ts), the core's; `apiSteps.ts` re-exports it) attaches the **request record** as "<name> Request", makes the call, attaches the response as "<name> Response", and returns both. The request record is a plain object describing what was sent; it's also the `request` in every assertion message, so a failure shows exactly what was sent. `withHeaders`, a `describe` from the same module, attaches the response headers too, for steps that check a header.

The app's `apiSteps.ts` adds what its specs share around a send, as they need it. E.g. [SimpRight's](https://github.com/Zaytsman/SimpRight/blob/main/src/api/fixtures/apiSteps.ts):

| Helper | For |
|---|---|
| `AUTH` | The token's name in a record, in the scenarios' wording (`AUTH.none`, `AUTH.malformed`, `AUTH.admin`, `AUTH.defaultUser`, ...). Send helpers and typed records take `auth` as `AuthLabel`, so a string of a spec's own fails the typecheck |
| `describePage(item)`, `pageSummary(page, item)` | Attach a page that may list other people's records (users, invoices, messages) as a summary: the pagination fields and a reduced view of each item, since reports may be public |
| `sendQueryAndAttach` | The same as `sendAndAttach` for `QUERY` requests, with an explicit Content-Type and Accept |

## Checking: `src/utils/apiChecks.ts`

Each function holds the checks of one kind of scenario step, with the request in the failure message. The HTTP-level ones are the core's, in [`src/utils/httpChecks.ts`](../../src/utils/httpChecks.ts); `apiChecks.ts` re-exports them next to the checks of the app's own formats, so specs import every check from `@utils/apiChecks`. A new check of the app's formats goes in `apiChecks.ts`.

| Function (the core's) | Step it checks |
|---|---|
| `parseJson<T>(request, response)` | (not a step) The body as JSON. A body that isn't JSON (an HTML error page, a bot check) fails with the request, the status and the body's start, not a bare `SyntaxError`. Never `JSON.parse` in a spec. |
| `expectStatus(request, response, status, describeBody?)` | "Verify the response status is N." `describeBody` replaces the body in the message (a page summary, or nothing for a body that may list other people's records) |
| `expectStatusAndBody<T>` | The status, then the parsed body, when later steps read it |
| `expectSomeItems(request, items, what)` | The guard before an "every item" check |
| `expectMessage` | The body's `message` |
| `expectLocation` | A redirect's `Location` |
| `expectContentType`, `expectContentTypeStartsWith` | The response's Content-Type |
| `expectEmptyArray` | An empty array body |

The app's own checks follow its API's formats: e.g. SimpRight's [`apiChecks.ts`](https://github.com/Zaytsman/SimpRight/blob/main/src/utils/apiChecks.ts) checks Laravel's 422 `errors` keys (`expectErrorKeys`, `expectFieldMessages`). A check that only one endpoint has stays in its spec.

## Templates: tests that differ only in data

Families of scenarios with the same steps and different data (the 401 and 403 checks every protected endpoint has, the 422 validation cases, the empty searches) go through **one template function**, called from a literal `test()` per scenario. The template's spec has one, `checkEmptySearch`:

```ts
test('API-0003: Search for a term no product has returns an empty page', async ({ productsClient }) => {
  await checkEmptySearch(productsClient, 'Send GET /products/search with q set to a unique name that no product has.', uniqueName('NoSuchProduct'));
});

test('API-0004: Search without a term returns an empty page', async ({ productsClient }) => {
  await checkEmptySearch(productsClient, 'Send GET /products/search without query parameters.', undefined);
});
```

| Where a template lives | E.g. |
|---|---|
| The core's `sendSteps.ts` | `checkStatusAndMessage(sendStep, send, status, message)`: the send, "Verify the response status is N.", "Verify the body's message is "...".": the access, 404 and 415 checks of any area |
| The app's `apiSteps.ts` | SimpRight's `checkRejectedBody` (a 422 with a field's messages) and `checkValidationRedirect` (a 302 and its Location) |
| An area's `<area>Steps.ts` | A family that one area's specs share |
| The spec | A family only that spec has, as `checkEmptySearch` above |

**Why not a loop over a table of cases?** The validator finds tests as literal `test('<ID>: <name>'` calls, so every scenario keeps its own `test()` line with its title, and only the body is shared. Setup the scenario has before the send (a record to change, the known-issue line) stays in the test, before the template call.

## Area step helpers (`src/api/fixtures/<area>Steps.ts`)

Setup steps and checks that several specs of an area share, in a module created with the first one. A helper that is a step returns its result from `test.step` (`return test.step(title, async () => { ...; return product; })`), not through a `let`. Step titles that several scenarios share are constants. When the creating call is the one under test, `removeIfCreated(response, cleanup, remove)` (the core's) registers the cleanup only when the response shows a record was created.

Before writing a helper in a spec, look in these modules and in `apiChecks.ts`: a spec never redefines one. When a second spec needs a spec-local helper, it moves to the area's module. SimpRight's [step modules](https://github.com/Zaytsman/SimpRight/tree/main/src/api/fixtures) show a whole API's worth.

## Known issues, roles and tags

- **Known issue:** a scenario with `knownIssue` and `bug` gets the project's known-issue line (`agents.api.knownIssue`, by default `test.fail(true, 'Known issue BUG-001: <text>');`) right **before its first `test.step`**, after any setup code. A failed setup (an app error while preparing data) is then a real failure, not "bug still present". A bug that makes a test too slow uses `test.skip(true, ...)` as the first line instead.
- **Role:** `test.use({ role: 'admin' })` in the describe when every scenario has the role; otherwise an anonymous `test.describe(() => { test.use(...); test(...) })`.
- **Tags:** a scenario's `tags` become the tag option, `{ tag: '@smoke' }`; the title stays verbatim.

## Things that bite on a live app

An app that others use, or that resets its data, changes under the tests. Record what you learn about yours in `agents.liveApi.transient` in `simpright.yml`, where the QA agents read it. The usual ones:

- **Server-side caches:** a list can lag behind a write. Never read a record before changing it in the same test, and read back only records the test created.
- **Data resets** change every id: find records by name or take them from a list, never hard-code ids ([8](08-test-data.md)).
- **Shared data:** other visitors and parallel runs change records at any time, so a list check can include records other tests made.
- **Rate limits:** anonymous calls may share a limit per IP; run one spec at a time when you repeat it.
