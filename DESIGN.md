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
| `surface.selected` | `#FFFFFF` | Selected option of a segmented control |
| `surface.pressed` | `#E4DCD4` | Pressed fill of a secondary button, an icon button and a chip |
| `border.default` | `#E4DCD4` | Card borders, dividers |
| `border.subtle` | `#D0C5BA` | Chip border, sheet handle, disabled secondary button border |
| `border.strong` | `#8C7F73` | Secondary button and input borders (3.89:1) |
| `border.focus` | `#C2410C` | Focus ring |
| `text.primary` | `#1A1512` | Titles and body (18.10:1) |
| `text.secondary` | `#756A5E` | Supporting text (5.28:1) |
| `text.disabled` | `#AD9F92` | Disabled labels only |
| `text.onAction` | `#FFFFFF` | Text on `action.default` (5.18:1) |
| `text.onInverse` | `#F2EDE8` | Text on `surface.inverse` (15.57:1): the toast body |
| `text.onBrandTint` | `#2E2620` | Sign-in hero body on `surface.brandTint` (14.01:1) |
| `action.default` | `#C2410C` | Primary buttons, links, pins |
| `action.pressed` | `#7C2D12` | Pressed primary button |
| `action.subtle` | `#FEEBD9` | Chip background |
| `brand.300` | `#FBB97F` | Toast title on `surface.inverse` only (10.65:1). Never on a light surface. |
| `brand.500` | `#EB841A` | Logo mark, app icon and launch screen background only. Never text, never a button fill. |
| `status.success` | `#15803D` / subtle `#ECFDF3` / on-subtle `#166534` | Success |
| `status.warning` | `#B45309` / subtle `#FFFBEB` / on-subtle `#92400E` | Warnings, missing location |
| `status.danger` | `#B91C1C` / subtle `#FEF2F2` / on-subtle `#991B1B` | Errors |
| `status.info` | `#1D4ED8` / subtle `#EFF6FF` / on-subtle `#1E40AF` | Information |

The full brand and neutral scales (50 to 900) are in the token file. The old
colors `#C76E16`, `#EB841A` as text, `#FFF8F0`, `#EBCFB2`, `#9F9B9B` and `#333`
are removed: they fail contrast or do not belong to the system.

Overlays: dialog scrim `#1C191799`, sheet scrim `#1C191766`, status bar scrim
on the map `#FFFFFFCC`, launch screen tile `#FFFFFF24` (`overlay.launchTile`).

### Dark theme

The dark palette is `darkColor` in the token file. It keeps every token name,
so a screen asks for the token and the theme picks the value. The product
owner approved these values on 2026-12-31. Raised surfaces are lighter than
the canvas: the dark theme shows depth with light, not with shadow. The
action color moves to `brand.400`, and the label on it turns dark. The pins
stay the same in both themes.

| Token | Dark value | Contrast |
|---|---|---|
| `surface.canvas` | `#1A1512` | — |
| `surface.raised` | `#262019` | — |
| `surface.sunken` | `#2E2620` | — |
| `surface.brandTint`, `action.subtle` | `#3A2414` | `text.primary` 12.52:1 |
| `surface.selected`, `surface.inverse` | `#4A3F36` | `text.primary` 8.78:1, `brand.300` 6.01:1 |
| `surface.pressed`, `border.default` | `#3D342C` | — |
| `border.subtle` | `#574B41` | — |
| `border.strong` | `#8C7F73` | 4.14:1 on `surface.raised` |
| `border.focus` | `#F79C4B` | — |
| `text.primary`, `text.onInverse` | `#F2EDE8` | 15.57:1 on `surface.canvas` |
| `text.secondary` | `#AD9F92` | 6.26:1 on `surface.raised`, 5.76:1 on `surface.sunken` |
| `text.disabled` | `#756A5E` | Disabled labels only |
| `text.onBrandTint` | `#D0C5BA` | 8.58:1 on `surface.brandTint` |
| `action.default` | `#F79C4B` | 8.46:1 on `surface.canvas` |
| `action.hover` / `action.pressed` | `#FBB97F` / `#FDD5B0` | — |
| `text.onAction` | `#1A1512` | 8.46:1 on `action.default` |
| `status.success` | `#4ADE80` / subtle `#12261A` / on-subtle `#86EFAC` | 9.14:1 |
| `status.warning` | `#FBBF24` / subtle `#2B2110` / on-subtle `#FCD34D` | 9.47:1 |
| `status.danger` | `#F87171` / subtle `#2E1515` / on-subtle `#FCA5A5` | 6.15:1 |
| `status.info` | `#60A5FA` / subtle `#14203A` / on-subtle `#93C5FD` | 6.37:1 |

Dark overlays: dialog scrim `#00000099`, sheet scrim `#00000080`, status bar
scrim `#1A1512CC`, shadow `#000000`. `src/__tests__/tokens.test.ts` checks
every text pair in both palettes.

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
  The skeleton pulse is slower on purpose: 900 ms each way (see Skeleton).

## Icons

- Lucide icons (`lucide-react-native`), stroke style, 22 px in icon buttons,
  20 px in section titles and filter rows, 18 px in pins, 28 px in achievements.
  The ranking uses `medal` (section title) and `users` (participation card).
- Lucide has no brand logos. The GitHub mark uses FontAwesome from
  `@expo/vector-icons`; the Google mark (when Google sign-in exists) is the letter "G".
- Location types: community kitchen `utensils-crossed`, solidarity kitchen
  `hand-heart`, shelter `house`, hospital `cross`.
- Route modes, 16 px in the segmented control: walk `footprints`, car `car`,
  transit `bus`. Transit steps use `footprints` for a walk and `bus`,
  `train-front`, `tram-front` or `ship` for a ride.
- An icon that is the only content of a control has an accessibility label.

## Logo and launch screen

Source frames: `02 Components` › `C13 App Logo` and `C14 Splash` in
`community-cares.pen`.

- The mark shows 2 hands that hold a bowl of food. The art is white on a
  `brand.500` tile. The grains and the leaf are `brand.500` too, so they read
  as holes in the art.
- `src/components/ui/logo-mark-paths.ts` holds the vector paths of the frame
  "Marca — arte base". The app draws the mark from these paths (`LogoMark`),
  never from a PNG.
- Lockup: the tile, a gap of 12, then the wordmark "Community Cares" in
  Shrikhand. The compact lockup (`Logo`, on the sign-in screen) has a 32 tile
  with radius 9 and the wordmark at 20 in `neutral.900`. On a dark surface the
  wordmark is `text.onInverse`.
- The clear space around the logo is half the icon height. The icon is at
  least 24 px. Never rotate, stretch or recolor the icon. Never use the icon
  alone as a button.

The image files come from the same paths:

| File | Content |
|---|---|
| `assets/icon.png` | 1024 px, no alpha, `brand.500` fill. The white art is 60 % of the icon width; the store and the phone cut the corners. |
| `assets/adaptive-icon.png` | 1024 px Android foreground, transparent. The art is 60 % of the 72 dp visible area and stays inside the 66 dp safe zone. |
| `assets/splash-logo.png` | 520 px, opaque: the 104 tile, radius 30, `overlay.launchTile` on `brand.500`, white mark. |
| `assets/splash-logo-dark.png` | 520 px, opaque: the 104 tile in `brand.500` on `surface.inverse`, white mark. |

The app icon does not use the C13 scale. In C13 the art is 38 % of the icon
width, and it reads small in the phone launcher. The art in the app icon is
1.55 times larger. The splash tile and the in-app logo keep the C13 scale.

The 2 splash images are opaque, and their corners have the splash color. The
`expo-splash-screen` plugin darkens pixels that are part transparent when it
resizes the image, so a transparent tile shows grey on the phone.

The app opens in 3 steps:

1. The native splash (`expo-splash-screen`) shows the tile at the center of
   the window, 104 dp wide, on `brand.500`, or on `surface.inverse` when the
   phone is in dark mode. It stays until the fonts load.
2. The launch screen (`LaunchSplash`) is a layer above the app. It shows the
   same tile at the same place, so the mark does not move. The native splash
   leaves with no fade, and the texts of the launch screen fade in over
   `motion.base`. The wordmark
   (Shrikhand 30, line height 40) is 24 below the tile, and the tagline (14)
   is 24 below the wordmark. At the bottom, 40 above the safe area: the
   `loader` icon 22, "Carregando…" 13/600 and "Blumenau, Santa Catarina" 12,
   with gaps of 12.
3. The launch screen leaves when the first route is ready and its texts have
   been fully on screen for 600 ms, or at 2 s. It fades out in `motion.base`.
   The route mounts under it and loads in that time.

| Part | Light | Dark |
|---|---|---|
| Background | `brand.500` | `surface.inverse` |
| Tile | `overlay.launchTile` | `brand.500` |
| Wordmark | `neutral.0` | `text.onInverse` |
| Tagline, loading text, footer, loader | `brand.50` | `neutral.300` |

- White on `brand.500` is 2.68:1. For this reason the launch screen holds no
  text that the person must read: only the brand, the loading state and the
  place. The next screen holds every text that the person needs.
- With "reduce motion", the texts show at once, the loader does not spin and
  the screen leaves with no fade.
- Screen readers read 1 element: role progress bar, state busy, label
  "Carregando Community Cares" ("Loading Community Cares" in English).
- The app under the launch screen is hidden from screen readers until the
  launch screen leaves.
- The status bar icons are light while the launch screen shows.

## Components

| Component | Spec |
|---|---|
| Primary button | Fill `action.default`, label `text.onAction` 14/600, height 44, radius `md`, side padding 14. Pressed `action.pressed`. Disabled fill `surface.sunken`, label `text.disabled`. Loading shows a spinner and a "…" label. |
| Provider button (sign-in) | Secondary style, height 48, label 15/600, provider mark 20 px. |
| Secondary button | Fill `surface.raised`, border `border.strong`, label `text.primary`. Pressed fill `neutral.200`. Used for "Sign out". |
| Ghost button | No fill, label `action.default`. Pressed fill `brand.100`, label `action.pressed`. Used for "Clear", "Close", "Cancel" and the "Delete account" entry on the profile. |
| Danger button | Fill `status.danger.default`, label `text.onAction` 14/600 (6.47:1). Pressed fill `status.danger.onSubtle`. Only for the final action that destroys data the person cannot get back; the screen never opens with it. |
| Icon button | 44 × 44, radius `full`, icon 22 px `text.primary`, no fill on the map top bar and in headers. |
| Top bar (map) | Floating at the top under the status bar, `surface.raised`, radius `full`, height 56, side margin 12, shadow. Avatar button left (44, `surface.brandTint`, initials or photo), wordmark (Shrikhand 18) center, filter button right (`sliders-horizontal`). |
| Locate button (map) | 48 round, `surface.raised`, shadow, `locate-fixed` 22 px in `action.default`, bottom right, 16 from the edges; moves above an open sheet. |
| Bottom sheet | `surface.raised`, top radius `xl`, padding 8/20, gap 12, handle 40 × 4 `neutral.300`, title 20/700, close button 44 × 44 (`x`). |
| Type badge | `surface.brandTint`, radius `full`, label `action.default` 12/600, type icon. |
| Filter row | Height 52, gap 12: checkbox 24 (radius 6, border 2; checked = `action.default` fill and white `check`; unchecked = `surface.raised` with `border.strong`), type icon 20 `text.secondary`, label 16 `text.primary`. |
| Map pin | 40 circle `action.default`, white border 3, white type icon 18, soft shadow ellipse. Selected pin: 52 circle `action.pressed`, icon 24. |
| Alert | Status subtle fill, status default border, radius `md`, title 14/700 and text 12 in the on-subtle color, one action: underlined text 12/700 with a 44 px touch target. |
| Dialog | `surface.raised`, radius `lg`, width = screen − 48, status icon circle 48 (`circle-alert` in the `danger` palette for a destructive action, in the `warning` palette for an action that the person can undo), title 20/700, text 14 `text.secondary`, stacked full-width actions. |
| Card | `surface.raised`, radius `lg`, border `border.default`, padding 16. |
| Suggestion chip | Height 44 minimum, radius `full`, side padding 14, gap 8, `surface.raised`, border 1 `border.strong`, icon 18 `text.secondary`, label 14/500 `text.primary`. Pressed fill `neutral.200`. The label wraps; the chip grows. |
| Chat bubble | Max width 85 % of the row, padding 12/14, radius `lg`. Assistant: left, `surface.raised`, border `border.default`, a 2 px corner (`sm`) at the top left. User: right, `surface.brandTint`, a 2 px corner at the top right. Text 15 `text.primary`, line height 22, selectable, plain text only. |
| Composer | Pinned to the bottom above the keyboard, `surface.raised`, top border `border.default`, padding 8/12 plus the bottom safe area. Text box: radius `md`, border 1 `border.strong` (focus 2 `border.focus`), min height 48, max 5 lines, text 16. Send button: 44 round, `action.default` fill, white `send-horizontal` 20; `surface.sunken` with `text.disabled` icon when the box is empty or a reply is pending. Counter 12 `text.secondary` from 80 % of the limit. |
| Achievement card | Card 128 wide, 56 px icon circle, title 13/700, date 12 `text.secondary`. A private achievement adds `eye-off` 12 and "Only you see this" 12 `text.secondary` under the date. |
| Achievement row | Card with a 48 icon circle and a text column. Unlocked: `surface.brandTint` circle, icon 24 `action.default`. Locked: `surface.sunken` circle, icon 24 `text.secondary`, and a 20 round `lock` badge (`surface.raised`, border `border.default`) at the bottom right. Name 16/700, criterion 14 `text.secondary`, then a meta line that wraps: the status 12 `text.secondary` ("Unlocked on {date}", "2 of 3 days" or "Locked") and the reward badge. |
| Reward badge | Radius `full`, padding 2/8, label 12/600. Public: `surface.brandTint` with `action.default` ("10 points"). Private: `surface.sunken` with `text.secondary`, `eye-off` 12 and "Only you see this". Never shows points for a private achievement. |
| Progress bar | Height 6, radius `full`, track `surface.sunken`, fill `action.default` (4.45:1). Only on a locked achievement with a count (days of use, approved places). The status text repeats the numbers, so the bar is never the only signal. |
| Skeleton | The placeholder of a section that loads. It copies the shapes of the loaded section, so the content below does not move when the data arrives. Boxes fill `border.default`, radius `sm` for text bars and `full` for icon circles. Text bars are 12 high (10 for a caption) in a box with the line height of the text. The whole skeleton pulses its opacity between 1 and 0.5, 900 ms each way, ease in-out; with "reduce motion" it does not pulse. Screen readers read 1 element: role progress bar, state busy, and the loading label of the section ("Loading achievements…"). |
| Achievement toast | `surface.inverse`, radius `lg`, padding 12, gap 12, shadow. Icon circle 40 `action.default` with a white `trophy` 20. Title "Achievement unlocked" 12/700 `brand.300`, body "{name}: {what you did}" 14 `text.onInverse`, then "+10 points" 12 `text.onInverse`. A private achievement shows the body "New private achievement. See your profile." and no points line: the toast never names an aid achievement or its action. Width fits the text, at most 70% of the screen width. |
| Text link | Label 14/700 `action.default`, underlined, 44 px touch target. Used for "See all" and "Try again" on the profile. |
| Legal line | Caption 12 `text.secondary`, centered, under the provider button. The 2 document names are inline links: 12/700 `action.default`, underlined. An inline link inside a sentence is exempt from the 44 px target (WCAG 2.5.8). |
| Segmented control | 2 or 3 options in a row, height 44, radius `full`, track `surface.sunken`, padding 4. Selected option: `surface.selected` fill, label 14/600 `text.primary`, soft shadow. Other option: label 14/600 `text.secondary`. The `tabs` kind switches the content below it, and each option exposes `accessibilityState={{ selected }}`. The `choice` kind picks a setting: the track is a `radiogroup` with a label, and each option is a `radio` with `accessibilityState={{ checked }}`. The padding leaves each option 36 px high, so a hit slop of 4 at the top and the bottom gives each option the full 44 px touch target of the track. An option can have a 16 px icon before the label, with a gap of 4, in the color of its label. |
| Ranking row | Height 56 minimum, divider `border.default` under each row. Position circle 32: positions 1 to 3 use `surface.brandTint` with the number 14/700 in `action.default`; the others use `surface.sunken` with `text.secondary`. Nickname 16/600 `text.primary` (1 line, ellipsis), points 14 `text.secondary` at the right ("35 points"). The row of the person has a `surface.brandTint` fill and adds the badge "You": fill `action.subtle`, label 12/600 `action.pressed`, radius `full`. The badge does not use the brand tint, because the row already uses it. The row reads as one element: "{position}º, {nickname}, {points} points". |
| Text input | Height 48, radius `md`, border 1 `border.strong` (focus 2 `border.focus`, error 2 `status.danger.default`), text 16 `text.primary`, label 14/600 above, helper 12 `text.secondary` below. An error replaces the helper with an icon `circle-alert` 14 and text 12 `status.danger.onSubtle`; the error is announced to the screen reader. |

## Screens

| Screen | Source frame | Notes |
|---|---|---|
| Launch | Components · C14 Splash | See Logo and launch screen. |
| Sign in | Mobile · Entrar, Sign in (EN) | `surface.brandTint` background, hero map illustration, Shrikhand headline, sheet with the 18+ checkbox row, the GitHub button and the legal line. The app hides the Google button until the Google sign-in flow exists. |
| Sign in — legal line | Not in the `.pen` yet (this file defines it) | "Ao entrar, você aceita os Termos de Uso e a Política de Privacidade." Each name opens the page on the website in the in-app browser (`expo-web-browser`): `/terms` and `/privacy` for `pt-BR`, `/en/terms` and `/en/privacy` for English. |
| Sign in — 18+ | Not in the `.pen` yet (this file defines it) | ADR-002: the app is for adults. A checkbox row (same spec as the filter row, `user-check` icon) above the provider button: "I confirm that I am 18 or older". The provider button stays disabled until the box is checked. The box starts unchecked on every visit. |
| Sign in — loading | Mobile · Entrar — carregando | The chosen provider button shows "Signing in with GitHub…" and is disabled. |
| Sign in — error | Mobile · Erro ao entrar | Dialog: "Could not sign in", "Try again" (primary), "Close" (ghost). Body: "Check your connection and try again." when the server exchange fails, "GitHub did not finish the sign-in. Try again." when GitHub returns an error. A cancel on the GitHub page (`access_denied`) shows no dialog. |
| Map | Mobile · Mapa | Full-screen map, floating top bar, locate button bottom right. |
| Map — location selected | Mobile · Mapa — local selecionado | Bottom sheet with name, type badge, address and phone. |
| Map — route | Mobile · Mapa (route section of the place sheet) | SOT ADR-003. Under the place rows: a 1 px `border.default` divider, the title "Directions" 14/700, and a `choice` segmented control "Travel mode" with "Walk", "Car" and "Transit". Under the control, the notice line uses the legal line spec: "To draw the route, we send your position to Google." and the "Privacy Policy" link. The app sends the position only when the person presses "Draw route" (primary) or picks a mode, and a picked mode draws at once. Loading: "Drawing the route…" 14/500 `text.secondary`. Result: the duration 20/700 `text.primary` and " · {distance}" 16/500 `text.secondary` on 1 line (transit shows "{n} buses" in place of the distance), then a line 12 `text.secondary`: "On foot · path suggested by Google", "By car · no live traffic" or "Leaves at {time} · Google schedules". Transit lists its steps: a 32 px `surface.sunken` circle with the step icon, a title 14/600 ("Walk 3 min", "Bus 12 · Centro") and a line 12 `text.secondary` ("to Rua das Palmeiras", "5 stops · 6 min · get off at Catedral"). "Clear route" (ghost) ends the result. A failure shows a warning alert above "Draw route": route limit, route unavailable, no route in this mode, place unavailable, session ended ("Sign in") or no location ("Allow location"). The map draws the route 6 pt wide in `action.default` and fits it between the top bar and the sheet, zoom 3 to 17. A closed sheet or another place clears the route. |
| Map — filter | Mobile · Mapa — filtro | Sheet scrim, sheet with 4 filter rows, "Clear" (ghost) and "Show on map" (primary). The choice applies on "Show on map". |
| Map — no location | Mobile · Mapa — sem localização | Warning alert under the top bar with "Allow location". |
| Profile | Mobile · Perfil | Header with back and help, avatar with initials, achievements section, sign-out button (secondary), "Delete account" (ghost). The GitHub bio shows on 1 line, with an ellipsis at the end when it is longer. The sign-out button and "Delete account" sit at the bottom of the screen, above the safe area. If the content is taller than the screen, they follow the content. While the app waits for the server to end the session (at most 10 s), the sign-out button reads "Signing out…" in its loading state and "Delete account" is disabled. ADR-002 removed the sample recent activity and the sample impact card. |
| Profile — achievements | Mobile · Perfil | The section reads `GET /me/achievements`. The header shows "{unlocked} of {total}". The scroller shows the unlocked achievements, newest first; the "See all" link, aligned to the right, opens the Achievements screen. No unlock: the text "No achievements yet. Use the map to unlock the first one." Loading: a skeleton of 3 achievement cards (56 circle, bars 72 × 12 and 56 × 10) and a 56 × 12 bar in a 44 px row on the right, in place of "See all". Failure: "Could not load achievements" and "Try again". |
| Profile — ranking | Not in the `.pen` yet (this file defines it) | A section under the achievements, title "Ranking" with the `medal` icon. 1 line of status 14 `text.secondary`: "You are not in the ranking", or "You are in the ranking as {nickname} · {points} points in {month}" with the points of the current month. When the ranking is on, the ghost button "Leave the ranking" follows the status and opens the leave dialog: the consent text promises that the person can turn the ranking off in the profile. The "See ranking" text link, aligned to the right, opens the Ranking screen. The section reads the same `GET /me/ranking` as the Ranking screen. Loading: a skeleton of 1 status bar (80 % × 12 in a 21 px line) and an 88 × 12 bar in a 44 px row on the right, in place of "See ranking". |
| Profile — preferences | Not in the `.pen` yet (this file defines it) | A section under the ranking, title "Preferences" with the `settings` icon. A card (`surface.raised`, border `border.default`, radius `lg`, padding 16, gap 20) holds 2 groups. Each group has a label 14/600, a `choice` segmented control and a hint 12 `text.secondary`. Language: "Automatic", "Português", "English". The 2 language names stay in their own language in both catalogs. Theme: "Automatic", "Light", "Dark". "Automatic" follows the phone and is the default. A choice applies at once and stays on the phone, also after sign-out. |
| Profile — legal links | Not in the `.pen` yet (this file defines it) | Above the account actions: the text links "Privacy Policy" and "Terms of Use" in a row that wraps, gap 16. They open the website pages like the sign-in legal line. |
| Ranking | Not in the `.pen` yet (this file defines it) | Header with back, title "Ranking". At the top, the participation card (see below). Then a segmented control "This month" / "Last month", the month name 14/700 ("December 2026") and the list of the chosen month: the top 10 as ranking rows. If the person is in the ranking but outside the top 10, a gap of 12 and their own row follow the list. If the person is in the ranking with no points that month, the text "You have no points this month yet." 14 `text.secondary` follows the list. Under the list: "Only public achievements count. Points restart each month." 12 `text.secondary`. |
| Ranking — participation card | Same | Card. Off: title "Join the monthly ranking" 16/700, the text "Your nickname, your points and your position are visible to all people who sign in to the app." 14 `text.secondary`, and the primary button "Join" (full width). On: "You are in the ranking as {nickname}" 16/700, then 2 ghost buttons in a row: "Change nickname" and "Leave the ranking". Account younger than 30 days (`eligibleOn` after today): the button is disabled and the text "The ranking needs a GitHub account that is 30 days old. You can join from {date}." replaces the sentence. |
| Ranking — join | Same | "Join" opens the nickname sheet if the person has no nickname, then the consent sheet. The consent sheet is a bottom sheet with the approved consent text of version `2026-12-22` word for word (title, text, the 3 items and "Learn more in the Privacy Policy", where "Privacy Policy" is an inline link), the primary button "Turn on the ranking" and the ghost button "Not now". The sheet scrolls inside when the text is taller than 90 % of the screen. "Turn on the ranking" sends the consent with the version; "Not now" closes the sheet and sends nothing. |
| Ranking — nickname sheet | Same | Bottom sheet, title "Choose a nickname" (or "Change nickname"), then the text "The nickname shows in the ranking in place of your name." 14 `text.secondary`. Text input "Nickname" with the helper "3 to 20 letters or digits. You can change it once every 30 days." Primary "Save" (disabled while the field is empty or a save runs; "Saving…" with a spinner) and ghost "Cancel". Server errors show in the input: "Use 3 to 20 letters or digits, with at most 4 digits." (invalid text), "Choose another nickname." (refused or taken: the app does not say which), and "You can change it again on {date}." When the change date is in the future, the sheet opens with the input disabled and that text. |
| Ranking — leave | Same | Dialog with the warning icon (`status.warning` subtle circle): "Leave the ranking?", text "You leave the rankings of this month and of past months at once. Your achievements stay on your profile." Actions: "Leave the ranking" (primary; "Leaving…" with a spinner) and "Cancel" (ghost). |
| Ranking — states | Same | Loading: a skeleton (gap 16) of the participation card (40 circle, a 160 × 12 title bar, 2 body bars of 100 % and 70 % × 12 in 21 px lines, a 44 bar with radius `md` for the button), a 44 bar with radius `full` for the month control, then a 120 × 12 month title bar and a list card of 5 rows (56 high: 32 circle, a 60 % × 12 nickname bar, a 48 × 12 points bar on the right, dividers between rows). Failure: danger alert "Could not load the ranking" with "Try again". Ended session: warning alert "Sign in again" with "Sign in", as on the Achievements screen. Month not available (fewer than 5 people with points): info alert "The ranking shows when 5 people with points join in the month." in place of the list. A failed join, change or leave shows a native alert and keeps the previous state. |
| Achievements | Not in the `.pen` yet (this file defines it) | Header with back, title "Achievements". A summary card: trophy circle 56, "{points} of 180 points" 20/700, "{unlocked} of {total} unlocked" and "Private achievements give no points." 12 `text.secondary`. Then the "Unlocked" section (newest first) and the "Locked" section (catalog order), with 1 achievement row each. |
| Achievements — states | Same | Loading: a skeleton (gap 24) of the summary card (56 circle, bars 140 × 16, 96 × 10 and 180 × 10), then a 96 × 12 section title bar and 3 row cards (48 circle, bars of 50 %, 85 % and 40 % of the text column; 12, 12 and 10 high). Failure: danger alert "Could not load achievements" with "Try again". Ended session: warning alert "Sign in again" with "Sign in", which removes the session and opens the sign-in screen. |
| Achievement toast | Component "Achievement Toast" (02 Components, C14) | Shows on any screen when the server answers an event with an unlock. It sits at the bottom, centered, 16 above the safe area. If the map shows the sheet of a place, the toast sits 16 above that sheet. It leaves after 6 s or on a tap. 2 unlocks show one after the other. The fade-in uses `motion.base`; with "reduce motion" it appears at once. |
| Profile — delete account | Not in the `.pen` yet (this file defines it) | Dialog: "Delete your account?", text that the account and all its data go away and that the GitHub account does not change. Actions: "Delete account" (danger; "Deleting…" with a spinner while it runs) and "Cancel" (ghost). A failure shows a native alert and keeps the session. If the server deletes the account but the device keeps its tokens, a native alert ("Account deleted") offers "Try again" and "Close". |
| Questions and answers | Not in the `.pen` yet (this file defines it) | Replaces the FAQ screen (ADR-001). Header with back, title "Perguntas e respostas". The conversation scrolls: an assistant greeting bubble, the "Common questions" chips (the 5 approved FAQ questions), then the messages. The composer sits at the bottom. |
| Q&A — assistant off | Same | The build has no assistant client (`EXPO_PUBLIC_ASSISTANT_ENABLED` is not `true`), or the person is signed out. A chip shows the question and its approved FAQ answer at once; nothing leaves the phone. The composer is disabled. Its hint is "The AI assistant is coming soon" if the build has no client, or "Sign in to ask your own question." if the build has a client and the person is signed out. No privacy notice, because nothing is sent. |
| Q&A — assistant on | Same | Warning alert "Do not send personal data" above the first message until the first send of the session. Only the composer sends a question. A chip shows its approved FAQ answer at once, as with the assistant off, and the warning stays. While a reply is pending, a bubble shows a spinner and "Finding the answer…", and the send button is disabled. |
| Q&A — error | Same | Danger alert under the last question: "Could not answer right now" with "Try again". A limit (per minute or per day) shows "Question limit reached", "Try again later" and no retry. |

## Accessibility

- WCAG 2.2 AA. Text contrast at least 4.5:1, components and focus at least
  3:1. Use only the approved pairs above.
- Touch targets at least 44 × 44.
- Every control has `accessibilityRole` and `accessibilityLabel`; selected
  chips expose `accessibilityState={{ selected: true }}`. A control that picks
  a setting is a radio group, and its options expose
  `accessibilityState={{ checked }}`.
- Dialogs and sheets move focus inside when they open and return it when they
  close. Screen-reader users can close them.
- Status is never shown by color alone: every status has text or an icon.
- A locked achievement has the `lock` badge and the status text. The row reads as one element: name, criterion, status and reward.
- The toast is announced to the screen reader when it appears, and its label has the title, the body and the reward. For a private achievement the label has the generic body only, because other people can hear it. The same unlock stays on the profile and the Achievements screen, so the 6 s limit hides no information.
- Chat: each bubble reads its author first ("You said", "Community Cares
  answered"). A new answer and the error alert are announced as a polite live
  region. Sending keeps the keyboard focus in the composer.

## Responsive behavior

- Design width 360. Layouts stretch from 320 to 480 wide; content never
  overflows horizontally.
- Respect safe areas (status bar, gesture bar, notches).
- The theme comes from the "Theme" preference on the profile. "Automatic"
  follows the phone. Every screen, sheet, dialog and toast reads its colors
  from the theme, and no screen uses a fixed light color.
- The status bar icons follow the theme: dark icons on the light theme, light
  icons on the dark theme. The phone setting does not change them.
- The map follows the theme: the dark theme shows the dark map style. The pin
  in the sign-in drawing keeps the light colors, as the map pins do.
- The launch screen follows the phone and not the preference, because it
  continues the native splash, and the system draws that splash before the app
  reads the preference. Its status bar icons are light in both variants.
- Sheets never cover more than 90 % of the screen height and scroll inside.

## Out of scope for this file

- The `.pen` frames of the Questions and answers screen and the Achievements
  screen. This file defines those screens until the frames exist; the frames
  must follow this file.
- The server route and the model provider configuration (ADR-001). The screen
  runs without them.
- A toast for an unlock that the server grants without an app event (an
  approved suggestion). That unlock shows on the next read of the profile.
- The `.pen` frames of the Ranking screen, its sheets and the legal links. This
  file defines them until the frames exist; the frames must follow this file.
