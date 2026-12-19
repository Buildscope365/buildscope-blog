# Private Reader infrastructure (not deployed)

Create a private R2 bucket `buildscope-private-library` with public development URL and public custom domains disabled. Create D1 database `buildscope-members`. Apply `reader-migrations/0001_members.sql` after review. Bind as `READER_BOOKS` and `READER_DB` respectively; use separate preview resources. Do not commit account credentials, member lists, or paid assets.

Evaluate Cloudflare Access email one-time PIN for `/members/*` and `/api/members/*`. Before integration, verify Access JWT signature against the configured team JWKS, issuer, audience, expiry and verified email; never trust an email header alone. Map verified email to active D1 membership and issue a random revocable session with Secure, HttpOnly, SameSite=Lax, Path=/ cookie. Recheck membership on each image request. Access authentication alone is not paid membership authorization. Keep the existing CMS login separate.

Release gates: wire Worker-first protected routes; ensure missing bindings fail closed; test anonymous, expired, revoked, nonmember, invalid JWT, direct asset URL and cache isolation; verify existing site build and routes; confirm preview does not use production content. Upload paid assets only after protection passes. No merge or production deployment until reviewed. No claim of screenshot prevention.
