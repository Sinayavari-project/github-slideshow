# US CODE brand tokens

Source of truth for the homepage restyle. Extracted from the **Home v3 (draft)** theme (`188161786084`) and checked against the working theme **Personalise (review)** (`188615098596`). Home v3's `uscode-tokens.css`, `settings_data.json` and `layout/theme.liquid` have the same checksums as the working theme's versions before the October colour rebuild, so this is one brand system, not two.

**Priority rule:** US CODE branding always overrides the serotoninn.com style reference. From the reference we take *techniques* only (numbered sections, bracketed labels, torn edges, hand-made marks, light/dark rhythm). We never take their colours, fonts, logo, copy or images.

---

## 1. Logo

| Asset | Where | Notes |
|---|---|---|
| Primary logo (dark) | `shopify://shop_images/uscode-logo-v2-dark.png` (1200×123), also `brand/logo/` | Set in theme settings: height 22px desktop, 18px mobile |
| Light logo | `uscode-logo-v2-light.png` | For dark grounds |
| Vector logo | `assets/uscode-logo-dark.svg` / `-light.svg` (Home v3) | Eye mark + "US CODE" wordmark as outlines, ink `#1F1E1C` |
| Eye mark | `snippets/eye-mark.liquid` | 28×22 viewBox, 1.6 stroke, round caps, filled pupil, five lashes. Uses `currentColor` |
| Favicon | `uscode-favicon-v2.png` (512) / `assets/uscode-favicon.svg` | Paper eye on an ink square |
| Wordmark in type | `.wordmark` | Archivo 500, uppercase, letter-spacing `0.3em`, eye mark `0.6em` before it |

Rules: the logo is never redrawn, stretched or recoloured outside ink, paper or maroon. The eye mark is the brand's own "hand-made mark" and the natural seed for doodles (§7).

## 2. Colour

Brand anchors (unchanged since v2):

| Token | Hex | Role |
|---|---|---|
| `--color-bg` | `#F2F2F2` | Paper: the page ground (Off-White) |
| `--color-text` | `#1F1E1C` | Ink: text, dark fields, outlines (Warm Near-Black) |
| `--color-accent` | `#582123` | Maroon: **the one accent** |
| `--color-surface` | `#E8E7E4` | Image frames, quiet panels |
| `--color-divider` | `#D8D6D1` | 2px rules |

Semantic roles (added in the October rebuild, contrast-checked on paper and surface):

| Token | Value | Contrast | Use |
|---|---|---|---|
| `--color-text-muted` | `#504f4b` | 7.3:1 | Body copy that is not the main line |
| `--color-text-subtle` | `#6c6a67` | 4.8:1 | Labels 13px and up, never body |
| `--color-on-accent` | `#F2F2F2` | 11.3:1 on maroon | Text on maroon |
| `--color-accent-hover` | `color-mix(oklab, maroon 84%, ink)` | | Primary hover |
| `--color-accent-press` | `color-mix(oklab, maroon 70%, ink)` | | Primary press, reduced motion |
| `--color-tint` | `color-mix(oklab, maroon 7%, paper)` | | Ghost hover |
| `--color-scrim` | ink at 62% | | Behind sheets |

Reference ramps: `--ref-neutral-50…950` and `--ref-maroon-50…950`, OKLCH with even lightness, maroon-700 = brand (`tools/preview/tokens.mjs`).

**Accent on dark sections.** Maroon on ink is 1.3:1, so it disappears on the brief's black video/campaign sections. On dark grounds the accent role is `--ref-maroon-400` `#c6a9a8` (7.7:1 on ink); paper `#F2F2F2` (14.9:1) is the text colour. Proposed token: `--color-accent-on-dark: var(--ref-maroon-400)`.

**Mapping the reference's colour roles:** paper → `#F2F2F2`, ink → `#1F1E1C`, signal red → maroon `#582123` (dark grounds: `#c6a9a8`), cyan → **dropped** (one accent only), muted label → `--color-text-subtle`. The accent stays at 3–5% of the page: section numbers, one to three highlighted words per paragraph, the primary button.

## 3. Typography

| Role | Current | Notes |
|---|---|---|
| Family | **Archivo** (Google Fonts) for headings and body | Loaded weights 400, 500, 700. Horizon settings: body `archivo_n4`, subheading `archivo_n5`, heading/accent `archivo_n7` |
| Headings | Archivo 700, tight tracking (h1 `-0.035em`, h2 `-0.02em`), line-height 1.0–1.04 | h1 `clamp(40px, 4.7vw, 68px)`, h2 `clamp(30px, 4vw, 52px)` |
| Body | Archivo 400, 16/25px; small 14px | `text-wrap: pretty` |
| Labels / kickers | Archivo 400, 12–13px, uppercase, `0.1–0.14em` tracking, maroon | `.kicker`, `.uh-eyebrow` |
| Numbers | `font-feature-settings: "tnum"` | Prices, counts, step numbers |

The reference's ultra-condensed display face can be met **inside the brand family**: Archivo is a variable font with a width axis (62–125) and weights to 900, so **Archivo ExtraCondensed 800–900, uppercase** gives the giant compressed headlines without a second display font. See decisions D1–D3.

## 4. Buttons and controls

| Token | Spec |
|---|---|
| `.btn` | Archivo 700, 15px, padding 12×20, **2px ink border**, square corners, min-height 48px (44px phone) |
| `.btn-primary` | Maroon fill, paper text; hover `--color-accent-hover` |
| `.btn-ghost` / `.btn-secondary` | Transparent, 2px ink border; hover `--color-tint` |
| Motion | Hover step −1px (fine pointers), press +1px and `scale(.985)` in 90ms, on pointer-down |
| Focus | 2px maroon outline, 2px offset |
| Inputs | 2px ink border, square; label always visible |

## 5. Shape, space, rules

| Token | Value |
|---|---|
| `--radius` | `0`: no rounded corners anywhere (matches the reference) |
| `--rule` | `2px solid #D8D6D1`: the brand's 2px rules |
| `--edge` | `clamp(20px, 5vw, 64px)` page gutter; content wrap 1280px |
| `--leading` | 26px baseline unit |
| Spacing | 4 / 8 / 12 / 16 / 24 / 32px; sections `clamp(56px, 8vw, 104px)` |
| Labels | Flush-left (standing rule) |

## 6. Motion

`--m-ease: cubic-bezier(.2,.8,.2,1)`, `--m-ease-enter: cubic-bezier(.22,1,.36,1)`; press 90ms, hover 150/120ms, panels 240/160ms, image zoom 600/400ms (`assets/uscode-motion.css`). The reference's `cubic-bezier(.7,0,.2,1)` at 0.6–1.0s is close enough to the entrance curve; I would keep one curve family rather than add theirs. Reduced motion, transparency and contrast are already handled.

## 7. Voice and marks the restyle can lean on

- **"For Your Eyes Only"** is the brand's own line (on the tees, cards and packaging). It is the natural "classified file" device: numbered sections, bracketed labels, file numbers.
- **Real numbers to use instead of invented codes:** `001–300` (Drop 01 numbering), `13.56 MHz` (the NFC frequency), the tier names Essential / Memory / Signature, AED prices from live variants.
- **Hand-made marks native to US CODE:** the eye mark (lashes, pupil), the torn and fragmented eye prints on the tees, the maroon card with "Only for your eyes", and the hang tag. Doodles should grow from the eye mark's own 1.6 stroke, round caps and lashes, not generic hearts and horns.
- **Photography:** clean studio flat lays and lifestyle shots (store Files, 1360–3504px), plus the darker black-tee and phone-tap shots for the light/dark rhythm.

---

## Decisions I need from you before restyling

| # | Question | My recommendation |
|---|---|---|
| D1 | **Display type:** giant compressed uppercase headlines | **Archivo ExtraCondensed 800–900** (same family, width axis). Alternative: keep Archivo 700 normal width at a bigger size |
| D2 | **Label / "file" type:** the reference uses a monospace | **Archivo 500, uppercase, wide tracking, tabular numbers** (no new font). Alternative: add **IBM Plex Mono** as a second family for labels and prices only |
| D3 | **Handwriting accent** for personal notes | **None from a font.** Draw the notes as SVG strokes in the eye mark's style, or scan real handwriting from you two. Alternative: a script font (e.g. Caveat) used sparingly |
| D4 | **Uppercase everything** (brief) | Uppercase for headlines, nav, labels, buttons and prices. **Keep body sentences in sentence case at 14–16px**: uppercase 11–13px paragraphs hurt readability and fail the 13px minimum we set |
| D5 | **Bracketed buttons** `[ SHOP THE DROP ]` | Yes, as the label style inside the existing square buttons: primary stays maroon fill, secondary becomes a text link `[ SEE HOW IT WORKS ]` |
| D6 | **Price format** `229_AED` | Yes, built from the live variant price (never typed in). Cart and checkout keep Shopify's standard format |
| D7 | **Preloader** with a 0→100% counter | **Skip it.** It delays the first view of the product on every visit and costs conversions. The eye can "open" in the hero entrance instead |
| D8 | **Rotating headline, marquee, drag carousels, custom cursor** | Rotating word: yes, with a pause control and a still for reduced motion. Drag carousel: phones only (desktop shows all three tiers). Custom cursor: skip |
| D9 | **Signature effects** to build first: torn-paper edges, split colour/B&W hero, eye-shaped video mask, line-drawn doodles | All four. **Hero: one photo split by a torn seam, colour left, black-and-white right.** The eye-mask film comes later, once you have a video for it |
| D10 | **Which theme to restyle** | The working theme **Personalise (review)**, which has all the recent fixes (live prices, NFC flow, cart, chat clearance). Home v3 is an older copy without them |
