---
title: "Same-origin image-proxy server route"
status: done
labels: [done]
created: 2026-06-24
blocked_by: []
---

# Same-origin image-proxy server route

## Parent

`.scratch/pipette-bg-color/prd.md`

## What to build

A new same-origin server route that lets the client load a cross-origin logo without
tainting the canvas. It accepts an image URL, fetches it **server-side**, and returns the
bytes with the upstream `image/*` content type so the client can build a `File` from the
response.

This is pure backend infrastructure for the "Load image for picking" escape hatch — it has
no UI in this slice but is independently verifiable via `$fetch`. Parallelizable with the
pipette UI slices.

Safety bar **matches the existing create route** (`server/api/companies/index.post.ts`,
which already does `fetch(logoUrl)`): validate the upstream response is an image and cap the
response size. No additional SSRF hardening (private-IP blocking, scheme allowlists,
timeouts) in this pass.

## Acceptance criteria

- [x] A same-origin route fetches a supplied image URL server-side and returns the bytes
      with the upstream `image/*` content type.
- [x] A non-image or failed upstream response is rejected with an appropriate error.
- [x] Response is validated as an image and size-capped, matching the create route's bar.
- [x] e2e test via `@nuxt/test-utils/e2e` `$fetch`, modeled on `test/companies.e2e.test.ts`
      (sharp-generated fixtures, isolated data dir): valid image URL returns image bytes;
      non-image upstream is rejected. (vitest is the real gate.)

## Blocked by

- None - can start immediately
