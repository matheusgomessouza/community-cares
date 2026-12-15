# Community Cares mobile — design

This file is the visual source of truth for the mobile app. It applies the
Community Cares design system to React Native. The source design is the page
"05 Mobile app" in `community-cares.pen`; the foundations are on the page
"01 Foundations" of the same file. If this file and the `.pen` disagree, the
`.pen` wins, and this file must be corrected in the same pull request.

## Identity and tone

- Product line: "Building communities that care." / "Construindo comunidades
  que acolhem."
- Warm and dignified. Never show pity, hunger or people in distress.
- Practical. Short sentences, common words, one action per area.
- Hopeful. Show what works and the next step.

## Language

- The app is bilingual: English (`en`) and Brazilian Portuguese (`pt-BR`). The
  app follows the device language and falls back to English.
- Every user-facing string lives in a message file. No string is hard-coded in
  a screen.
- Write `pt-BR` first. The English text must not be longer than the Portuguese
  text, because the layout is drawn for Portuguese.
- Dates and numbers use the device locale.

## Color tokens

All colors come from `src/theme/tokens.ts`. A screen never uses a hex value.

| Token | Value | Use |
|---|---|---|
| `surface.canvas` | `#FAF7F4` | Page background (profile, FAQ) |
| `surface.raised` | `#FFFFFF` | Cards, sheets, top bar |
| `surface.sunken` | `#F2EDE8` | Support blocks, disabled fill |
| `surface.brandTint` | `#FFF7F0` | Sign-in background, avatar, type badge |
| `surface.inverse` | `#1A1512` | Dark band |
| `border.default` | `#E4DCD4` | Card borders, dividers |
| `border.strong` | `#8C7F73` | Secondary button and input borders (3.89:1) |
| `border.focus` | `#C2410C` | Focus ring |
| `text.primary` | `#1A1512` | Titles and body (18.10:1) |
| `text.secondary` | `#756A5E` | Supporting text (5.28:1) |
| `text.disabled` | `#AD9F92` | Disabled labels only |
| `text.onAction` | `#FFFFFF` | Text on `action.default` (5.18:1) |
| `action.default` | `#C2410C` | Primary buttons, links, pins |
| `action.pressed` | `#7C2D12` | Pressed primary button |
| `action.subtle` | `#FEEBD9` | Chip background |
| `brand.500` | `#EB841A` | Logo mark only. Never text, never a button fill. |
| `status.success` | `#15803D` / subtle `#ECFDF3` / on-subtle `#166534` | Success |
| `status.warning` | `#B45309` / subtle `#FFFBEB` / on-subtle `#92400E` | Warnings, missing location |
| `status.danger` | `#B91C1C` / subtle `#FEF2F2` / on-subtle `#991B1B` | Errors |
| `status.info` | `#1D4ED8` / subtle `#EFF6FF` / on-subtle `#1E40AF` | Information |

The full brand and neutral scales (50 to 900) are in the token file. The old
colors `#C76E16`, `#EB841A` as text, `#FFF8F0`, `#EBCFB2`, `#9F9B9B` and `#333`
are removed: they fail contrast or do not belong to the system.

Overlays: dialog scrim `#1C191799`, sheet scrim `#1C191766`, status bar scrim
on the map `#FFFFFFCC`.

## Typography

- **Shrikhand:** the logo and at most 1 hero heading per screen (the sign-in
  headline). Never on labels, buttons or body text.
- **Montserrat:** everything else.

| Token | Size | Use |
|---|---|---|
| `display` | 26 | Sign-in headline (Shrikhand) |
| `h3` | 20 | Sheet and dialog titles, profile name |
| `h4` | 18 | Screen header title |
| `body` | 16 | Body text, card question, section title |
| `small` | 14 | Answers, labels, buttons |
| `caption` | 12 | Meta text, badges, legal line |

Weights: 400 regular, 600 semibold for buttons and labels, 700 bold for titles.
All text must scale with the system font size. Do not set `allowFontScaling`
to false. Layouts must still work at 200 % text size.

## Spacing, radius and motion

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Screen side padding: 16 on the map, 24 on content screens.
- Radius: `sm` 8, `md` 12 (buttons, inputs, alerts), `lg` 16 (cards, dialogs),
  `xl` 24 (sign-in hero map), `full` (avatar, top bar, round buttons).
- Motion: 120 ms fast, 180 ms base, 280 ms slow, easing
  `cubic-bezier(0.2, 0, 0, 1)`. Respect the system "reduce motion" setting.

## Icons

- Lucide icons (`lucide-react-native`), stroke style, 22 px in icon buttons,
  20 px in section titles and filter rows, 18 px in pins, 28 px in achievements.
- Lucide has no brand logos. The GitHub mark uses FontAwesome from
  `@expo/vector-icons`; the Google mark (when Google sign-in exists) is the letter "G".
- Location types: community kitchen `utensils-crossed`, solidarity kitchen
  `hand-heart`, shelter `house`, hospital `cross`.
- An icon that is the only content of a control has an accessibility label.

## Components

| Component | Spec |
|---|---|
| Primary button | Fill `action.default`, label `text.onAction` 14/600, height 44, radius `md`, side padding 14. Pressed `action.pressed`. Disabled fill `surface.sunken`, label `text.disabled`. Loading shows a spinner and a "…" label. |
| Provider button (sign-in) | Secondary style, height 48, label 15/600, provider mark 20 px. |
| Secondary button | Fill `surface.raised`, border `border.strong`, label `text.primary`. Pressed fill `neutral.200`. Used for "Sign out". |
| Ghost button | No fill, label `action.default`. Pressed fill `brand.100`, label `action.pressed`. Used for "Clear" and "Close". |
| Icon button | 44 × 44, radius `full`, icon 22 px `text.primary`, no fill on the map top bar and in headers. |
| Top bar (map) | Floating at the top under the status bar, `surface.raised`, radius `full`, height 56, side margin 12, shadow. Avatar button left (44, `surface.brandTint`, initials or photo), wordmark (Shrikhand 18) center, filter button right (`sliders-horizontal`). |
| Locate button (map) | 48 round, `surface.raised`, shadow, `locate-fixed` 22 px in `action.default`, bottom right, 16 from the edges; moves above an open sheet. |
| Bottom sheet | `surface.raised`, top radius `xl`, padding 8/20, gap 12, handle 40 × 4 `neutral.300`, title 20/700, close button 44 × 44 (`x`). |
| Type badge | `surface.brandTint`, radius `full`, label `action.default` 12/600, type icon. |
| Filter row | Height 52, gap 12: checkbox 24 (radius 6, border 2; checked = `action.default` fill and white `check`; unchecked = `surface.raised` with `border.strong`), type icon 20 `text.secondary`, label 16 `text.primary`. |
| Map pin | 40 circle `action.default`, white border 3, white type icon 18, soft shadow ellipse. Selected pin: 52 circle `action.pressed`, icon 24. |
| Alert | Status subtle fill, status default border, radius `md`, title 14/700 and text 12 in the on-subtle color, one action. |
| Dialog | `surface.raised`, radius `lg`, width = screen − 48, status icon circle 48, title 20/700, text 14 `text.secondary`, stacked full-width actions. |
| Card | `surface.raised`, radius `lg`, border `border.default`, padding 16 (activity card 12, with a 64 px `neutral.100` photo slot). |
| FAQ card | Card with a 40 px `surface.brandTint` icon circle, question 16/700 `text.primary`, answer 14 `text.secondary`. |
| Achievement card | Card 128 wide, 56 px icon circle, title 13/700, date 12 `text.secondary`. |

## Screens

| Screen | Source frame | Notes |
|---|---|---|
| Sign in | Mobile · Entrar, Sign in (EN) | `surface.brandTint` background, hero map illustration, Shrikhand headline, sheet with the GitHub button. The app hides the Google button and the legal line until the Google sign-in flow and a published terms page exist. |
| Sign in — loading | Mobile · Entrar — carregando | The chosen provider button shows "Signing in with GitHub…" and is disabled. |
| Sign in — error | Mobile · Erro ao entrar | Dialog: "Could not sign in", "Try again" (primary), "Close" (ghost). |
| Map | Mobile · Mapa | Full-screen map, floating top bar, locate button bottom right. |
| Map — location selected | Mobile · Mapa — local selecionado | Bottom sheet with name, type badge, address and phone. |
| Map — filter | Mobile · Mapa — filtro | Sheet scrim, sheet with 4 filter rows, "Clear" (ghost) and "Show on map" (primary). The choice applies on "Show on map". |
| Map — no location | Mobile · Mapa — sem localização | Warning alert under the top bar with "Allow location". |
| Profile | Mobile · Perfil | Header with back and help, avatar with initials, achievements scroller, recent activity, impact card, sign-out button. |
| FAQ | Mobile · Perguntas frequentes | Header with back, intro line, 5 FAQ cards. The answers follow the `.pen` text, which matches the app (submission is on the website). |

## Accessibility

- WCAG 2.2 AA. Text contrast at least 4.5:1, components and focus at least
  3:1. Use only the approved pairs above.
- Touch targets at least 44 × 44.
- Every control has `accessibilityRole` and `accessibilityLabel`; selected
  chips expose `accessibilityState={{ selected: true }}`.
- Dialogs and sheets move focus inside when they open and return it when they
  close. Screen-reader users can close them.
- Status is never shown by color alone: every status has text or an icon.

## Responsive behavior

- Design width 360. Layouts stretch from 320 to 480 wide; content never
  overflows horizontally.
- Respect safe areas (status bar, gesture bar, notches).
- Sheets never cover more than 90 % of the screen height and scroll inside.

## Out of scope for this file

- The LLM Q&A screen. Its frame must be added to the `.pen` and to this file
  before it is built.
- Data behind the profile (achievements, activity, impact): this file defines
  the look only.
