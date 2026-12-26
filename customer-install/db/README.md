# Safety Lab Aero — database install

This builds the Safety Lab Aero database on **your own** Postgres (a Supabase
project in your own account, or your own Postgres server). No data ever touches
Safety Lab's cloud.

## What you need
- A Postgres database you control. The easiest is a free/managed **Supabase**
  project in your own organization (it provides the auth + realtime the app uses).
- The database connection string (Supabase: Project Settings → Database → Connection string).

## Install
```
./apply.sh "postgresql://postgres:PASSWORD@db.YOURREF.supabase.co:5432/postgres"
```
This runs the SQL files in order:
1. `00_schema_baseline.sql` — the whole schema (tables, security rules, functions).
2. `01_..._cannot_mint_owner.sql` — membership hardening.
3. `02_drop_hardcoded_platform_admins.sql` — admin list lives in a table you own (starts EMPTY).
4. `03_collab_field_edit_locks.sql` — live co-editing locks.
5. `04_harden_api_surface.sql` — trims the exposed API surface.
6. `05_change_journal_problem_events.sql` — append-only, hash-chained change journal + problem-report event log.
7. `06_grants_lockdown.sql` — locks the function/RPC surface to the app's real client calls.
8. `07_verify_functions.sql` — server-side integrity check for the change journal / problem-report log (recomputes each record's fingerprint to catch content tampering).
9. `08_user_secrets_vault.sql`: per-user server-side secret vault (your own AI keys never sit in the browser).
10. `09_audit_writers_and_ledger_lockdown.sql`: audit writers and append-only lockdown of the ledgers.
11. `10_scheduled_chain_verification.sql`: scheduled hash-chain verification plus a trail on the break-glass path.
12. `11_truncate_grants_lockdown.sql`: takes TRUNCATE off the API roles (row security does not cover it).
13. `12_drop_dead_ai_usage.sql`: removes the retired per-user AI meter.
14. `13_chain_serialization.sql`: serializes chain writes so the hash chains cannot fork under concurrency.
15. `14_acknowledged_chain_breaks.sql`: registered, explained chain breaks.
16. `15_erasure_completeness.sql`: erasure routines cover every table that can hold project or user data.
17. `16_workspace_member_directory.sql`: the workspace member directory the reviewer picker and workflow screens read.
18. `17_auth_signup_trigger.sql`: the sign-up trigger that gives every new user their row and personal workspace (and backfills users created before it).
19. `18_verify_wrappers_match_inner.sql`: the two chain-check functions users call, re-declared to match what they return.
20. `19_realtime_private_channels.sql`: who may join and send on the live co-editing, lock and presence channels (workspace members receive; editors send edits and locks).
21. `20_access_rules_hardening.sql`: two-factor enforced by the database for accounts that have it turned on; projects cannot be moved between workspaces; reviewers can only record their own decision; sign-offs record the signer as the database knows them; chain checks report only what the caller can see.
22. `21_version_archive_prune_cheap.sql`: a project with a long save history keeps saving. Each archived version stores its item count once, so the clean-up of old versions no longer re-reads every archived copy on every save.
23. `22_self_serve_project_erasure.sql`: a project owner can erase their own project; its certificates are kept.
24. `23_workspace_audit_events.sql`: workspace membership and role changes are recorded in the audit trail.
25. `24_private_schema_usage.sql`: the signed-in roles may use the private schema, so account erasure works.
26. `25_ai_ledger_from_proxy.sql`: the AI service records each AI call in the ledger itself.
27. `26_server_admin_check.sql`: lets the server's AI service check that the person setting the server's AI key in the app is its administrator.
28. `27_connection_secret_kinds.sql`: the vault also keeps each person's Polarion and Codebeamer logins (and DOORS Next, Cameo and GENESYS, named ahead), for Safety Lab Connections; only the server's AI service reads them, to make the call.
29. `28_project_recoveries.sql`: a recovery puts back what a saved version of a project had and the project lost, on top of the project as it is now; the table holds the saved version and who approved it, and the app applies it once.
30. `29_history_keeps_fullest_versions.sql`: the project history also keeps the 10 versions holding the most data, so the fullest copies of a project are never the ones pruned.
31. `30_api_clients_and_collections.sql`: the Safety Lab API and MCP server. API clients and personal API keys (only a SHA-256 of each secret is kept, and no user of the database can read the key table), and the collections where a connected tool keeps what it sends; nothing a tool sends enters a project until an engineer accepts it in the app and signs.
32. `31_mcp_secret_kind.sql`: the vault also keeps each person's token for an MCP server Safety Lab reads from (Connections, MCP server), with the server's address and the names of the tools Safety Lab may call there; only the server's AI service reads it, to make the call.
33. `32_project_crdt_log.sql`: the live shared copy of a project is saved as a log of changes (a few KB each) instead of the whole copy every time; without this file the app keeps saving the whole copy, which a large project outgrows.
34. `33_teams_and_team_rules.sql`: teams inside a workspace, the engineers named to accept team rules, and the rules the AI's drafts follow; every change goes through a function that checks who is asking, and the history is only added to.

Run this once, on an empty database. It is a fresh-install sequence, not an upgrade script:
`00_schema_baseline.sql` fails if the tables already exist. To upgrade an existing install,
run only the numbered files you have not run yet, in order. `tests/regression_customer_kit_parity.test.js`
in the main repo checks that this list stays in step with the production migrations.

## After install
Then make yourself an administrator. First sign up in the app with that address and confirm it
from the email it sends (keep "Confirm email" switched on in your Supabase project's Auth
settings; it is on by default). Only then, in the Supabase SQL editor or psql:

```sql
insert into private.platform_admins(email) values ('you@yourcompany.com');
```

Do it in that order: the administrator role follows the address, so it must belong to an
account whose address you have confirmed yourself.
That's it for the database. Point the app and the AI proxy at it next (see the
deployment guide).
