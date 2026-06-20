# Skill: Component Builder

> Use this skill whenever you scaffold a new UI component for SellSnap.
> Always load `tokens/colors.css` and `tokens/typography.css` (design token source of truth) alongside this skill.

---

## When to Use This Skill

- Creating a new React component in `components/`
- Extracting repeated UI into a reusable component
- Building a page-level layout component

---

## Component Categories

| Category | Path | Description |
|---|---|---|
| `ui/` | `components/ui/` | Primitives: Button, Input, Badge, Card, Skeleton, Toast |
| `product/` | `components/features/product/` | ProductCard, ProductForm, ProductImageUpload |
| `checkout/` | `components/features/checkout/` | PayButton, CheckoutForm, ConfirmationCard |
| `dashboard/` | `components/features/dashboard/` | OrderTable, StatsCard, ProductList, EmptyState |
| `layout/` | `components/features/layout/` | Sidebar, TopNav, PageHeader, MobileNav |
| `order/` | `components/features/order/` | OrderCard, OrderStatusBadge |

---

## Standard Component Template

```tsx
/**
 * ComponentName
 *
 * Brief description of what this component does and where it's used.
 *
 * @example
 * <ComponentName prop="value" />
 */

import { type FC } from 'react'
import { cn } from '@/lib/utils'
import styles from './ComponentName.module.css'

// ─── Types ─────────────────────────────────────────────────────────────────────

type ComponentNameProps = {
  /** Required prop description */
  requiredProp: string
  /** Optional prop with default */
  optionalProp?: boolean
  /** Additional class names (merged with root class) */
  className?: string
}

// ─── Constants ─────────────────────────────────────────────────────────────────

// (Add any constants specific to this component here)

// ─── Component ─────────────────────────────────────────────────────────────────

export const ComponentName: FC<ComponentNameProps> = ({
  requiredProp,
  optionalProp = false,
  className,
}) => {
  return (
    <div className={cn(styles.root, className)}>
      {/* content */}
    </div>
  )
}
```

### Paired CSS Module (`ComponentName.module.css`)
```css
.root {
  /* All values reference design tokens from tokens/colors.css / tokens/typography.css */
  background-color: var(--surface-0);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-float);
  overflow: hidden;
}
```

### `cn` Utility (in `lib/utils.ts`)
No Tailwind dependencies — uses only `clsx` for class merging:
```ts
import { clsx, type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}
```

---

## Key Components Reference

### ProductCard (Public Product Page)
```tsx
// components/features/product/ProductCard.tsx
import { formatPrice } from '@/lib/utils'
import type { Product } from '@/types'
import styles from './ProductCard.module.css'

type Props = { product: Product }

export function ProductCard({ product }: Props) {
  return (
    <div className={styles.card}>
      <div className={styles.imageContainer}>
        <img
          src={product.imageUrl}
          alt={product.name}
          className={styles.image}
        />
      </div>
      <div className={styles.info}>
        <h1 className={styles.title}>{product.name}</h1>
        <p className={styles.price}>{formatPrice(Number(product.price))}</p>
        <p className={styles.description}>{product.description}</p>
      </div>
    </div>
  )
}
```
Paired CSS Module (`ProductCard.module.css`):
```css
.card {
  background-color: var(--surface-0);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-float);
  overflow: hidden;
}
.imageContainer {
  aspect-ratio: 1 / 1;
  width: 100%;
  background-color: var(--surface-100);
}
.image {
  object-fit: cover;
  width: 100%;
  height: 100%;
}
.info {
  padding: var(--spacing-5);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
}
.title {
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  font-weight: var(--font-bold);
  color: var(--ink-primary);
  line-height: var(--leading-tight);
}
.price {
  font-family: var(--font-display);
  font-size: var(--text-3xl);
  font-weight: var(--font-bold);
  color: var(--brand-500);
}
.description {
  font-size: var(--text-sm);
  color: var(--ink-secondary);
  line-height: var(--leading-relaxed);
}
```

### StatsCard (Dashboard)
```tsx
// components/features/dashboard/StatsCard.tsx
import { type LucideIcon } from 'lucide-react'
import styles from './StatsCard.module.css'

type Props = {
  label: string
  value: string | number
  icon: LucideIcon
  trend?: { direction: 'up' | 'down'; label: string }
}

export function StatsCard({ label, value, icon: Icon, trend }: Props) {
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <span className={styles.label}>{label}</span>
        <div className={styles.iconContainer}>
          <Icon className={styles.icon} />
        </div>
      </div>
      <p className={styles.value}>{value}</p>
      {trend && (
        <p className={`${styles.trend} ${trend.direction === 'up' ? styles.trendUp : styles.trendDown}`}>
          {trend.direction === 'up' ? '↑' : '↓'} {trend.label}
        </p>
      )}
    </div>
  )
}
```

### EmptyState
```tsx
// components/features/dashboard/EmptyState.tsx
import { type LucideIcon } from 'lucide-react'
import styles from './EmptyState.module.css'

type Props = {
  icon: LucideIcon
  title: string
  description: string
  action?: React.ReactNode
}

export function EmptyState({ icon: Icon, title, description, action }: Props) {
  return (
    <div className={styles.container}>
      <Icon className={styles.icon} />
      <h3 className={styles.title}>{title}</h3>
      <p className={styles.description}>{description}</p>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}
```

---

## Client vs Server Decision Tree

```
Does the component need:
  useState / useEffect / useRef?  →  'use client'
  onClick / onChange handlers?    →  'use client'
  Browser APIs?                   →  'use client'
  
  Otherwise → Server Component (no directive needed)
```

---

## Skeleton Pattern

Every data-dependent component must export a `Skeleton` variant using CSS Modules (no Tailwind):

```tsx
// components/features/product/ProductCardSkeleton.tsx
import styles from './ProductCardSkeleton.module.css'

export function ProductCardSkeleton() {
  return (
    <div className={styles.skeletonCard}>
      <div className={styles.skeletonImage} />
      <div className={styles.skeletonContent}>
        <div className={`${styles.skeletonLine} ${styles.skeletonLineMedium}`} />
        <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
        <div className={`${styles.skeletonLine} ${styles.skeletonLineLong}`} />
      </div>
    </div>
  )
}
```
Paired CSS Module (`ProductCardSkeleton.module.css`):
```css
.skeletonCard {
  background-color: var(--surface-0);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-float);
  overflow: hidden;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
.skeletonImage {
  aspect-ratio: 1 / 1;
  background-color: var(--surface-200);
}
.skeletonContent {
  padding: var(--spacing-5);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
}
.skeletonLine {
  height: var(--spacing-6);
  background-color: var(--surface-200);
  border-radius: var(--radius-default);
}
.skeletonLineShort { width: 33%; }
.skeletonLineMedium { width: 75%; }
.skeletonLineLong { width: 100%; }
```

---

## Checklist Before Submitting a Component

- [ ] TypeScript types defined for all props (strict mode compliant)
- [ ] `className` prop accepted with `cn()` merge for composability
- [ ] Skeleton variant exported if component fetches or displays data
- [ ] Touch targets ≥ 44px for interactive elements
- [ ] Only `'use client'` if strictly necessary
- [ ] No hardcoded colours — uses CSS custom properties from `tokens/colors.css` and `tokens/typography.css`
- [ ] JSDoc comment at top with `@example`
- [ ] Uses CSS Modules for styling (no inline utility classes)
- [ ] Folder path matches AGENTS.md structure (`components/ui/` or `components/features/[category]/`)
- [ ] Price values use `formatPrice` from `@/lib/utils` to convert kobo to Naira
