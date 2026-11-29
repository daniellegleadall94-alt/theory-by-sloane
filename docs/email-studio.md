# Email Studio

Hepworth reference: public/portal.js email/campaign editor and email-marketing.mjs. Theory reuses its existing email workspace records, company associations, permissions and version checks; contacts come from the existing directory.

Implemented: campaign create/edit/duplicate/archive, three starter templates and saved templates, company filtering, audience directory, planning groups, planned local date/time, live sandboxed desktop/mobile HTML preview, content checklist, HTML design export, and an in-memory guest demo. Typed email records are validated on the backend. Existing generic email records are normalised on read and retained.

Not implemented: marketing subscriptions/consent imports, sender verification, SES integration, scheduled delivery worker, test sends, unsubscribe endpoints, suppression processing and live delivery reports. Planned dates and Ready status never send emails. Reports and Sending setup explain the missing connection. Existing transactional mail is not used for bulk marketing. Exported HTML is a design preview, not a production mailing with recipient-specific unsubscribe links.

Tests: tests/email-studio.test.mjs checks unsafe URL rejection, escaped exports, readiness, persisted records and cross-organisation isolation. Browser checked guest creation and saving, and desktop composer layout.
