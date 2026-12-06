# Security policy

## Intended deployment

This app is designed to run on a **trusted local network**, next to the Pixoo64
it controls. By design it has:

- **No authentication.** Anyone who can reach the web UI or its API can show
  images on the display, change brightness, and add, edit or delete companies.
- **Server-side fetching of user-supplied URLs.** Importing a logo by URL and the
  image proxy (`/api/image-proxy`) make the server fetch whatever URL they are
  given. Responses must be images and are capped at 10 MB, but requests to
  private or internal addresses are not blocked.

**Do not expose it to the internet.** If you need remote access, put it behind a
VPN or an authenticating reverse proxy.

Reports that only restate these design choices are out of scope. Hardening them
(an optional login, blocking private address ranges) is welcome as a regular
feature request or pull request.

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Report them
privately via [GitHub's private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
on this repository (Security tab → "Report a vulnerability").

This is a hobby project maintained in spare time, so there is no guaranteed
response time, but reports will be looked at.
