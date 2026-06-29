---
title: "Pipette picks a color from a local logo (Add form)"
status: done
labels: [done]
created: 2026-06-24
blocked_by: []
---

# Pipette picks a color from a local logo (Add form)

## Parent

`.scratch/pipette-bg-color/prd.md`

## What to build

The core tracer bullet for the pipette tool, end-to-end on the **Add company** form.

A user with a local/readable logo (uploaded file, or a same-origin/CORS-friendly image)
can pick a background color by eye:

- A pipette (eyedropper) icon button sits next to the existing **Match** button in the
  Background field.
- Clicking it **arms** pick mode on the live `PixooPreview` panel: the cursor becomes a
  crosshair and a hint indicates the preview is now a pick target.
- While armed, a **live swatch + hex** of the pixel under the cursor follows the crosshair
  and updates as the cursor moves. On touch, a tap picks (no hover preview required).
- Clicking (or tapping) a pixel sets the form's background color to that pixel's color and
  **exits** pick mode. The background swatch, hex field, and panel preview update instantly.
- Pressing **Esc** or clicking the pipette button again cancels pick mode without picking.
- When not armed, the preview behaves exactly as before (passive panel preview).

`PixooPreview` gains an **opt-in** pick mode (off by default) and owns the arm/crosshair/
hover/click interaction. It emits the picked hex color to the parent. The color-correctness
logic is extracted into a **pure util** co-located with `extractBgColor`:
- a function that returns a hex string given `ImageData` + a canvas coordinate, and
- a function that maps a pointer event/offset to the intrinsic 64×64 canvas coordinate.
All Vue interaction code calls these pure functions.

## Acceptance criteria

- [x] A pipette icon button appears next to Match in the Add form's Background field.
- [x] Clicking the pipette arms pick mode: crosshair cursor + visible hint over the preview.
- [x] While armed, a live swatch + hex of the pixel under the cursor updates on cursor move.
- [x] Clicking/tapping a pixel sets `bgColor` to that pixel's color and exits pick mode.
- [x] Background swatch, hex field, and panel preview reflect the picked color immediately.
- [x] Esc or re-clicking the pipette cancels pick mode without changing the color.
- [x] When not armed, the preview is passive (no accidental picks).
- [x] Pick mode is opt-in on `PixooPreview` (off by default).
- [x] Pure util: vitest specs for color-at-coordinate (solid colors, a differing pixel,
      transparent-pixel handling consistent with `extractBgColor`) and for pointer→64×64
      coordinate mapping (corners, center, rounding, edge clamping). Modeled on
      `app/utils/letterboxRect.test.ts`. (vitest is the real gate — lint/typecheck are
      known-broken on main.)

## Blocked by

- None - can start immediately

## Comments

### 2026-06-29 — Implemented (TDD) and verified in-browser

All acceptance criteria met.

- **Pure util** `app/utils/pickColor.ts` (+ `pickColor.test.ts`, 9 specs, modeled on
  `letterboxRect.test.ts`): `hexAtCoordinate(imageData, x, y)` → lowercase `#rrggbb` or
  `null` for alpha `< 50` (threshold matches `extractBgColor`); `pointerToCanvasCoord(...)`
  → intrinsic 64×64 cell with corner/center/floor/edge-clamp coverage. Full suite: 74 passed.
- **`PixooPreview.vue`**: opt-in `armed` prop (off by default), crosshair + hint overlay,
  live swatch+hex on `pointermove`, click/tap commits via `pick`, Esc/re-click disarms via
  `update:armed`. Adds `crossOrigin='anonymous'` and a `taint` event for the later CORS issue.
- **`AddCompanyModal.vue`**: pipette icon button next to Match; wires `v-model:armed`,
  `@pick` → `bgColor`, `@taint` → disable; disarms on logo change / form reset.

Browser verification (Add modal, 4-quadrant data-URL logo): pipette next to Match ✓; arm
shows crosshair+hint ✓; hover red → live `#ff0000` ✓; click red → `bgColor=#ff0000`, exits ✓;
click blue → `#0000ff` (coordinate mapping picks the right region) ✓; re-click cancels ✓;
passive when not armed ✓.

**Bug found & fixed during verification:** Esc while armed closed the entire `UModal`
(losing the form) because the `window` keydown listener didn't stop the event reaching the
modal's own Escape-to-close handler. Fixed by listening in the capture phase and calling
`stopImmediatePropagation()`/`preventDefault()` only when armed — Esc now disarms the pipette,
and still closes the modal normally when not armed (both re-verified).

Minor follow-ups (not blocking): the hover swatch+hex chip clips at the preview's right/bottom
edge (panel `overflow-hidden`). Out of scope here: tainted-canvas disable + "Load image for
picking" proxy and the Edit form are sibling issues.
