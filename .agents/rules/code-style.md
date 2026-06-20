---
trigger: always_on
---

# Code Style Rules

> Load this rule file any time you write TypeScript or React code for SellSnap.

---

## Language & Compiler

- **TypeScript strict mode** — `"strict": true` in `tsconfig.json`
- No `any` types — use `unknown` and narrow, or define a proper type
- No `// @ts-ignore` — fix the type error properly
- Target: ES2022

---

## TypeScript Conventions

### Types vs Interfaces

Use `type` for unions, intersections, and simple object shapes.  
Use `interface` only when you need declaration merging (rare).

```ts
// ✅ Good
type OrderStatus = 'PENDING' | 'PAID' | 'FAILED'

type Product = {
  id: string
  name: string
  price: number
  slug: string
}

// ❌ Avoid interface for plain data shapes
interface Product { ... }
```

### Explicit Return Types on API Functions

```ts
// ✅ Always type route handlers and service functions
async function getProduct(slug: string): Promise<Product | null> { ... }

// ❌ Avoid inferred return types for non-trivial functions
async function getProduct(slug: string) { ... }
```

### Enums → Use String Literal Unions

```ts
// ✅ Preferred
type OrderStatus = 'PENDING' | 'PAID' | 'FAILED'

// ❌ Avoid TypeScript enums (runtime artifact, poor tree-shaking)
enum OrderStatus { PENDING, PAID, FAILED }
```

---

## React & Next.js Conventions

### Server vs Client Components

- Default to **Server Components** — only add `'use client'` when you need:
  - `useState`, `useEffect`, `useRef`
  - Browser APIs
  - Event handlers that can't be passed as props

```tsx
// ✅ Server Component (no directive needed)
export async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProductBySlug(params.slug)
  return <ProductCard product={product} />
}

// ✅ Client Component — only when needed
'use client'
export function PayButton({ productId }: { productId: string }) {
  const [loading, setLoading] = useState(false)
  ...
}
```

### Component Structure

```tsx
// Order within a component file:
// 1. Imports
// 2. Types
// 3. Constants
// 4. Component function
// 5. Subcomponents (if small and tightly coupled)
// 6. Export

type Props = {
  product: Product
  onPay: () => void
}

const CURRENCY_SYMBOL = '₦'

export function ProductCard({ product, onPay }: Props) {
  return (
    <div className={styles.card}>
      ...
    </div>
  )
}
```

### Async Data in Components

```tsx
// ✅ Use async server components for data fetching
export default async function DashboardPage() {
  const orders = await getSellerOrders()
  return <OrderList orders={orders} />
}

// ❌ Never fetch in useEffect unless truly necessary
useEffect(() => {
  fetch('/api/orders').then(...)
}, [])
```

---

## Validation

All user input validated with **Zod** before any database or payment operation.

```ts
import { z } from 'zod'

export const CreateProductSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().min(10).max(1000),
  price: z.number().positive().multipleOf(0.01).transform((val) => Math.round(val * 100)), // Convert Naira to kobo
  imageUrl: z.string().url(),
})

export type CreateProductInput = z.infer<typeof CreateProductSchema>
```

---

## Error Handling

### API Routes

```ts
export async function POST(req: Request) {
  try {
    const body = await req.json()
    const parsed = CreateProductSchema.safeParse(body)

    if (!parsed.success) {
      return Response.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const product = await createProduct(parsed.data)
    return Response.json({ data: product }, { status: 201 })

  } catch (error) {
    console.error('[POST /api/products]', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
```

### Client-Side Error Display

- Use toast notifications for transient errors (success/failure of actions)
- Use inline field errors for form validation
- Never show raw error messages from the server to the user — map them to friendly strings

---

## Naming Conventions

| Thing | Convention | Example |
|---|---|---|
| Variables | camelCase | `productSlug`, `orderStatus` |
| Functions | camelCase | `generateSlug()`, `verifyPayment()` |
| Components | PascalCase | `ProductCard`, `PayButton` |
| Types | PascalCase | `Product`, `OrderStatus` |
| Constants | UPPER_SNAKE_CASE | `MAX_PRODUCT_NAME_LENGTH` |
| Files (components) | PascalCase | `ProductCard.tsx` |
| Files (utilities/hooks) | camelCase | `useProduct.ts`, `formatPrice.ts` |
| API route files | lowercase | `route.ts` |

---

## Formatting

- **Prettier** enforced — 2 space indent, single quotes, trailing commas
- **ESLint** with `next/core-web-vitals` + `@typescript-eslint/recommended`
- Max line length: 100 characters
- Always use `const` over `let`; never `var`

---

## Styling

- **CSS Modules only** — use `.module.css` files co-located with components
- **Design tokens** from `tokens/colors.css` and `tokens/typography.css` — never hardcode colors or font values
- No Tailwind utility classes — use CSS custom properties via `var(--token-name)`

```tsx
// ✅ Good — CSS Modules
import styles from './ProductCard.module.css'

export function ProductCard() {
  return <div className={styles.card}>...</div>
}

// ❌ Avoid — Tailwind or inline styles
<div className="bg-blue-500 p-4">...</div>
```

---

## Imports

```ts
// Order: External → Internal → Types
import { useState } from 'react'
import { z } from 'zod'

import { db } from '@/lib/db'
import { generateSlug } from '@/lib/utils'

import type { Product } from '@/types'
```

Use `@/` path alias for all internal imports — no relative `../../` climbing.

---

## Utility Functions

Common utilities live in `lib/utils.ts`:

```ts
// Format price in Naira (accepts kobo, converts automatically)
export function formatPrice(amountInKobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
  }).format(amountInKobo / 100)
}

// Truncate text
export function truncate(str: string, length: number): string {
  return str.length > length ? `${str.slice(0, length)}…` : str
}
```

---

## Component Export Style

- Use **named exports** for components: `export function ProductCard() {}`
- No default exports for any file type (components, utilities, or config)
- This enables better tree-shaking and consistent import patterns

```tsx
// ✅ Good
export function ProductCard() { ... }

// ❌ Avoid
export default function ProductCard() { ... }
```

---

## Testing Conventions

- Tests live in `__tests__` folders co-located with feature code, or `*.test.ts(x)` files
- Use Jest or Vitest for unit tests, React Testing Library for components
- API routes tested with `next-test-api-route-handler` or similar
- Naming: `ComponentName.test.tsx`, `utilityName.test.ts`

---

## Pre-commit Tooling

- **Husky** for git hooks
- **lint-staged** to run Prettier + ESLint + typecheck only on staged files

```json
// package.json (partial)
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.css": ["prettier --write"]
  }
}
```

---

## Prohibited Patterns

- ❌ `console.log` in production code — use structured logging or remove
- ❌ `any` types
- ❌ Inline styles or Tailwind classes — use CSS Modules with design tokens
- ❌ `fetch` without error handling
- ❌ Hardcoded secrets or API keys anywhere in source
- ❌ `default export` for any file — always use named exports
- ❌ `.ts`/`interface` for plain data shapes — use `type`
