---
title: "Pipette on the Edit form"
status: done
labels: [ready-for-agent]
created: 2026-06-24
blocked_by: ["01-pipette-add-form"]
---

# Pipette on the Edit form

## Parent

`.scratch/pipette-bg-color/prd.md`

## What to build

Bring the pipette tool to the **Edit company** form with behavior identical to the Add form.
Reuses the opt-in pick mode already added to `PixooPreview` and the pure sampling/mapping
util — this slice is the wiring into the Edit modal: the pipette button next to Match, and
handling the picked color into the edit form's `bgColor`.

A previously saved logo is served from the app's own origin, so the canvas is not tainted
and the pipette works with no proxy step.

## Acceptance criteria

- [x] A pipette icon button appears next to Match in the Edit form's Background field.
- [x] Arm → crosshair + live swatch/hex hover → click sets `bgColor` → exits, identical to
      the Add form.
- [x] Esc or re-clicking cancels without changing the color.
- [x] Picking works on a saved (same-origin) logo with no extra steps.
- [x] Background swatch, hex field, and panel preview reflect the picked color immediately.

## Blocked by

- `01-pipette-add-form` (provides `PixooPreview` pick mode + the pure util)
