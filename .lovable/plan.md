# Altairagency24 migration plan

## Scope
Rebuild the uploaded Altairagency24 project as the working Lovable app, preserving its public website, quote intake, partner program, partner dashboard, admin dashboard, portfolio management, and supplied brand assets.

## Build
- Replace the template home page with the public agency website and add portfolio, contact, partner-program, sign-in, partner-dashboard, and admin pages.
- Preserve the source's contact links, portfolio exclusions, 13 supplied project listings, R1,700 partner-only package price, 60-day referral tracking, manual partner approval, and server-calculated R50/R100 commission rules.
- Use Lovable Cloud for stored app data and email/password authentication. Keep roles in a protected separate table, enforce server/database access rules, and use Cloud storage for administrator-managed portfolio thumbnails.
- Keep the existing source deployment/domain unchanged until the user accepts cutover.

## Verification and handoff
Verify public browsing, quote submission, referral behavior, protected partner/admin screens, the commission workflow, and representative database reads/writes. The archive has no existing user, partner, lead, conversion, or uploaded-thumbnail export; mark those as pending and request sanitized CSV/JSON exports after the preview.

## Technical details
Use TanStack Start file-based routes and server functions, generated Cloud clients, RLS grants/policies, database functions for sensitive commission/referral operations, semantic design tokens, and route-specific metadata. Do not copy the source Worker runtime or credentials.
