---
title: "Disable pipette on a tainted canvas, with explanation"
status: done
labels: [ready-for-agent]
created: 2026-06-24
blocked_by: ["01-pipette-add-form"]
---

# Disable pipette on a tainted canvas, with explanation

## Parent

`.scratch/pipette-bg-color/prd.md`

## What to build

Handle the case where the logo is a cross-origin URL that the browser will not let us read
(the same wall the Match button hits today).

- Add `crossOrigin='anonymous'` to `PixooPreview`'s image load (matching `extractBgColor`),
  so logos from CORS-friendly hosts remain readable and pickable.
- `PixooPreview` detects and emits whether its canvas is readable (taint state).
- When the canvas is tainted, both the Add and Edit forms **disable** the pipette button and
  show an explanatory tooltip telling the user why and what to do.

This slice establishes the disabled state and its explanation; the escape-hatch button that
resolves it ships in a later slice.

## Acceptance criteria

- [x] `PixooPreview` loads logo images with `crossOrigin='anonymous'`.
- [x] A cross-origin URL logo served with CORS headers remains pickable.
- [x] A cross-origin URL logo without CORS headers leaves the canvas tainted; `PixooPreview`
      reports this state.
- [x] In the tainted state, the pipette button is disabled in both Add and Edit forms.
- [x] The disabled pipette shows an explanatory tooltip.
- [x] Uploaded / same-origin logos are unaffected (pipette stays enabled).

## Resolution

This slice's behavior shipped together with the pipette work in slices 01 and 02 rather than
as a separate change:

- `app/components/PixooPreview.vue` — loads logos with `img.crossOrigin = 'anonymous'`,
  probes readability in `checkTaint()` (`getImageData` in a try/catch), and emits `taint`
  with the result (commit `8604df2`).
- `app/components/AddCompanyModal.vue` / `EditCompanyModal.vue` — bind `@taint="pickTainted = $event"`,
  set `:disabled="pickTainted"` on the pipette button, and swap the `UTooltip` text to the
  cross-origin explanation when tainted (commits `8604df2`, `afe3acc`).

No automated test was added: the taint behavior is browser-integration only
(`canvas.getImageData()` throwing on a cross-origin draw) and lives inside the Vue component,
with no pure seam to exercise under the repo's `node` Vitest environment. Verified by code
review against the acceptance criteria.

## Blocked by

- `01-pipette-add-form` (provides the pipette affordance and pick mode)
