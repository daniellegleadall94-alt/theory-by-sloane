

## Owner-required staging and live release workflow

The owner requires changes to be built and reviewed in an isolated synthetic-data test environment, with their explicit approval for the exact commit before anything is released to production. This supersedes earlier automatic-publishing directions.

- Work and back up completed commits on the development branch or codex/*; verify the remote SHA. Do not push or merge a host-watched live branch (including author-website staging/railway) as a routine backup.
- Never call live Sites publication, host redeploy, live database migration or live payment configuration without release-specific owner approval. A source backup is not approval.
- Preserve the Sites source sync, audience and D1/R2 bindings. Private staging has its own project identity, database/bucket, test accounts and sandbox callbacks. Do not overwrite or repurpose the original Site.
- No real customer data, photographs, novels, payment links, contact exports or production secrets in staging. Capture email/SMS and disable social publishing and production background jobs. No fallback to a live backend.
- Read operations/README.md and operations/policy.json. Host verification and private-repository approval gates are pending where that policy says so; do not describe them as enforced. Stop before a live release and present the tested SHA, staging URL, results, data impact and rollback for the owner’s approval.
- Preserve unrelated work and do not change another active checkout’s branch.
