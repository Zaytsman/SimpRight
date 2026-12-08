# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: api/images/get-images.spec.ts >> @images-api - Images API >> API-0342: List images with a matching If-None-Match returns 304
- Location: tests/api/images/get-images.spec.ts:230:3

# Error details

```
Error: [Request] {"method":"GET","path":"/images","accept":"application/json","ifNoneMatch":"\"b033203d5a1ccc8d10704990fd9a039e-gzip\""}
[Expected] Status 304
[Actual] {
  "status": 200,
  "body": "[{\"id\":\"01M9AVV7WV1WE0EMDN4HNHYRHV\",\"by_name\":\"Helinton Fantin\",\"by_url\":\"https:\\/\\/unsplash.com\\/@fantin\",\"source_name\":\"Unsplash\",\"source_url\":\"https:\\/\\/unsplash.com\\/photos\\/W8BNwvOvW4M\",\"file_name\":\"pliers01.avif\",\"title\":\"Combination pliers\"},{\"id\":\"01M9AVV7WV1WE0EMDN4HNHYRHW\",\"by_name\":\"Everyday basics\",\"by_url\":\"https:\\/\\/unsplash.com\\/@zanardi\",\"source_name\":\"Unsplash\",\"source_url\":\"https:\\/\\/unsplash.com\\/photos\\/I8eTuMmxIfo\",\"file_name\":\"pliers02.avif\",\"title\":\"Pliers\"},{\"id\":\"01M9AVV"
}

expect(received).toBe(expected) // Object.is equality

Expected: 304
Received: 200
```

# Test source

```ts
  1  | /**
  2  |  * Checks of an HTTP response that API specs share: the status, the JSON body, the body's message, headers and lists.
  3  |  * `request` is the request record the spec attached, used in the failure message. The project's own checks (its
  4  |  * error and page formats) are in `apiChecks.ts`, which re-exports these, so specs import every check from there.
  5  |  */
  6  | import { expect } from '@playwright/test';
  7  | import type { ApiResponse } from '../api/clients/BaseClient';
  8  | import { assertMessage } from './assertHelpers';
  9  | 
  10 | /** How a request record shows the Accept header for a client's `accept` option. */
  11 | export function describeAccept(accept: string | null | undefined): string {
  12 |   if (accept === undefined) return 'application/json';
  13 |   // Playwright's request API sends its default Accept (any type) when none is set.
  14 |   return accept ?? 'left out (Playwright sends its default, any type)';
  15 | }
  16 | 
  17 | /**
  18 |  * The response body parsed as JSON. When it isn't JSON (an HTML error page, Cloudflare's bot check), fails with the
  19 |  * request, the status and the start of the body instead of a bare "Unexpected token" SyntaxError.
  20 |  */
  21 | export function parseJson<T>(request: unknown, response: ApiResponse): T {
  22 |   try {
  23 |     return JSON.parse(response.body) as T;
  24 |   } catch {
  25 |     throw new Error(assertMessage({ request, expected: 'A JSON body', actual: { status: response.status, body: response.body.slice(0, 500) } }));
  26 |   }
  27 | }
  28 | 
  29 | /**
  30 |  * The checks of a "Verify the response status is <status>." step. The failure message shows the status and the start of
  31 |  * the body, or what `describeBody` returns: a page summary, or nothing for a body that may list other visitors.
  32 |  */
  33 | export function expectStatus(
  34 |   request: unknown,
  35 |   response: ApiResponse,
  36 |   status: number,
  37 |   describeBody: (response: ApiResponse) => unknown = (sent) => sent.body.slice(0, 500)
  38 | ): void {
> 39 |   expect(response.status, assertMessage({ request, expected: `Status ${status}`, actual: { status: response.status, body: describeBody(response) } })).toBe(status);
     |                                                                                                                                                        ^ Error: [Request] {"method":"GET","path":"/images","accept":"application/json","ifNoneMatch":"\"b033203d5a1ccc8d10704990fd9a039e-gzip\""}
  40 | }
  41 | 
  42 | /**
  43 |  * Fails unless `items` has at least one element. The guard at the start of an "every item ..." step: on an empty list
  44 |  * the step's loop checks nothing and passes.
  45 |  */
  46 | export function expectSomeItems(request: unknown, items: unknown, what: string): void {
  47 |   expect(
  48 |     Array.isArray(items) && items.length > 0,
  49 |     assertMessage({ request, expected: `${what} has at least one item (an "every item" check needs one)`, actual: Array.isArray(items) ? `${items.length} items` : items })
  50 |   ).toBe(true);
  51 | }
  52 | 
  53 | /** `expectStatus`, then the parsed body, for a status step whose body the later steps check. */
  54 | export function expectStatusAndBody<T>(request: unknown, response: ApiResponse, status: number): T {
  55 |   expectStatus(request, response, status);
  56 |   return parseJson<T>(request, response);
  57 | }
  58 | 
  59 | /** The checks of a "Verify the body's message is "<message>"." step. */
  60 | export function expectMessage(request: unknown, response: ApiResponse, message: string): void {
  61 |   const body = parseJson<{ message?: unknown }>(request, response);
  62 |   expect(body.message, assertMessage({ request, expected: `message is "${message}"`, actual: body })).toBe(message);
  63 | }
  64 | 
  65 | /** The checks of a "Verify the Location header is "<location>"." step. */
  66 | export function expectLocation(request: unknown, response: ApiResponse, location: string): void {
  67 |   expect(response.headers['location'], assertMessage({ request, expected: `Location is "${location}"`, actual: response.headers })).toBe(location);
  68 | }
  69 | 
  70 | /** The checks of a "Verify the body is an empty array." step. */
  71 | export function expectEmptyArray(request: unknown, response: ApiResponse): void {
  72 |   const body = parseJson<unknown>(request, response);
  73 |   expect(Array.isArray(body) && body.length === 0, assertMessage({ request, expected: 'The body is an empty array', actual: body })).toBe(true);
  74 | }
  75 | 
  76 | /** The checks of a "Verify the Content-Type response header is <type>." step: the header equals the type exactly. */
  77 | export function expectContentType(request: unknown, response: ApiResponse, contentType: string): void {
  78 |   expect(response.headers['content-type'], assertMessage({ request, expected: `Content-Type is "${contentType}"`, actual: response.headers })).toBe(contentType);
  79 | }
  80 | 
  81 | /** The checks of a "Verify the Content-Type header starts with "<type>"." step. */
  82 | export function expectContentTypeStartsWith(request: unknown, response: ApiResponse, prefix: string): void {
  83 |   const contentType = response.headers['content-type'] ?? '';
  84 |   expect(contentType.startsWith(prefix), assertMessage({ request, expected: `Content-Type starts with "${prefix}"`, actual: contentType })).toBe(true);
  85 | }
  86 | 
```