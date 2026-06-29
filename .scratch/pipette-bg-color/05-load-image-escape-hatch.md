---
title: "\"Load image for picking\" escape hatch"
status: done
labels: [done]
created: 2026-06-24
blocked_by: ["03-disable-pipette-tainted-canvas", "04-image-proxy-route"]
---

# "Load image for picking" escape hatch

## Parent

`.scratch/pipette-bg-color/prd.md`

## What to build

Give the user a one-click way out of the tainted-canvas dead end. When the pipette is
disabled because a cross-origin URL logo cannot be read, both forms show a **"Load image for
picking"** button.

Clicking it:
- fetches the logo URL through the same-origin image-proxy route,
- wraps the returned bytes as an uploaded `File` in the form, and
- switches the logo source to the **Upload** tab.

The canvas is no longer tainted, so the **pipette and Match both work**, and the now-local
file persists on save through the existing upload path. No manual download/re-upload needed.

Each modal owns its own form/upload state, so the pull-into-upload wiring lives in the
modals (Add and Edit), sharing a small helper.

## Acceptance criteria

- [x] In the tainted state, both Add and Edit forms show a "Load image for picking" button.
- [x] Clicking it fetches the URL via the image-proxy route and turns it into an uploaded
      `File` in the form.
- [x] The logo source switches to the Upload tab and the preview re-renders from the local
      file.
- [x] After loading, the pipette is enabled and picking works.
- [x] After loading, the Match button also works again.
- [x] The loaded file persists on save via the existing upload path.

## Blocked by

- `03-disable-pipette-tainted-canvas` (provides the disabled state + button host)
- `04-image-proxy-route` (provides the proxy endpoint)
