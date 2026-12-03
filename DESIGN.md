# Hestia design system

Hestia is dark only. The work screens (owner, partner, operations) are calm: grey surfaces, one ember accent, nothing glowing. The tenant phone app is the one rich place: liquid glass over a soft, slowly moving light that is tinted differently for each person.

**Rule of thumb:** the chrome stays quiet, and colour goes into one or two moments of content per screen.

## Direction
- **Product:** tenants write one sentence, and Hestia gets the repair booked, paid and rated for the landlord.
- **Character:** calm, exact, a little warm.
- **World:** a home with a fire in the hearth (Hestia is the Greek goddess of the hearth). That gives the ember accent and the warm light behind the tenant app.
- **Moments:**
  - the tenant's "Next visit" glass card
  - the phone preview on the home page
  - the paid-wallet receipt on the owner screen
- **Signature:** the six-capsule repair track (`components/repair-progress.tsx`), from Reported to Paid.

## Colour (tokens in `app/globals.css`)

| Token | Value | Job |
|---|---|---|
| `--sidebar` | `#0f0f10` | deepest surface, the app sidebar |
| `--background` | `#141415` | page |
| `--card` | `#19191b` | cards, tables |
| `--popover` | `#1c1c1e` | sheets, menus, hovered rows |
| `--muted` | `#232325` | raised surface: active nav row, active tab, inputs |
| `--foreground` | `#ededed` | primary text, the primary button fill |
| `--muted-foreground` | `#a1a1a6` | secondary text |
| `--faint` | `#85858b` | meta, counts, captions |
| `--brand` / `--highlight` | `#ff8a3d` ember | the one accent: key figure, "needs you", accent button |
| `--brand-text` | `#ff9d5c` | ember used as text |
| `--success` | `#4cc38a` | done and paid only |
| `--destructive` | `#e5484d` | errors and emergencies |
| `--border` | `#ededed` at 8% | hairlines, which separate surfaces instead of shadows |

How the colours are used:
- **Primary button:** off-white with dark text. The ember `accent` button is for the one action that matters most, like a past-due "Mark as done".
- **Accent coverage:** ember covers only a few percent of any work screen.
- **No decoration:** no hue gradients, coloured glows or coloured shadows. The one exception is the tenant app's backdrop.

## Type
- **Geist** is used for everything. **Geist Mono** is for small meta: eyebrows, counts, step numbers and the receipt.
- **Weights:** 400 and 500 only, with 600 just for the wordmark.
- **Hierarchy:** comes from size and colour, not boldness.
- **Page title:** `.large-title` (26–32px, weight 500).
- **Home hero:** 40–68px, weight 500, letter spacing −0.03em.
- **Numbers:** use `tabular` figures.
- **Copy:** sentence case. Headlines, labels and buttons have no closing period. `asLabel()` strips periods from data.

## Shape
- Buttons and inputs: 10px corners. Small buttons: 8px.
- Cards: `rounded-2xl` with a hairline.
- Badges and status pills: 6px corners with a status dot.
- Tab lists: `rounded-xl` with `rounded-lg` triggers. The active trigger is one surface step up with a 1px top highlight.
- Full pills are used only in the tenant app: the glass tab bar, the "Call" button and the + button.

## Tenant app: liquid glass
Built from these utilities in `app/globals.css`:
- **`.lg-glass`:** blur and saturation of what's behind it, inset highlights, and a thin chromatic rim (via `::before`).
- **`.lg-refract`:** adds an SVG displacement filter so the edges bend the light behind them. This works in Chromium only; other browsers fall back to plain glass.
- **`.hearth`:** four blurred, slowly drifting lights behind the app, with a dark wash on top so text stays readable.
  - `components/hearth-backdrop.tsx` picks one of five palettes (Ember, Rose, Sea, Moss, Dusk) from a hash of the person's id, so each tenant always gets the same tint.
  - `.hearth-contained` puts it inside a frame instead, as in the home page phone preview.
- **Tenant text** sits on the glass in `#f5f3f0` and white at 60–70%.

## Motion
- **Easing:** `--ease-out-soft` / `--ease-spring` (`cubic-bezier(0.22,1,0.36,1)`) for everything. `--ease-sheet` (`cubic-bezier(0.32,0.72,0,1)`) for the tenant sheet.
- **Timing:** hover and press take 120–180ms, entrances 400ms. Buttons press to 0.98; tenant glass presses to 0.965.
- **Entrances:** one per page, a fade and 8px rise via `.fade-in` / `.stagger`, staggered 50ms with at most six steps.
- **Tenant app:** the tab bar shrinks on scroll, the segmented control's lens slides, and the sheet grows from its bottom-right corner.
- **Reduced motion:** everything stops under `prefers-reduced-motion`.

## Layout
- **Owner, partner and operations** use `components/app-shell.tsx`.
  - A 248px sidebar with scroll-spy navigation (`components/shell-nav.tsx`) and the work area beside it.
  - On mobile, the sidebar becomes a top bar.
- **The tenant app** is phone-first (max 436px), with a fixed glass tab bar and a + button.
- **The home page:** a split hero (text on the left, the phone preview on the right), a four-step strip, then the four views.
- **`/demo`:**
  - four live panes, with the current step outlined in ember
  - a step counter in mono
  - `?embed=1` hides everything marked `.app-chrome`
