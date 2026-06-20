---
trigger: always_on
---

# Rule: Design System

## Token Files Are the Source of Truth

The project has one design token file. The agent must never modify it:

- `tokens/tokens.css` — all color values, font sizes, weights, line heights, and font families

The token file exports CSS custom properties (CSS variables) available globally via `:root`. Dark theme support is handled automatically via `@media (prefers-color-scheme: dark)`.

## Mandatory: Use CSS Variables, Never Raw Values

The agent must never write hardcoded color values or typography values anywhere in this codebase.

**Wrong:**
```css
color: #1a1a1a;
font-size: 16px;
font-family: 'Inter', sans-serif;
background: #f5f5f5;
```

**Correct:**
```css
color: var(--color-on-surface);
font-size: var(--font-body-large-font-size);
font-family: var(--font-body-large-font-family);
background: var(--color-surface);
```

Before writing any style value, check `tokens/tokens.css`. If a variable exists for what you need, use it. If it does not exist, ask before inventing a new value.

## Available Color Tokens

Reference: `tokens/tokens.css`

| Token | Usage |
|---|---|
| `--color-primary` | Primary actions, links |
| `--color-on-primary` | Text/icons on primary background |
| `--color-primary-container` | Subtle primary backgrounds |
| `--color-on-primary-container` | Text on primary containers |
| `--color-secondary` | Secondary actions |
| `--color-on-secondary` | Text/icons on secondary |
| `--color-tertiary` | Accent elements |
| `--color-on-tertiary` | Text/icons on tertiary |
| `--color-background` | Page background |
| `--color-on-background` | Default text on background |
| `--color-surface` | Card, modal, surface backgrounds |
| `--color-on-surface` | Default text on surfaces |
| `--color-surface-variant` | Alternate surface variant |
| `--color-on-surface-variant` | Muted text on surfaces |
| `--color-outline` | Borders, dividers |
| `--color-outline-variant` | Subtle borders |
| `--color-error` | Error states |
| `--color-on-error` | Text on error |
| `--color-error-container` | Error background containers |

## Typography Scale

All typography tokens use the pattern `--font-{role}-{property}`:

| Role | Font Size Token | Line Height | Weight | Usage |
|---|---|---|---|---|
| Display Large | `--font-display-large-font-size` (62px) | 93px | 500 | Hero headlines |
| Display Medium | `--font-display-medium-font-size` (56px) | 84px | 400 | Section headers |
| Display Small | `--font-display-small-font-size` (44px) | 66px | 400 | Page titles |
| Headline Large | `--font-headline-large-font-size` (38px) | 57px | 500 | Major headings |
| Headline Medium | `--font-headline-medium-font-size` (32px) | 48px | 500 | Section headings |
| Headline Small | `--font-headline-small-font-size` (28px) | 42px | 500 | Sub-headings |
| Title Large | `--font-title-large-font-size` (28px) | 42px | 500 | Card titles |
| Title Medium | `--font-title-medium-font-size` (18px) | 27px | 500 | List headers |
| Title Small | `--font-title-small-font-size` (16px) | 24px | 500 | Small headers |
| Body Large | `--font-body-large-font-size` (16px) | 24px | 400 | Default body text |
| Body Medium | `--font-body-medium-font-size` (14px) | 21px | 400 | Secondary text |
| Body Small | `--font-body-small-font-size` (12px) | 18px | 400 | Captions, labels |
| Label Large | `--font-label-large-font-size` (14px) | 21px | 500 | Button text |
| Label Small | `--font-label-small-font-size` (11px) | 16.5px | 500 | Tag, badge text |

Font family is consistent: `--font-body-large-font-family: Inter`

## Spacing Scale

Use multiples of 4px for all spacing (margin, padding, gap). Do not use arbitrary values.

Define spacing tokens in your CSS Modules as needed:
```css
/* Example usage */
.card {
  padding: 16px;
  gap: 12px;
  margin-bottom: 24px;
}
```

Allowed values: `4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`, `64px`

## Border Radius

The product has a consistent border radius. Use these values only:

```css
/* Small elements (badges, tags) */
.badge {
  border-radius: 4px;
}

/* Buttons and inputs */
.button, .input {
  border-radius: 8px;
}

/* Cards and modals */
.card, .modal {
  border-radius: 12px;
}
```

## Dark Mode

Dark mode is handled automatically via the token file's `@media (prefers-color-scheme: dark)` block. No additional CSS is needed — just use the tokens.

```css
/* ✅ This automatically adapts to dark mode */
background: var(--color-surface);
color: var(--color-on-surface);

/* ❌ Don't manually check color scheme */
@media (prefers-color-scheme: dark) {
  background: #333; /* Wrong */
}
```

## Styling Method

- All component styles use CSS Modules (`.module.css` files).
- No inline `style={{}}` props except for truly dynamic values that cannot be expressed in CSS (e.g., a progress bar width driven by a number).
- No Tailwind. No styled-components. CSS Modules only.

## Mobile-First

SellSnap users are primarily on mobile. Every component must be built mobile-first:

- Default styles target mobile (small screens).
- Use `@media (min-width: 768px)` to layer in desktop styles.
- Touch targets must be a minimum of 44px tall.
- The product checkout page (`/p/[slug]`) must be fully functional on a 375px viewport.