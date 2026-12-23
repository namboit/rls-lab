# rls-lab

[![test](https://github.com/namboit/rls-lab/actions/workflows/test.yml/badge.svg)](https://github.com/namboit/rls-lab/actions/workflows/test.yml)

Five ways a Supabase app can let one customer reach another customer's data, each with a test that proves the leak and a fix that closes it.

The setup is always the same: Alice belongs to org 1, Bob belongs to org 2, and Alice tries to reach Bob's projects.

| Case | The mistake | The fix |
|---|---|---|
| [1](cases/1-rls-not-enabled) | A policy exists, but row-level security was never enabled on the table | Enable it |
| [2](cases/2-insert-any-tenant) | The insert policy checks that you are signed in, not which org you belong to | Check membership |
| [3](cases/3-view-bypasses-rls) | A view runs with its owner's rights and skips the policies | `security_invoker = true` |
| [4](cases/4-definer-function) | A `security definer` function trusts the org id it is given | `security invoker` |
| [5](cases/5-user-metadata) | The policy trusts `user_metadata`, which users can edit themselves | Look up membership in a table |

## Run it

```
npm install
npm test
```

You need Node 20 or later. There is no database to set up: the tests run real Postgres in memory with [PGlite](https://pglite.dev).

Each case has a `broken.sql` and a `fixed.sql`. The tests check that Alice gets through the broken one, that the fixed one stops her, and that she can still use her own data.

## Checked against a real Supabase

`npm test` uses a small imitation of Supabase ([stand-in.sql](stand-in.sql)) so it runs anywhere. [GitHub Actions](.github/workflows/test.yml) also starts a real local Supabase and runs [supabase.check.js](supabase.check.js), which signs Alice up and attacks every case through the public API with her own token. For case 5 she edits her own metadata first, as any user can.

## Limits

These are five common mistakes, not a full audit.

## Further reading

- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
