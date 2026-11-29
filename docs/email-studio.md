# Email Studio: campaign delivery

## Implemented

- Existing Theory email records, contacts, company associations, record permissions and optimistic version checks are reused.
- Sender settings are per organisation or personal workspace. Organisation-wide owners/admins manage them. A server-side allowlist binds exact sender addresses to each workspace; SES verification alone never permits another tenant to use an identity.
- Individual subscription evidence and CSV permission import (up to 1,000 rows / 1 MB) reference existing contacts. Sources and valid past dates are required; imports are atomic. Suppressions cannot be overwritten through imports or re-subscription buttons.
- Ready campaigns are reviewed against a deduplicated, authorised, active, consented audience. Approval requires the exact subject and the current campaign/audience/sender digest. Changes require another review.
- Approval persists a fixed content/sender snapshot and per-recipient queue. UTC scheduled timestamps come from the user's local-time selection. One run per campaign prevents duplicate sends; duplicate the campaign intentionally for a new mailing.
- Worker polls authenticated SES feedback before processing due recipients, rechecking sender revision, author permissions, campaign version, contact address, active status and consent. Edits or access changes cancel pending delivery. Opt-outs suppress remaining messages. Runs over 24 hours late are cancelled for review.
- Tests send only to the signed-in account's email address, with explicit confirmation and a persistent one-minute rate limit.
- Marketing sends include HTML/plain text, the workspace postal address, per-recipient signed unsubscribe links and List-Unsubscribe / List-Unsubscribe-Post headers. GET shows a confirmation form; POST unsubscribes, including one-click clients. Unsubscribe continues when sending is disabled.
- Feedback records accepted/delivered/delayed/bounced/complained/failed statuses; bounces and complaints suppress the address for that workspace. Feedback events are deduplicated and old events cannot downgrade terminal outcomes.
- Network ambiguity becomes uncertain and is never automatically retried. The UI explains that cancellation only affects queued recipients. No open/click tracking is enabled.
- Demo mode can review the controls but does not access private contacts or invoke a real sending operation.

## Operator setup required before live sending

1. Deploy Theory on a stable public HTTPS origin; set THEORY_PUBLIC_URL. Ensure /api/email/unsubscribe/* remains publicly reachable for GET and POST without authentication or a proxy JSON-only/CSRF rule. The app handles this route before authenticated API restrictions. Normal authenticated API writes still require same-origin JSON.
2. Provision Amazon SES in the chosen THEORY_EMAIL_REGION. Verify the sending domain/email (including DNS DKIM), request production access and enable sending. Configure SPF/DMARC and the mailbox that receives replies as appropriate for that domain.
3. Create an SES configuration set and an SNS event destination covering Send, Delivery, Bounce, Complaint, Reject, RenderingFailure and DeliveryDelay. Subscribe an SQS queue with SNS envelopes (raw delivery OFF). Restrict its policy to the exact SNS topic and account. No public unauthenticated feedback webhook is used.
4. Give the hosting IAM role only required SES SendEmail/GetEmailIdentity/GetAccount and SQS ReceiveMessage/DeleteMessage access for those resources. Use the AWS default credential chain. Do not put credentials in Theory records, browser storage or Git.
5. Set THEORY_EMAIL_CONFIGURATION_SET, THEORY_EMAIL_FEEDBACK_QUEUE_URL and THEORY_EMAIL_FEEDBACK_TOPIC_ARN. Generate a random 32-byte base64 THEORY_EMAIL_UNSUBSCRIBE_KEY and preserve it securely across deployments/backups. Rotation without retaining the old key would invalidate old unsubscribe links, so do not casually rotate it.
6. Set THEORY_EMAIL_ALLOWED_SENDERS to an operator-owned JSON map such as {"org:<id>":["news@example.com"]} or {"user:<id>":["news@example.com"]}. Approve identity ownership and workspace association before adding entries.
7. In Email Studio > Sending setup, save the sender name/email, reply address and postal address. Verify sender: the backend checks SES identity verification, production access and account sending status. Set THEORY_EMAIL_ENABLED=true on the host and restart. Use an always-on server; a laptop preview is not a reliable production scheduler.
8. Import contacts through Contacts & suppliers; import or record permission evidence in Audience. Permission CSV columns: email,status,consent_source,consent_date. Recognised statuses: subscribed,unsubscribed,bounced,complained. Import suppression history before approving campaigns.
9. Save a campaign, send a test, set it Ready, review the recipient count and confirm the exact subject. Check Reports and exercise unsubscribe before the first real mailing.

## Verification and limits

Automated tests mock SES/SQS; they never contact actual recipients. They cover approval, no-consent rejection, deduplication, workspace isolation, company audiences, unsafe sender reuse, immutable version checks, cancellation, suppressions, unsubscribe GET/POST, event ordering, feedback outages, ambiguous responses, CSV atomicity and test-address restrictions. Existing workspace tests cover role permissions.

No real provider credentials or public domain were configured in this implementation session. A live SES delivery/feedback and DNS verification check remains an operator activation step. Accepted is provider acceptance, delivered is recipient-server acceptance, not proof of inbox placement. Sending currently processes at most ten recipients per ten-second cycle, with no automatic retries of failed or uncertain deliveries. Resubscription of suppressed addresses is intentionally not offered without a separate verified re-permission workflow. Reports remain available while their campaign record remains accessible; archive campaigns rather than deleting them.

Official references:
- https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html
- https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_GetEmailIdentity.html
- https://docs.aws.amazon.com/ses/latest/dg/sending-email-subscription-management.html
