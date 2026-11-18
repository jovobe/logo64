# Pixoo Logo

A web app for keeping a library of company logos and showing them on a Pixoo64 pixel display on the local network.

## Language

**Company**:
An entry in the library: a name, a Logo, and the display settings used when it is shown.
_Avoid_: Logo (for the whole entry), brand, entry

**Logo**:
The Company's image, rendered to the 64×64 panel with its Background and Border.
_Avoid_: Picture, icon

**Brightness**:
The device's backlight level while a Company is shown, 1–100. A property of the display, never of the Logo's pixels.
_Avoid_: Dimming, opacity, intensity

**Show**:
Putting a Company on the device: apply its Brightness, then draw its Logo.
_Avoid_: Push, send, display (as a verb)

**Clear**:
Returning the device to its clock face.
_Avoid_: Reset, turn off

**Clock Brightness**:
The app-wide backlight level applied when the display is Cleared.
_Avoid_: Default brightness, idle brightness

**On Display**:
What the app last put on the device: a Company, the clock, a Try, or unknown. A Try also remembers what was On Display before it began, so cancelling it can return there. It reflects only what this app sent, not changes made from elsewhere.
_Avoid_: Current logo, active company

**Try**:
Showing an unsaved draft of a Company from the Add or Edit form, without saving it.
_Avoid_: Preview (that is the in-browser panel), test
