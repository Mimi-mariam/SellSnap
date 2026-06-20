# Skill: API Route Scaffolder

> Use this skill whenever you create a new API route in SellSnap.
> Always load `.agents/rules/architecture.md` and `.agents/rules/security.md` alongside this.

---

## Route File Location

All API routes live under `app/api/` using Next.js App Router conventions:

```
app/api/
├── auth/
│   └── [...nextauth]/route.ts   ← NextAuth handler
├── products/
│   ├── route.ts                 ← GET (list), POST (create)
│   └── [id]/route.ts            ← GET, PATCH, DELETE
├── orders/
│   ├── route.ts                 ← GET (seller orders), POST (initiate)
│   └── verify/route.ts          ← GET (confirm payment)
└── webhooks/
    └── flutterwave/route.ts     ← POST (payment events)
```

---

## Standard Route Template

```ts
// app/api/[resource]/route.ts
import { type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from 'next-auth'
import { db } from '@/lib/db'

// ─── Validation Schemas ────────────────────────────────────────────────────────

const CreateResourceSchema = z.object({
  field: z.string().min(1).max(100).trim(),
})

// ─── GET ───────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    // 1. Auth check (omit for public routes)
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Parse query params if needed
    const { searchParams } = req.nextUrl
    const page = Number(searchParams.get('page') ?? '1')

    // 3. Database query
    const items = await db.resource.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      skip: (page - 1) * 20,
    })

    return Response.json({ data: items })

  } catch (error) {
    console.error('[GET /api/resource]', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── POST ──────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    // 1. Auth check
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Parse and validate body
    const body = await req.json()
    const parsed = CreateResourceSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    // 3. Business logic
    const item = await db.resource.create({
      data: {
        ...parsed.data,
        userId: session.user.id,
      },
    })

    return Response.json({ data: item }, { status: 201 })

  } catch (error) {
    console.error('[POST /api/resource]', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
```

---

## Dynamic Route Template (`[id]`)

```ts
// app/api/products/[id]/route.ts
import { auth } from 'next-auth'
import { db } from '@/lib/db'
import { NextRequest } from 'next/server'

type RouteContext = { params: Promise<{ id: string }> }

// ─── GET (single resource) ─────────────────────────────────────────────

export async function GET(req: NextRequest, { params }: RouteContext) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const product = await db.product.findFirst({
      where: { id, userId: session.user.id }, // scoped to owner
    })

    if (!product) {
      return Response.json({ error: 'Not found' }, { status: 404 })
    }

    return Response.json({ data: product })

  } catch (error) {
    console.error(`[GET /api/products]`, error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── PATCH ─────────────────────────────────────────────────────────────

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    // Ownership check before update
    const existing = await db.product.findFirst({
      where: { id, userId: session.user.id },
    })
    if (!existing) {
      return Response.json({ error: 'Not found' }, { status: 404 })
    }

    const body = await req.json()
    const UpdateProductSchema = z.object({
      name: z.string().min(1).max(200).trim().optional(),
      description: z.string().max(2000).optional(),
      price: z.number().int().positive().optional(),
    })
    const parsed = UpdateProductSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const updated = await db.product.update({
      where: { id },
      data: parsed.data,
    })

    return Response.json({ data: updated })

  } catch (error) {
    console.error(`[PATCH /api/products]`, error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── DELETE ────────────────────────────────────────────────────────────

export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const existing = await db.product.findFirst({
      where: { id, userId: session.user.id },
    })
    if (!existing) {
      return Response.json({ error: 'Not found' }, { status: 404 })
    }

    // Hard delete: only allow if product has no paid orders
    const paidOrders = await db.order.count({
      where: { productId: id, status: 'PAID' },
    })
    if (paidOrders > 0) {
      return Response.json({ error: 'Cannot delete product with paid orders' }, { status: 409 })
    }

    await db.product.delete({
      where: { id },
    })

    return new Response(null, { status: 204 })

  } catch (error) {
    console.error(`[DELETE /api/products]`, error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
```

---

## Public Routes (No Auth)

Product checkout page fetches product publicly:

```ts
// app/api/products/public/[slug]/route.ts
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params

    const product = await db.product.findUnique({
      where: { uniqueSlug: slug },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        imageUrl: true,
        uniqueSlug: true,
        // DO NOT select userId, or any seller PII
      },
    })

    if (!product) {
      return Response.json({ error: 'Product not available' }, { status: 404 })
    }

    return Response.json({ data: product })

  } catch (error) {
    console.error(`[GET /api/products/public]`, error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
```

---

## HTTP Status Code Reference

| Situation | Status |
|---|---|
| Success (data returned) | 200 |
| Resource created | 201 |
| No content (delete) | 204 |
| Validation error | 400 |
| Missing/invalid auth | 401 |
| Authenticated but not allowed | 403 |
| Resource not found | 404 |
| Conflict (duplicate tx_ref, slug) | 409 |
| External service error (FLW) | 502 |
| Unexpected server error | 500 |

---

## Response Shape

All routes return consistent shapes:

```ts
// Success
{ data: T }

// Error
{ error: string | ZodFlattenedError }
```

---

## Checklist Before Shipping a Route

- [ ] Auth check at the top of every protected handler
- [ ] Zod validation before any DB or external call
- [ ] Ownership scoped queries (user can only access their own resources)
- [ ] Correct HTTP status codes
- [ ] `try/catch` with `console.error` logging
- [ ] No secrets or sensitive fields returned to client
- [ ] Public routes use field `select` to limit exposed data
- [ ] Rate limiting considered for auth and payment routes
