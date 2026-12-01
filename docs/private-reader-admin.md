# Private Reader administrator guide / deployment gate

Status: development branch only. Do not mark the book published or upload paid images until a protected staging Worker passes a full authenticated test. The Cloudflare dashboard cannot be configured without the account holder's sign-in. Production stays unchanged until explicit approval.

## Infrastructure

1. Keep `buildscope-private-library` private (no public URL/domain). Create D1 `buildscope-members` in the same Cloudflare account. Create separate preview bucket and D1 database. Record IDs privately; add D1 `READER_DB` and R2 `READER_BOOKS` bindings to Wrangler before deployment. `run_worker_first` includes `/members*` and `/api/members*` so static assets cannot bypass authorization. Do not set `PREVIEW_MODE=true` on a protected staging Worker because it intentionally rejects all member routes.
2. Apply `reader-migrations/0001_members.sql`, then `reader-migrations/0002_reader_catalog.sql` to the **intended** D1 database. Run `PRAGMA foreign_keys=ON`. Verify tables and existing main site routing. Migration 0002 adds a book with `published=0`.
3. Set `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` to the Cloudflare Access team domain and application audience; restrict the Access application to `/members/*` and `/api/members/*`, including asset URLs. Turn on one-time PIN and a narrow allow policy. `READER_ADMIN_EMAILS` is a comma separated list of named administrator email addresses; administrator access also requires a verified Access JWT and active reader session. Do not commit credentials or member email lists. Keep preview separate. If more than 50 users require Access, arrange pricing approval or adopt another verified email provider before rollout.
4. Bootstrap the initial administrator in D1 through Cloudflare dashboard after Access is configured, with a unique ID, verified email, active=1, `starts_at` <= now, `access_until` > now. Admin email must also be in `READER_ADMIN_EMAILS`. Use the Reader UI for subsequent records.

## Membership operations

Members visit `/members/login/` after Access email verification. Login creates a random one-hour session cookie. Each book/image request verifies Access JWT signature and claims, session, member status, expiry, email match and book entitlement. To suspend, open `/members/admin/`, click a row, clear **啟用** and save; active sessions for that member are revoked. To renew, update expiry and activate. Always check NEC-006 entitlement explicitly. Search and CSV export are limited to verified administrators; exports contain personal data, so keep them in a protected location. CSV import is not enabled yet; prepare a validated member list and enter records manually. The system does not assume Skool synchronization. Verify membership status in Skool before granting or renewing access.

## Pilot upload SOP

1. Obtain the actual ten original NEC-006 PNGs from the verified source; check sequence P01–P10, dimensions, content and rights. Never add paid pages to GitHub or `public/`.
2. After protected staging access tests pass, upload to **private** R2 as `nec-006/P01.png` … `nec-006/P10.png`, preserving exact filenames and order. The server caps each image at 8 MB when serving; compress oversized originals losslessly if needed, recording the change. Inspect every image and overlay for legibility.
3. Test anonymous, nonmember, expired and revoked access, direct image URLs, cache headers, mobile pages and admin operations in staging. Only then change `reader_books.published` to 1 in the intended environment. Add the verified URL `https://buildscope-blog.com/members/reader/nec-006/` to the Skool Classroom lesson after production approval and verification. Retain the old Skool PDF until the replacement is approved.
4. Rollback: switch `published` to 0 immediately to stop book delivery; restore the previous Worker version if needed. Keep D1 membership records and private R2 objects intact for recovery. Do not expose R2 publicly for troubleshooting.

## Known limits

Cloudflare Access free tier has 50 users; check live entitlement and pricing before enabling a larger audience. The watermark is a server-generated SVG wrapper around original PNG bytes; determined users can extract or screenshot them. It is deterrence, not DRM. D1 applies a per-member limit of 60 image requests/minute and 15 admin updates/minute; Cloudflare edge WAF and anonymous request throttling still need account configuration and live testing. CSV import needs further implementation and testing. Real Cloudflare, Access, R2 and D1 integration tests require account access. No Skool API synchronization is assumed.
