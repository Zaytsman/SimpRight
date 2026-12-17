# 8. Test data

Tests often run against a live app that others share: other people change its records, parallel runs use the same database, and a demo app may reset its data (the Toolshop re-seeds every hour, and every id changes). The test-data rules keep tests correct and independent under those conditions.

## Where data comes from

| Kind | Source | Example |
|---|---|---|
| Seeded values several tests rely on | `src/data/TestConstants.ts`, grouped by area | `TestConstants.products.searchTerm` = "pliers" |
| A seeded value only one test uses | A variable in that test | `const term = 'ham';` |
| Records a test creates | A factory in `src/data/factories/`, with a unique name | e.g. SimpRight's `ProductFactory.createProduct(refs)` |
| Ids of seeded records | Looked up by a test step at run time (a list, a search by name) | e.g. SimpRight's `findProductByName` |
| Users | The configured users, users created for the run, or a user of the test's own | below |

Never hard-code an id that a data reset can change. For a "not found" check, use a well-formed id that no record has (e.g. SimpRight's `UNKNOWN_ID`, a ULID dated years ahead), kept as one constant.

## `TestConstants`

```ts
export const TestConstants = {
  products: {
    /** Matches several seeded products by name (case-insensitive). */
    searchTerm: 'pliers',
  },
} as const;
```

Each value has a comment saying what makes it useful ("seeded with stock 0", "has a location offer"). Roles aren't repeated here: they're in `src/config/roles.ts`.

## Factories

One `<Area>Factory.ts` per area that creates data, added with the first scenario that needs it (the template's examples create nothing, so it has none; e.g. SimpRight's [factories](https://github.com/Zaytsman/SimpRight/tree/main/src/data/factories)). Rules:

- Factories never call the API and never hard-code ids: ids are looked up by a test step and passed in.
- Every created record gets a name from `uniqueName(prefix)` ([`testDataUtils.ts`](../../src/data/factories/testDataUtils.ts)): `<prefix>-<yyyymmdd>-<6 hex>`, such as `Lifecycle-20261001-3fa9c2`. Parallel tests and other runs never collide, and a stray record shows when it was made.
- Invalid payloads are plain objects: they break the request types on purpose.
- Builders that several factories share go in a file of their own.

## Users

| User | What it is | Use for |
|---|---|---|
| A configured user | A role's user in `testUsers` (`src/envs/<ENV>.json`), its credentials from `.env` or the CI secrets | Reads, and roles such as admin for setup and cleanup |
| A user created for the run | Registered by the project's `beforeRun`, deleted after the run ([2](02-configuration.md#users-created-for-the-run)) | A role whose shared account is a problem |
| A user of the test's own | Registered by the test itself (a setup helper or a precondition fixture) | Anything that changes a user's own data: the profile, the password, a lockout |
| `guest` | No login (`authMode: 'none'`) | Logged-out scenarios |

**Never send a wrong password for a shared account.** Many apps lock an account after failed logins, so a lockout test registers its own user.

## Cleanup

Records a test creates are removed with the `cleanup` fixture ([3](03-fixtures.md#cleanup)), registered **right after** the create succeeds, in the same step.

- When the creating call is the one under test, cleanup is registered only when the response shows a record was created: `removeIfCreated(response, cleanup, remove)` ([`sendSteps.ts`](../../src/api/fixtures/sendSteps.ts)). That also covers known issues that create a record anyway.
- Undo steps run newest first, so dependent records go first (e.g. a cart item blocks deleting its product).
- A delete in cleanup that may find the record gone (the test deleted it itself) counts a 404 as done: `assertOkOrNotFound` ([`serviceUtils.ts`](../../src/api/services/serviceUtils.ts)).
- A record the API can't delete is left for the app's reset, and tests that make one stay out of the smoke set.

## Shared-data safety

- **Parallel tests** (`fullyParallel`, 2 workers on CI) never share mutable data: each test makes its own records and users.
- **Totals over shared data** (counts, sums) can change between two reads. Tests compare before and after, or check shapes, not exact totals.
- **Caches** can serve an old answer after a write. A test never reads a record before changing it in the same test, and reads back only records it created.
- **Seeded records can change** under the test (another visitor set a product out of stock). Tests that depend on exact values use a record of their own.
- **A data reset** deletes the records and users tests made; avoid runs that cross it (`project.beforeRun` can wait it out on CI, as SimpRight's does).
