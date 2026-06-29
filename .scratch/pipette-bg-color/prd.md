---
title: Pipette tool for background color picking
status: ready-for-agent
labels: [ready-for-agent]
created: 2026-06-24
---

# Pipette tool for background color picking

## Problem Statement

When adding or editing a company, the user sets a background color for the 64×64
Pixoo panel behind the logo. Today they have three ways to set it: the native
color input, a hex field, a row of presets, and the **Match** button — which
auto-averages the logo's four corners to guess a background.

Match is a single best-guess. It often picks the wrong color: the user frequently
wants a *specific* color taken from somewhere inside the logo (a brand accent, a
particular swatch) rather than the averaged corners. There is currently no way to
say "use *that* color, the one right there in the logo."

## Solution

Add a **pipette** (eyedropper) tool next to Match in the Background field on both
the Add and Edit company forms. The user arms the pipette, moves over the live
panel preview, sees a live swatch + hex of the pixel under the cursor, and clicks
to set that exact pixel's color as the background. It complements Match: Match for
a one-click guess, the pipette for precise manual picking.

Because the preview canvas is tainted when the logo is a cross-origin URL (the same
wall Match hits today), the pipette is disabled in that case with an explanation,
and an escape-hatch button pulls the image into the form via a same-origin proxy so
picking — and Match — start working.

## User Stories

1. As a user adding a company, I want to pick a background color directly from a
   pixel in the logo preview, so that the panel background matches a specific color
   in the brand mark rather than an averaged guess.
2. As a user, I want a pipette button next to the Match button, so that I can choose
   between an automatic guess and precise manual picking without leaving the form.
3. As a user, I want to arm the pipette explicitly before picking, so that I do not
   change the background by accidentally clicking the preview.
4. As a user, I want the cursor to become a crosshair and a hint to appear once the
   pipette is armed, so that I know the preview is now a pick target.
5. As a user, I want a live swatch and hex value of the pixel under my cursor while
   the pipette is armed, so that I can see exactly what I will get before I commit.
6. As a user, I want clicking a pixel to immediately set the background color and exit
   pick mode, so that picking is a single deliberate action.
7. As a user, I want to cancel pick mode with Esc or by clicking the pipette button
   again, so that I can back out without picking.
8. As a user, I want the background swatch, hex field, and panel preview to update to
   the picked color instantly, so that I get immediate confirmation of my pick.
9. As a user editing an existing company whose logo is already stored, I want the
   pipette to work without any extra steps, so that re-picking a color is frictionless.
10. As a user whose logo is a cross-origin URL that cannot be read, I want the pipette
    to be clearly disabled with an explanation, so that I understand why I cannot pick
    and what to do about it.
11. As a user in that disabled state, I want a one-click button that loads the image
    into the form so I can pick from it, so that I do not have to manually download and
    re-upload the file.
12. As a user, I want that "load image for picking" action to also re-enable Match,
    so that both color tools work once the image is local.
13. As a user on any modern browser, I want the pipette to work the same way, so that I
    am not blocked by my browser choice.
14. As a user on a touch device, I want tapping a pixel to pick it, so that the tool is
    usable without a hover cursor.
15. As a user, I want the same pipette experience on both the Add and Edit forms, so that
    the behavior is consistent wherever I set a background color.
16. As a user, I want the preview to keep behaving as a passive panel preview when the
    pipette is not armed, so that the feature does not change everyday form behavior.

## Implementation Decisions

### Sampling mechanism
- The pipette samples by **clicking a pixel inside the existing `PixooPreview` 64×64
  canvas** and reading `getImageData` at the mapped coordinate. It does **not** use the
  native browser `EyeDropper` API (Chromium-only) — canvas-click works in all browsers
  and samples the real composited logo pixels.
- A click is mapped from CSS/display coordinates to the canvas's intrinsic 64×64 grid.
  Picking anywhere is allowed; clicking the flat background region simply returns the
  current background color (harmless).

### Where the logic lives
- `PixooPreview` already owns the canvas and is used **only** by the Add and Edit company
  modals, so it gains an **opt-in pick mode**. It exposes:
  - an input flag to enable pick interactivity (off by default — preview stays passive),
  - an event emitting the **picked hex color**,
  - an event emitting **taint state** (whether the canvas is readable), so the parent can
    enable/disable the pipette affordance.
- `PixooPreview` arms/disarms internally: on arm it shows a crosshair cursor and the live
  hover swatch + hex following the cursor; a click commits and disarms; Esc disarms.
- The **color-correctness logic is extracted into a pure util** (co-located with the
  existing `extractBgColor`): given `ImageData` + a canvas coordinate it returns a hex
  string, plus a function mapping a pointer event/offset to the 64×64 canvas coordinate.
  All Vue interaction code calls these pure functions.

### CORS / tainted canvas
- `PixooPreview`'s image load gains `crossOrigin = 'anonymous'` (matching `extractBgColor`),
  so logos served from CORS-friendly hosts remain readable and pickable.
- When the canvas is tainted (cross-origin URL logo without CORS headers), reading pixels
  throws; the component reports the tainted state. In that case the pipette button is
  **disabled with an explanatory tooltip**, and the parent form shows a **"Load image for
  picking"** button.

### Escape hatch: load image for picking
- "Load image for picking" fetches the logo URL through a **new same-origin image-proxy
  server route**, wraps the returned bytes as an uploaded `File` in the form, and switches
  the logo source to the **Upload** tab.
- Result: the canvas is no longer tainted, so **both the pipette and Match work**, and the
  now-local file persists on save through the existing upload path.
- Each modal owns its own form/upload state, so the pull-into-upload wiring lives in the
  modals (Add and Edit) sharing a small helper; `PixooPreview` stays presentation +
  pick-interaction only.

### Image-proxy server route
- A new server route accepts an image URL, fetches it server-side, and returns the bytes
  with the upstream `image/*` content type so the client can build a `File`.
- Safety bar **matches the existing create route** (`server/api/companies/index.post.ts`,
  which already does `fetch(logoUrl)`): validate the response is an image, cap the response
  size. No additional SSRF hardening (private-IP blocking, scheme allowlists) in this pass.

### Affordance / placement
- The pipette is an icon button (eyedropper/pipette icon) placed **next to the existing
  Match button** in the Background field, in both modals.
- Identical behavior in Add and Edit. Note: in Edit, a previously saved logo is served from
  the app's own origin, so it is not tainted and the pipette works with no proxy step.

## Testing Decisions

A good test here asserts **external behavior through a stable seam**, not Vue internals or
DOM event plumbing. The repo has no component/DOM tests, and we deliberately do not add a
brittle one for arming/crosshair/hover — that glue calls pure functions which are the real
units under test.

Two seams, each at the highest point:

1. **Pure pixel-sampling util (client).** Vitest unit tests, co-located with and modeled on
   `app/utils/letterboxRect.test.ts`:
   - color-at-coordinate returns the expected hex for known `ImageData` (solid colors, a
     pixel differing from its neighbors, transparent pixel handling consistent with
     `extractBgColor`).
   - the pointer→canvas-coordinate mapping converts display offsets into the correct 64×64
     grid cell (corners, center, rounding, clamping at edges).
   - Opportunistically add the currently-missing tests for `extractBgColor`'s pure parts if
     they share the module.

2. **Image-proxy route (server).** e2e test via `@nuxt/test-utils/e2e` `$fetch`, modeled on
   `test/companies.e2e.test.ts` (which generates fixtures with `sharp` and isolates the data
   dir): a valid image URL returns bytes with an `image/*` content type; a non-image / failed
   upstream is rejected. Reuse the e2e harness's existing fixture/setup patterns.

## Out of Scope

- The native browser `EyeDropper` API and any screen-wide (outside-the-preview) picking.
- A magnified loupe / zoomed pixel-grid overlay — the live swatch + hex is the only hover aid.
- Reworking the existing **Match** button beyond it incidentally working again after
  "load image for picking" un-taints the canvas.
- Additional SSRF hardening of server-side URL fetching (private-IP blocking, scheme
  allowlists, timeouts) — proxy matches the existing create-route bar only.
- Automated DOM/component tests for arming, crosshair, and hover interaction.

## Further Notes

- The same CORS wall is why Match shows "CORS blocks URL analysis — try uploading the file
  instead" today; "Load image for picking" automates exactly that workaround for both tools.
- `PixooPreview` is shared by the two modals only, so adding opt-in pick mode there is the
  lowest-duplication home for the interaction; keep it off by default so the preview stays
  passive wherever pick mode is not requested.
- Repo gate: `bun run lint`/`typecheck` are known-broken on main — **vitest is the real
  gate**. Run the new specs with vitest.
