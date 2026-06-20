---
trigger: always_on
---

# Architecture Rules

> Rule file for SellSnap. Load this before making any structural decisions,
> adding routes, or changing data models.

---

## Guiding Principle

SellSnap is **not** a general commerce platform. It is a focused, link-based selling tool. Every architectural decision must serve speed, simplicity, and conversion — not feature breadth.

---

## Application Architecture

### Next.js App Router Layout

```
app/
├── (auth)/                  ← Auth group — no dashboard layout
│   ├── login/page.tsx
│   └── signup/page.tsx
├── (dashboard)/             ← Protected seller area
│   ├── layout.tsx           ← Sidebar + auth guard
│   ├── page.tsx             ← Dashboard overview
│   ├── products/
│   │   ├── page.tsx         ← Product list
│   │   └── new/page.tsx     ← Create product form
│   └── orders/
│       └── page.tsx         ← Order list + status
├── p/
│   └── [slug]/
│       └── page.tsx         ← Public product checkout (SSR/ISR)
└── api/
    ├── auth/[...nextauth]/route.ts
    ├── products/
    │   ├── route.ts          ← GET (list), POST (create)
    │   ├── [id]/route.ts     ← GET, PATCH, DELETE
    │   └── upload/route.ts  ← POST — image upload
    ├── orders/
    │   └── route.ts          ← GET (seller's orders), POST (initiate)
    └── webhooks/
        └── flutterwave/
            └── route.ts      ← POST — Flutterwave webhook receiver
```

---

## Data Layer

### ORM: Prisma + PostgreSQL

All database access goes through `lib/db.ts`:

```ts
// lib/db.ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === 'development' ? ['query'] : [] })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
```

**Never** instantiate `PrismaClient` outside `lib/db.ts`.

### Schema Summary

```prisma
model User {
  id           String    @id @default(cuid())
  name         String
  email        String    @unique
  businessName String
  passwordHash String
  createdAt    DateTime  @default(now())
  products     Product[]
}

model Product {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  name        String
  description String
  price       Int      // stored in kobo (smallest unit), never Decimal
  imageUrl    String
  uniqueSlug  String   @unique
  createdAt   DateTime @default(now())
  orders      Order[]
}

model Order {
  id                   String      @id @default(cuid())
  productId            String
  product              Product     @relation(fields: [productId], references: [id])
  buyerEmail           String?
  amount               Int         // stored in kobo (smallest unit)
  status               OrderStatus @default(PENDING)
  transactionReference String      @unique  // CRITICAL for dedup
  createdAt            DateTime    @default(now())
  payment              Payment?
}

model Payment {
  id               String        @id @default(cuid())
  orderId          String        @unique
  order            Order         @relation(fields: [orderId], references: [id])
  gatewayReference String
  status           PaymentStatus @default(PENDING)
  paidAt           DateTime?
}

enum OrderStatus {
  PENDING
  PAID
  FAILED
}

enum PaymentStatus {
  PENDING
  SUCCESS
  FAILED
}
```

---

## Rendering Strategy

| Route | Strategy | Reason |
|---|---|---|
| `/p/[slug]` | SSR with minimal ISR (revalidate: 60) | Public, fast load for shared links |
| `/dashboard/*` | CSR (client components) | Auth-gated, dynamic data |
| `/api/*` | Node route handlers | Server-only logic |

**Product pages must load in under 1 second.** Use `generateStaticParams` for popular slugs and ISR for the rest.

---

## API Design

- All routes return `{ data, error }` shape
- HTTP status codes must be meaningful (200, 201, 400, 401, 403, 404, 409, 500)
- Validation with `zod` before any DB operation
- Auth check at the top of every protected route handler

```ts
// Standard API response shape
type ApiResponse<T> = {
  data?: T
  error?: string
}
```

---

## Error Handling Strategy

- Use a centralized error handler for API routes
- Prisma known errors mapped explicitly:
  - `P2002` (unique constraint) → 409 Conflict
  - `P2025` (record not found) → 404 Not Found
  - `P2003` (foreign key violation) → 400 Bad Request
- Unexpected errors logged server-side only; return generic message to client
- Client components handle errors via `try/catch` on mutations and `error` state from SWR/React Query

```ts
// Example API error handler
import { Prisma } from '@prisma/client'

export function handleApiError(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        return { error: 'Duplicate entry', status: 409 }
      case 'P2025':
        return { error: 'Not found', status: 404 }
      case 'P2003':
        return { error: 'Invalid reference', status: 400 }
      default:
        return { error: 'Database error', status: 500 }
    }
  }
  return { error: 'Something went wrong', status: 500 }
}
```

---

## Webhook Security

All webhooks from Flutterwave must be verified before processing:

```ts
// app/api/webhooks/flutterwave/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { env } from '@/lib/env'

function verifyFlutterwaveSignature(req: NextRequest): boolean {
  const hash = req.headers.get('verif-hash')
  if (!hash) return false
  return hash === env.FLW_SECRET_HASH
}

export async function POST(req: NextRequest) {
  const bodyText = await req.text()
  if (!verifyFlutterwaveSignature(req, bodyText)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }
  // Parse and process webhook...
}
```

- `FLW_SECRET_HASH` is configured in the Flutterwave dashboard and must match `env.FLW_SECRET_HASH`
- Never process a webhook without signature verification
- Always respond with 200 quickly; process async if needed

---

## Environment Variable Validation

Validate all required environment variables at startup using `zod`:

```ts
// lib/env.ts
import { z } from 'zod'

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXTAUTH_SECRET: z.string().min(32),
  NEXTAUTH_URL: z.string().url(),
  FLW_SECRET_KEY: z.string().startsWith('FLWSECK-'),
  FLW_PUBLIC_KEY: z.string().startsWith('FLWPUBK-'),
  FLW_SECRET_HASH: z.string().min(1),
  RESEND_API_KEY: z.string().optional(),
})

export const env = envSchema.parse(process.env)
```

- Import `env` from `lib/env.ts` instead of reading `process.env` directly in server code
- Validation runs once at server start; crashes fast on misconfiguration

---

## File Naming Conventions

| Type | Convention | Example |
|---|---|---|
| Pages | `page.tsx` | `app/dashboard/page.tsx` |
| Layouts | `layout.tsx` | `app/(dashboard)/layout.tsx` |
| API Routes | `route.ts` | `app/api/products/route.ts` |
| Components | PascalCase | `ProductCard.tsx` |
| Utilities | camelCase | `generateSlug.ts` |
| Types | PascalCase, co-located | `types.ts` |

---

## Slug Generation

```ts
import { nanoid } from 'nanoid'

export function generateSlug(productName: string): string {
  const base = productName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 30)
  return `${base}-${nanoid(6)}`
}
```

Slugs must be unique at the database level (`@unique` constraint) — always handle `P2002` Prisma error on creation.

---

## State Management

- **No global state library** (no Redux, Zustand) — use React Server Components + route-level fetching
- Dashboard data fetched via SWR or React Query for optimistic updates
- Form state managed with `react-hook-form` + `zod`

---

## Image Uploads

Product images are uploaded to an object storage service (e.g., Cloudinary or Supabase Storage). The `imageUrl` stored in the DB is always a full HTTPS URL — never a local path.

Upload flow:
1. Client selects file
2. `POST /api/products/upload` streams to storage
3. Storage returns URL
4. URL submitted with product form

---

## Prohibited Patterns

- ❌ Direct database calls in client components — use API routes or server actions
- ❌ `PrismaClient` instantiated outside `lib/db.ts`
- ❌ Secrets read in client components
- ❌ Payment verification logic on the client side
- ❌ Paystack references anywhere in the codebase
- ❌ Storing money as `Decimal` or `Float` — always use `Int` for amounts in kobo