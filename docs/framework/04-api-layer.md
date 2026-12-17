# 4. API layer

The API layer is three tiers: **clients** send requests and return raw responses, **services** turn happy-path calls into typed results, and **DTOs** type the bodies. Every request in the framework, the UI tests' setup and the project's run hooks included, goes through one method: `BaseClient.executeRequest`.

```
spec / step helper
   │  "check the status"            "set up or read a record"
   ▼                                 ▼
ProductsClient.search(q)        ProductsService.search(q)  ──► parseOk: 2xx or ApiError, JSON parsed
   │                                 │
   └──────────────┬──────────────────┘
                  ▼
     BaseClient.executeRequest(method, path, options)
        headers (Accept, Content-Type, Authorization from the token or token function)
        Playwright APIRequestContext.fetch
        → ApiResponse { status, statusText, body (string), isSuccess, headers }
        → onApiCall listeners (coverage)            on a failed request: credentials masked in the error
```

## `BaseClient` ([`src/api/clients/BaseClient.ts`](../../src/api/clients/BaseClient.ts))

| Part | What it does |
|---|---|
| Constructor `(request, config, accessToken?)` | The test's `APIRequestContext`, `apiBaseUrl`, and an `AccessToken`: a string, or a function called when each request is sent |
| `executeRequest(method, path, options)` | Builds the URL and headers, sends, reads the body as text, notifies listeners, returns `ApiResponse` |
| Verb helpers (protected) | `get(path, query)`, `post/put/patch/delete(path, { data, query })`, `query(path, options)`, `queryBody(path, body, options)` |
| `queryString(params)` | The query string from an object, in order: undefined values left out, `''` sent as `name=`, arrays as `name[]=` |
| `RequestOptions` | `accept` (`null` leaves the header out) and `maxRedirects` (`0` returns a 3xx as it is), passed on with a spread |
| `BaseClient.onApiCall(listener)` | A listener called after every request of every client in the worker: method, URL, path, query, body, status (0 when the request failed), duration. Returns a function that removes it; a throwing listener only logs a warning |

`executeRequest` details:

- **Defaults:** `Accept: application/json`; a `data` body is sent as JSON with `Content-Type: application/json; charset=utf-8`.
- **Negative tests:** `rawData` sends a body as it is, with its `contentType` (the 415 checks); `accept` replaces or removes Accept; `headers` adds others (`If-None-Match`); `multipart` sends a form (listeners see each file as its name, type and size, never its bytes).
- **QUERY** (the HTTP method with criteria in the body): `queryBody` sends an object as JSON, or a string as it is with a given Content-Type.
- **Failed requests** (no response at all): Playwright's error includes a call log listing every request header, the bearer token included. `describeRequestError` masks `Authorization`, `Cookie` and `Set-Cookie` before the error is rethrown as `<METHOD> <url> failed: ...`, because errors reach published reports and public CI logs.

## Clients (`src/api/clients/`)

One client per API area, with **one public method per endpoint**, built on a verb helper:

```ts
export class ProductsClient extends BaseClient {
  /** GET /products/search. Without `query`, no `q` is sent at all; an empty string sends `q=`. */
  async search(query?: string, page?: number): Promise<ApiResponse> {
    return this.get('/products/search', queryString({ q: query, page }));
  }
}
```

- Clients don't parse and don't check statuses: a step that checks a status code uses the client.
- Write methods accept their DTO **or any object** (`Record<string, unknown>`), so validation scenarios can send invalid bodies; services keep the strict types.
- The PATCH method is `partialUpdate`, because `patch` is the verb helper.

The template's [`ProductsClient`](https://github.com/Zaytsman/SimpRightTemplate/blob/main/src/api/clients/ProductsClient.ts) has the one endpoint its examples call; SimpRight's [clients](https://github.com/Zaytsman/SimpRight/tree/main/src/api/clients) cover a whole API.

## Services (`src/api/services/`)

Domain operations on top of a client, for happy paths, setup and cleanup. They expect success:

```ts
async search(query: string, page?: number): Promise<Paginated<Product>> {
  return parseOk(await this.client.search(query, page), `search products "${query}"`);
}
```

[`serviceUtils.ts`](../../src/api/services/serviceUtils.ts):

| Helper | Behaviour |
|---|---|
| `ApiError` | A non-2xx where a happy path was expected; carries `status`, so callers tell a 5xx from a 4xx |
| `assertOk(response, action)` | Throws `ApiError` with the status and the start of the body |
| `assertOkOrNotFound` | The same, but a 404 counts as done: for the cleanup of a record the test may already have deleted (a `deleteIfExists`) |
| `parseOk<T>(response, action)` | `assertOk`, then the parsed body; a 2xx body that isn't JSON fails with the action and the body's start |

## DTOs (`src/api/dto/`)

Request and response types per area, written from the API contracts (`paths.contracts`) when the project has them: optional fields with `?`, nullable ones with `| null`. A `common.ts` holds what areas share, such as the template's `Paginated<T>` (the Toolshop's page envelope). Shared shapes are reused, not copied: e.g. a cart item's product is the `Product` type.

## Authentication

- **The login** is the project's: `project.login` ([2](02-configuration.md#the-project-file)) returns a user's bearer token and its lifetime.
- **[`TokenService`](../../src/api/auth/TokenService.ts)** (worker-scoped): `getAccessToken(role)` logs the role's user in once through `project.login`, caches the token until `TOKEN_EXPIRY_MARGIN_MS` (2 minutes) before it expires, then logs in again. A failed login throws an `ApiError` that names the role; a 5xx says it's the app, not the credentials.
- **Role tokens** reach clients as a function, read when each request is sent ([3](03-fixtures.md#api-fixtures-srcapifixturesfixturests)).
- **Users created for the run** come from the project's `beforeRun` ([2](02-configuration.md#users-created-for-the-run)).

## API coverage (optional)

[`src/api/coverage/apiCoverage.ts`](../../src/api/coverage/apiCoverage.ts) loads the API coverage package (`@zaytsman/playwright-api-coverage`, private: the kit's coverage part needs access to it) with `require` **only when it's installed**:

- `loadApiCoverage()` returns the package or `undefined`; the auto worker fixture `apiCoverage` then records every call through `onApiCall`.
- `apiCoverageReporter(options)` returns the reporter entry for `playwright.config.ts`, or nothing.
- The part of the package's API used here is declared locally, so the typecheck passes without the package. Specs never import the package: a project or a fork without it runs the same tests.

The reporter compares the recorded calls with the contracts in `docs/api/contracts/` and writes `test-results/api-coverage/` (`index.html`, `summary.json`). `DISABLE_API_COVERAGE=true`, or a CLI `--reporter`, turns it off.

## How to add an endpoint

1. Check its contract in `paths.contracts` when the project has contracts (add the endpoint if it's missing).
2. Add a client method in the area's client, built on a verb helper; types in the area's DTO module.
3. Add a service method only if a step uses the endpoint as a happy path, setup or cleanup.
4. Register a new client or service in `src/api/fixtures/fixtures.ts` ([3](03-fixtures.md)).
