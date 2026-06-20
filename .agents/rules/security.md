---
trigger: always_on
---

# Security Rules

> Load this rule file whenever you work on payment routes, auth, webhooks, or any handler that touches user input.

---

## Core Principle

SellSnap handles real money for real sellers. Security is non-negotiable. Every input is untrusted. Every payment must be verified server-side. Every secret stays on the server.

---

## Authentication & Sessions

### Implementation: NextAuth.js (JWT Strategy)

```ts
// lib/auth.ts
import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    CredentialsProvider({
      async authorize(credentials) {
        const user = await db.user.findUnique({
          where: { email: credentials.email as string }
        })
        if (!user) return null
        const valid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        )
        return valid ? user : null
      }
    })
  ],
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  }
})
```

### Password Rules

- Hash with `bcrypt`, cost factor **12**
- Minimum 8 characters enforced at schema level (Zod) AND database level
- Never log passwords, never store plaintext
- Never return `passwordHash` in API responses

```ts
// When returning user data, always omit passwordHash
const { passwordHash, ...safeUser } = user
return safeUser
```

### Protected Route Pattern

```ts
// In every dashboard API route — check session first
import { auth } from '@/lib/auth'

export async function GET(req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // Proceed...
}
```

### Session Type Extension

Extend NextAuth types to include `user.id`:

```ts
// types/next-auth.d.ts
import { DefaultSession } from 'next-auth'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
    } & DefaultSession['user']
  }
}
```

---

## Input Validation

**Every** API route validates input with Zod before touching the database or any external service.

```ts
const CreateProductSchema = z.object({
  name:        z.string().min(2).max(100).trim(),
  description: z.string().min(10).max(1000).trim(),
  price:       z.number().positive().multipleOf(0.01).max(10_000_000).transform((val) => Math.round(val * 100)), // Naira to kobo
  imageUrl:    z.string().url().startsWith('https://'),
})

const parsed = CreateProductSchema.safeParse(body)
if (!parsed.success) {
  return Response.json({ error: parsed.error.flatten() }, { status: 400 })
}
```

Rules:
- `.trim()` all string inputs
- Reject non-HTTPS image URLs
- Validate price bounds in Naira (max ₦10,000,000 = 1 billion kobo, stored as Int)
- Sanitize before any string interpolation into SQL (Prisma handles this, but never use raw queries with user input)

---

## Payment Security

### Flutterwave Secret Key

- **Never** expose `FLW_SECRET_KEY` to the client
- **Never** include it in `NEXT_PUBLIC_*` variables
- All Flutterwave API calls go through server-side route handlers only

```ts
// ✅ Server-side only
const FLW_SECRET_KEY = process.env.FLW_SECRET_KEY // server component / route handler

// ❌ NEVER
const FLW_SECRET_KEY = process.env.NEXT_PUBLIC_FLW_SECRET_KEY
```

### Payment Initiation

The client receives only a payment link/redirect URL — never raw credentials.

```ts
// POST /api/orders — creates order + returns Flutterwave payment URL
export async function POST(req: Request) {
  // 1. Validate input
  // 2. Check product exists and is active
  // 3. Create order with status PENDING + unique tx_ref
  // 4. Call Flutterwave initiate payment API server-side
  // 5. Return { paymentUrl } to client
}
```

### Transaction Reference

Every order generates a unique `tx_ref` before payment:

```ts
import { nanoid } from 'nanoid'

function generateTxRef(productSlug: string): string {
  return `sellsnap-${productSlug}-${nanoid(10)}-${Date.now()}`
}
```

This reference is stored in `Order.transactionReference` with a `@unique` constraint.

### Payment Verification (CRITICAL)

**Never trust the client's report of payment success.**  
Always verify via Flutterwave's server-side verification endpoint.

```ts
// lib/flutterwave.ts
export async function verifyTransaction(transactionId: string) {
  const res = await fetch(
    `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
    {
      headers: {
        Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
      },
    }
  )
  const data = await res.json()
  return data
}
```

Verification checklist before confirming an order:
1. ✅ `data.status === 'successful'`
2. ✅ `data.data.tx_ref` matches the order's `transactionReference`
3. ✅ `data.data.amount >= order.amount` (prevents undercharging attacks)
4. ✅ `data.data.currency === 'NGN'`
5. ✅ Order is still in `PENDING` status (not already paid)

---

## Webhook Security

### Flutterwave Webhook Signature Verification

All incoming webhook requests to `/api/webhooks/flutterwave` must be verified using the `x-flw-signature` header:

```ts
import crypto from 'crypto'

export function verifyFlutterwaveWebhook(
  payload: string,
  signature: string
): boolean {
  const hash = crypto
    .createHmac('sha256', process.env.FLW_SECRET_HASH!)
    .update(payload)
    .digest('hex')
  return hash === signature
}
```

```ts
// app/api/webhooks/flutterwave/route.ts
export async function POST(req: Request) {
  const payload = await req.text()
  const signature = req.headers.get('x-flw-signature') ?? ''

  if (!verifyFlutterwaveWebhook(payload, signature)) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 })
  }

  const event = JSON.parse(payload)
  // Process event...
}
```

**Never** process webhook events without signature verification.
**Note**: `verif-hash` header is for Flutterwave redirect (not webhooks). Webhooks use `x-flw-signature`.

---

## Duplicate Transaction Prevention

Before confirming any payment, check for existing paid orders with the same `tx_ref`:

```ts
const existingOrder = await db.order.findUnique({
  where: { transactionReference: txRef }
})

if (existingOrder?.status === 'PAID') {
  // Already processed — return 200 to stop Flutterwave retrying
  return Response.json({ message: 'Already processed' }, { status: 200 })
}
```

The `@unique` constraint on `transactionReference` provides a database-level safety net.

---

## Data Exposure Rules

| Field | Exposed to client? |
|---|---|
| `passwordHash` | ❌ Never |
| `FLW_SECRET_KEY` | ❌ Never |
| `FLW_SECRET_HASH` | ❌ Never |
| `buyerEmail` | ✅ Only to the product's seller |
| `transactionReference` | ✅ Seller dashboard only |
| `User.email` | ✅ Own profile only |

---

## Environment Variable Hygiene

```env
# Server-only (never NEXT_PUBLIC_)
FLW_SECRET_KEY=
FLW_SECRET_HASH=
DATABASE_URL=
NEXTAUTH_SECRET=

# Safe for client
NEXT_PUBLIC_FLW_PUBLIC_KEY=
NEXT_PUBLIC_APP_URL=
```

Audit: run `grep -r "NEXT_PUBLIC_FLW_SECRET" .` — result must always be empty.

---

## Rate Limiting

Apply rate limiting to:
- `POST /api/auth/signup` — max 5 requests/minute per IP
- `POST /api/orders` — max 10 requests/minute per IP
- `POST /api/webhooks/flutterwave` — signature check is the primary guard

For MVP, use a simple in-memory Map with cleanup. For production, use Upstash Rate Limit or Vercel KV:

```ts
// lib/ratelimit.ts (simple in-memory example)
const requests = new Map<string, { count: number; resetAt: number }>()

export function rateLimit(ip: string, max: number, windowMs: number): boolean {
  const now = Date.now()
  const record = requests.get(ip)

  if (!record || now > record.resetAt) {
    requests.set(ip, { count: 1, resetAt: now + windowMs })
    return true
  }

  if (record.count >= max) return false

  record.count++
  return true
}
```

---

## CSRF Protection

NextAuth.js JWT strategy requires CSRF token validation for state-changing operations:

- NextAuth automatically handles CSRF for its own routes (`/api/auth/*`)
- For custom mutation routes (POST, PATCH, DELETE), ensure:
  - SameSite cookies are used (NextAuth default: `SameSite=Lax`)
  - For API routes called from client components, include CSRF token in headers
  - Use `getCsrfToken()` from NextAuth in client to fetch token before POST requests

```ts
// Client-side example
import { getCsrfToken } from 'next-auth/react'

const csrfToken = await getCsrfToken()
await fetch('/api/products', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': csrfToken!,
  },
  body: JSON.stringify(data),
})
```

## CORS

Webhook endpoint must reject requests from unexpected origins. All other API routes are same-origin by default in Next.js.

---

## Prohibited Security Patterns

- ❌ Trusting client-supplied payment status (`?status=success` in query params)
- ❌ Processing webhooks without signature verification
- ❌ Storing card details of any kind
- ❌ Logging full request bodies (may contain sensitive payment data)
- ❌ Using `Math.random()` for transaction references — use `nanoid`
- ❌ Raw SQL with user input
- ❌ Catching errors silently without logging to server monitoring