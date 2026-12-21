# Brand and content guide

## Name and descriptors

The formal product name is **Print-cess by Club Paradiso**. Use the full name in screen titles,
metadata, README-level descriptions, installers, and first mention. “Print-cess” is acceptable in
compact repeated UI after the full-name context is visible.

- English descriptor: **Secure self-service document printing**
- Korean descriptor: **휴대전화에서 보내고 바로 출력하는 안전한 셀프 인쇄**
- Windows display name: **Print-cess Kiosk**

Do not imply a relationship with the unrelated “Printess” service. Club Paradiso is the parent brand.
No prior parent brand or repository name may remain in content or metadata.

## Visual language

A visitor should recognise the paper they are about to collect. The printer mark feeds in a
sheet with a folded corner. That corner reappears on the large sheet carrying the QR code
and on the film in the introduction. Reserve it for large surfaces with space around the
content. Keep it away from QR modules, faces, text, and interactive controls.

Use one clear headline, numbered instructions and fine rules. In the file picker the whole
row is a target. A printed photo or folder shows where tapping will take the visitor. Keep
labels legible even with the illustration hidden.

### Palette

The palette is built around one colour, Print-cess Crimson. Five brand colours, each with one job:

| Name       | Value     | Job                                                            |
| ---------- | --------- | -------------------------------------------------------------- |
| Crimson    | `#d33320` | The one primary action per screen, work in progress, the mark  |
| Warm Ink   | `#191a18` | Headings and strong text, QR modules, the camera viewfinder    |
| Warm Paper | `#f6f6f2` | Page background everywhere                                     |
| Soft Blush | `#ffe5dc` | Selected and informational surfaces                            |
| Sage       | `#6a9a5b` | Success and "safe" only: printed, saved, deleted, ready to use |

Sage is 3.3:1 on white, so it is a fill and an accent and never the colour of text; success text
uses its deeper step `#3f6b38` (6.2:1). Success is never the colour of a primary button. Amber is
reserved for "look twice" (a lost connection, a limited browser). Errors and destructive actions use
a deep wine (`#8e1f3c`), darker than the brand and only ever as an outlined control, so a delete
never looks like the screen's primary action. Nothing else gets a colour.

### Tokens

`packages/ui/src/styles.css` is the single source. It has two layers: the palette
(`--pc-crimson-600`, `--pc-ink-900`, …) and a semantic layer that components read. Components and
app styles use only the semantic layer, never a raw hue or hex:

| Group   | Tokens                                                                                                                                                     |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surface | `--pc-background`, `--pc-surface`, `--pc-surface-raised`, `--pc-surface-sunken`, `--pc-surface-brand`, `--pc-surface-brand-subtle`, `--pc-surface-inverse` |
| Text    | `--pc-text-primary`, `--pc-text-secondary`, `--pc-text-muted`, `--pc-text-brand`, `--pc-text-on-brand`, `--pc-text-on-inverse`                             |
| Line    | `--pc-border`, `--pc-border-strong`                                                                                                                        |
| Action  | `--pc-brand`, `--pc-brand-hover`, `--pc-brand-active`, `--pc-selected`, `--pc-disabled-*`                                                                  |
| State   | `--pc-success*`, `--pc-warning*`, `--pc-destructive*`, `--pc-upload-active`, `--pc-transfer-active`, `--pc-printing`, `--pc-completed`                     |
| Focus   | `--pc-focus-ring` (crimson, 3px, 3px offset), `--pc-focus-ring-on-inverse`                                                                                 |
| Shape   | `--pc-radius-sm` 10, `-md` 14, `-lg` 20, `-xl` 28, `-pill`                                                                                                 |
| Depth   | `--pc-shadow-sm`, `--pc-shadow-md`, `--pc-shadow-lg`, `--pc-scrim`                                                                                         |
| Type    | `--pc-font-sans`, `--pc-font-mono`, `--pc-text-display` … `--pc-text-helper`                                                                               |
| Motion  | `--pc-ease-out`, `--pc-duration-fast` / `-base` / `-slow`                                                                                                  |

Check WCAG AA contrast when changing the palette. QR codes use the same ink on white in
`apps/web/src/lib/qr-style.ts`. The Windows client uses the equivalent resource brushes
in `apps/kiosk/Paradiso.PrintCess.Kiosk/App.xaml`.

Keep buttons and notices flat. Use the radius scale for controls and reserve shadows for
overlays. Status icons and text should convey state together.

The product is light-only by decision, not omission: the kiosk is a controlled public display,
managed workstations run fixed themes, and the phone visit is a few minutes in a lit office. The
camera viewfinder is the one dark surface. A dark theme, if the phone flow ever earns one, is a
redefinition of the semantic layer and nothing else.

### Type

The web client serves Pretendard Variable in dynamic subsets from its own origin.
`--pc-font-sans` includes platform fallbacks for other scripts. Pathway Extreme is reserved
for the wordmark. Body copy is 18 px at 1.55 line height. Break Korean between words
(`word-break: keep-all`). Use tabular figures for changing timers and pairing digits.

Primary controls are at least 64 px high and focus indication is obvious. Color never carries
meaning alone. Test contrast in every state.

### Components

`packages/ui` carries only what the screens use: `Wordmark` and `PrintcessMark`, `PrimaryButton`,
`SecondaryButton`, `TertiaryButton`, `DestructiveButton`, `ProgressSteps` (a segmented bar, optionally naming each step),
`StatusIcon` (info, success, warning, error), `RouteGlyph` (where a file goes: two objects and the
path between them), `ScanFrame` (the four corners on the Beacon and transfer QR codes),
`HandoffIllustration` and `ScreenShell`. Use Lucide for controls and the two-colour
`PaperArt` drawings for photo selection, file selection and scanning.

## Wordmark and icon

A single ink wordmark sits beside the red printer. Keep the hyphen and the word on one
line. On phones, stack the Club Paradiso endorsement below the wordmark. The accessible
name is “Print-cess by Club Paradiso”. The illustration is decorative.

Keep these versions of the mark in sync.

- `packages/ui/src/index.tsx` renders the inline web mark.
- `apps/web/src/app/icon.svg` supplies the favicon.
- `docs/assets/print-cess-mark.svg` supplies the documentation mark.
- `apps/kiosk/Paradiso.PrintCess.Kiosk/MainWindow.xaml` draws the same paths in WPF.

### The Beacon

The Beacon is the wayfinding tile: the mark on a white sheet inside a solid Crimson rounded
square, wrapped in white scan-frame corners (`Beacon` in `packages/ui`). It appears on the home
page's Print section and above the shared display’s QR code, so a visitor can match one to the
other. Keep it flat (no gradient, shadow or motion), keep it clear of the QR code and its quiet
zone, and never let it carry meaning alone: the words beside it say the same thing and it is
hidden from assistive technology. See `PRINT_FIRST_ENTRY.md`.

There is deliberately no web app manifest or
home-screen icon: a visit is meant to end with the browser's site data cleared, and an installed
app would work against that.

Do not use the logo of any public agency, airline, or travel service without written permission.

## Layout and motion

- One screen, one clear decision; no more than two primary/secondary actions.
- Generous whitespace, short sentences, visible progress, and paired icon/text labels.
- A help control stays in the phone header on every step. It explains the current screen in the
  chosen language, can be read aloud, and never counts against the two-action limit.
- Kiosk QR and collection direction are the dominant elements at their respective stages.
- Avoid carousels, promotional panels, ornamental mascots, and marketing landing-page patterns.
- Honor `prefers-reduced-motion`. Animation explains state only and must not delay an action.

## Government neutrality

It is acceptable to describe the intended installation location factually in internal deployment
documentation. Public UI must not claim “official government service,” “Ministry service,”
certification, endorsement, or legal authority unless separately approved. Avoid seals, flags,
official-looking crests, government color imitation, and agency domain styling.

## Voice

Use direct, respectful, plain language. Say what happened and provide exactly one safe next action.
Do not blame the visitor, expose implementation detail, or promise more privacy than the system can
technically establish.

Write for a visitor who has never used a kiosk, may read slowly, and is standing in a queue. One
idea per sentence, one action per line, everyday words instead of product vocabulary. Say “the big
screen” rather than “the kiosk” (in Korean, 큰 화면 or Print-cess 화면, not 키오스크, except in installer and administrator surfaces), “locked” rather than “encrypted”, and name the button the visitor
must press using the exact words printed on it.

Preferred:

- “This PDF has a password. Open it on your phone and take a screenshot of the pages you need.”
- “You can print PDF, JPG and PNG only. Save your page as a PDF, or take a clear screenshot.”
- “Printing service is temporarily unavailable. Error code: P-01. Your uploaded file has been
  deleted.”

Avoid:

- “Fatal error,” raw provider responses, stack traces, paths, or retry loops.
- “Ask an employee for help” as the default or only failure action. It may appear as a closing
  line in the help sheet, after the screen has already given a concrete next step.
- Requests that staff log in to KakaoTalk/email, enter a password, or search the visitor's phone.
- “Completely erased everywhere” or “the server can never see anything.”
- Referring to a control by its color, position alone, or an English product term the visitor has
  no reason to know.

When the visitor has no document, explain that the service cannot search, buy, or issue it and give
one action: contact the reservation holder, airline, or travel agency.

## Translation

All copy lives in `packages/i18n` with English fallback, and English is the source of truth: a
locale that is missing a key fails the build. Supported locales are English, Korean, Simplified
Chinese, Bahasa Indonesia, Filipino, Vietnamese, Thai, Nepali, Khmer, Arabic, Russian, Mongolian,
and Ukrainian. No locale may keep its wording in a separate override layer; every language is
edited and reviewed in the same table so a change to one is visible against all the others.

Machine translation is a development placeholder only. Native-speaker review must cover accuracy,
politeness, line-breaking, screen-reader output, error instructions, the plain-
language help sheet, and privacy/security meaning before Production.

The shared kiosk display keeps Korean and English on screen permanently and rotates the single
scan instruction through the remaining eleven languages, so the display stays readable while every
supported visitor still sees their own language.
