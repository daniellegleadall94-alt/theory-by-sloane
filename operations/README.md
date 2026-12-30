# Development, staging and owner-approved releases

Work on `development` or `codex/*`. Push completed work there and verify the remote commit. Saving to GitHub does not authorize a production deployment. Do not push a branch watched by a live host, merge to a live branch, publish an existing live Site, change live payment callbacks, copy customer data, or migrate the live database without the owner's approval for that exact release.

## Isolated test environment

Use a new database/bucket/data directory, synthetic fixtures, unique test administrator credentials, Stripe sandbox keys and separate webhook/OAuth callbacks. Capture email/SMS; disable social publishing, background production jobs and production backup ingestion. Never copy runtime environment files, encrypted customer archives, production photos, personal novels, contacts or authentication tokens from the live service into staging. A private preview containing migrated content is a migration rehearsal, not a general test environment.

`staging-preflight.mjs` rejects live Stripe keys, known production-capable delivery/backup credentials, unsafe labels and unapproved origins. It is a configuration check, not a network firewall. Host access controls and runtime outbound restrictions must also be set; an unconnected stage must fail closed instead of falling back to production.

The repository CI has no production secrets or deployment step. It runs guard tests, stages the declared synthetic environment, then runs source checks/builds in a clean runner. A successful run is evidence for a release candidate, not permission to publish it.

## Approval before live

1. Open the staging version and review the exact candidate commit and passing checks.
2. Record the owner’s explicit approval for the application, commit, target and any database migration. An earlier approval does not approve later commits.
3. Use the hosting dashboard's manual release control while automatic production deployment is disabled. The owner retains production access; routine Codex credentials should reach staging only.
4. Deploy that tested version, preserving live customer databases/uploads/subscriptions. Verify health/login, then an authorized payment check where relevant. Keep rollback code and the last verified data backup.

GitHub's native reviewer gate is enabled where supported. The current GitHub plan rejects required reviewers for private repositories. Their `production` environment must not be treated as approval-protected until the host/manual gate is verified. Never make a private repository public to gain this feature. Keep live deployment credentials out of repository-wide secrets and out of build jobs.

The checked-in policy records which controls remain pending. Creating a development branch or staging environment does not create a running staging server. `hostVerified` must stay false until the actual hosting configuration, independent data store, payment sandbox, delivery capture and manual production release have been tested.
