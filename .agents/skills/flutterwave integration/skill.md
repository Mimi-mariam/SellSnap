# Skill: Flutterwave Integration

> Use this skill whenever you need to initiate payments, verify transactions, or handle Flutterwave webhooks in SellSnap.

---

## Overview

SellSnap uses **Flutterwave** as its sole payment gateway. All payment flows use Flutterwave's Standard (redirect) checkout.

Payment flow:
```
Client → POST /api/orders → Create Order (PENDING) → Initiate FLW Payment → Return paymentUrl
Client → Redirect to paymentUrl
Buyer → Completes payment on Flutterwave hosted page
Flutterwave → Webhook → POST /api/webhooks/flutterwave → Verify → Update Order → Notify Seller
Client → Optional redirect back → GET /api/orders/verify?tx_ref=... → Show confirmation
```

---

## Environment Variables

```env
NEXT_PUBLIC_FLW_PUBLIC_KEY=FLWPUBK-xxxx     # Safe for client
FLW_SECRET_KEY=FLWSECK-xxxx                  # Server only — NEVER expose
FLW_SECRET_HASH=your-webhook-secret          # Server only — matches AGENTS.md
NEXT_PUBLIC_APP_URL=https://sellsnap.app
FLW_BASE_URL=https://api.flutterwave.com/v3  # Optional override for testing
```

---

## Core Library: `lib/flutterwave.ts`

```ts
const FLW_BASE_URL = process.env.FLW_BASE_URL ?? 'https://api.flutterwave.com/v3'

const FLW_TIMEOUT_MS = 15000

function getSecretKey(): string {
  const key = process.env.FLW_SECRET_KEY
  if (!key) throw new Error('FLW_SECRET_KEY is not set')
  return key
}

function flwFetch(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    signal: AbortSignal.timeout(FLW_TIMEOUT_MS),
  })
}

// ─── Initiate Standard Checkout ───────────────────────────────────────────────

export type InitiatePaymentParams = {
  txRef: string
  // Amount in Naira (the main currency unit), NOT kobo.
  // Convert from kobo before passing: amount = product.priceInKobo / 100
  amount: number
  currency?: string
  customerEmail: string
  customerName?: string
  productName: string
  redirectUrl: string
  meta?: Record<string, string>
}

export type InitiatePaymentResult = {
  status: 'success' | 'error'
  paymentLink?: string
  message?: string
}

export async function initiatePayment(
  params: InitiatePaymentParams
): Promise<InitiatePaymentResult> {
  const {
    txRef,
    amount,
    currency = 'NGN',
    customerEmail,
    customerName = 'Customer',
    productName,
    redirectUrl,
    meta = {},
  } = params

  const payload = {
    tx_ref: txRef,
    amount,
    currency,
    redirect_url: redirectUrl,
    customer: {
      email: customerEmail,
      name: customerName,
    },
    customizations: {
      title: productName,
      logo: `${process.env.NEXT_PUBLIC_APP_URL}/logo.png`,
    },
    meta,
  }

  const res = await flwFetch(`${FLW_BASE_URL}/payments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    return { status: 'error', message: `Flutterwave request failed: ${res.status}` }
  }

  const data = await res.json()

  if (data.status !== 'success') {
    return { status: 'error', message: data.message }
  }

  return { status: 'success', paymentLink: data.data.link }
}

// ─── Verify Transaction ────────────────────────────────────────────────────────

export type VerifyTransactionResult = {
  verified: boolean
  status?: string
  amount?: number
  currency?: string
  txRef?: string
  flwRef?: string
  paymentType?: string
}

export async function verifyTransaction(
  transactionId: string
): Promise<VerifyTransactionResult> {
  const res = await flwFetch(
    `${FLW_BASE_URL}/transactions/${transactionId}/verify`,
    {
      headers: {
        Authorization: `Bearer ${getSecretKey()}`,
      },
      cache: 'no-store',
    }
  )

  if (!res.ok) {
    return { verified: false, status: `Flutterwave request failed: ${res.status}` }
  }

  const data = await res.json()

  if (data.status !== 'success' || data.data.status !== 'successful') {
    return { verified: false, status: data.data?.status }
  }

  return {
    verified: true,
    status:      data.data.status,
    amount:      data.data.amount,
    currency:    data.data.currency,
    txRef:       data.data.tx_ref,
    flwRef:      data.data.flw_ref,
    paymentType: data.data.payment_type,
  }
}
```

---

## Initiating a Payment (API Route)

```ts
// app/api/orders/route.ts
import { nanoid } from 'nanoid'
import { db } from '@/lib/db'
import { initiatePayment } from '@/lib/flutterwave'
import { z } from 'zod'

const InitiateOrderSchema = z.object({
  productSlug: z.string(),
  buyerEmail:  z.string().email(),
  buyerName:   z.string().min(1).max(100).optional(),
})

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const parsed = InitiateOrderSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { productSlug, buyerEmail, buyerName } = parsed.data

    // 1. Fetch product
    const product = await db.product.findUnique({
      where: { uniqueSlug: productSlug },
    })
    if (!product) {
      return Response.json({ error: 'Product not found' }, { status: 404 })
    }

    // 2. Generate unique tx_ref
    const txRef = `sellsnap-${productSlug}-${nanoid(10)}-${Date.now()}`

    // 3. Create PENDING order
    const order = await db.order.create({
      data: {
        productId:            product.id,
        buyerEmail,
        amount:               product.price,
        status:               'PENDING',
        transactionReference: txRef,
      },
    })

    // 4. Initiate Flutterwave payment
    // Amount is stored in kobo (smallest unit), Flutterwave expects Naira
    const result = await initiatePayment({
      txRef,
      amount:        Number(product.price) / 100,
      customerEmail: buyerEmail,
      customerName:  buyerName,
      productName:   product.name,
      redirectUrl:   `${process.env.NEXT_PUBLIC_APP_URL}/checkout/confirm?tx_ref=${txRef}`,
      meta:          { orderId: order.id, productId: product.id },
    })

    if (result.status === 'error') {
      return Response.json({ error: result.message }, { status: 502 })
    }

    return Response.json({ data: { paymentUrl: result.paymentLink, orderId: order.id } }, { status: 201 })

  } catch (error) {
    console.error('[POST /api/orders]', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
```

---

## Webhook Handler

```ts
// app/api/webhooks/flutterwave/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    // 1. Verify webhook signature
    const headerHash = req.headers.get('verif-hash')
    const secretHash = process.env.FLW_SECRET_HASH

    if (!headerHash || headerHash !== secretHash) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const body = await req.json()
    const { event, data } = body

    if (event !== 'charge.completed') {
      return NextResponse.json({ status: 'ignored' })
    }

    const { tx_ref, status, amount, currency, flw_ref } = data

    // 2. Find the order by transaction reference
    const order = await db.order.findUnique({
      where: { transactionReference: tx_ref },
      include: { product: true },
    })

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    // Idempotency: already processed
    if (order.status === 'PAID') {
      return NextResponse.json({ status: 'already processed' })
    }

    // 3. Verify amount and currency server-side
    const expectedAmount = order.amount / 100 // order.amount is in kobo
    if (status !== 'successful' || amount < expectedAmount - 0.01 || currency !== 'NGN') {
      await db.order.update({
        where: { id: order.id },
        data: { status: 'FAILED' },
      })
      return NextResponse.json({ status: 'payment failed or amount mismatch' })
    }

    // 4. Update order status atomically
    await db.order.update({
      where: { id: order.id },
      data: {
        status: 'PAID',
        payment: {
          create: {
            gatewayReference: flw_ref,
            status: 'successful',
            paidAt: new Date(),
          },
        },
      },
    })

    return NextResponse.json({ status: 'ok' })
  } catch (error) {
    console.error('[Webhook]', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
```

Key rules:
1. Verify `verif-hash` header matches `FLW_SECRET_HASH` before processing
2. Re-verify transaction amount and currency server-side (order.amount is in kobo, convert before comparing)
3. Check for duplicate processing via order status idempotency
4. Update order and create payment record atomically

---

## Client-Side: Pay Button

```tsx
'use client'

import { useState } from 'react'
import styles from '@/components/features/checkout/PayButton.module.css'

type PayButtonProps = {
  productSlug: string
  priceInKobo: number
}

export function PayButton({ productSlug, priceInKobo }: PayButtonProps) {
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  async function handlePay() {
    if (!email) { setError('Enter your email to continue'); return }
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productSlug, buyerEmail: email }),
      })
      const data = await res.json()

      if (!res.ok) { setError(data.error || 'Something went wrong'); return }

      window.location.href = data.data.paymentUrl
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const priceInNaira = (priceInKobo / 100).toLocaleString()

  return (
    <div className={styles.container}>
      <input
        type="email"
        placeholder="your@email.com"
        value={email}
        onChange={e => setEmail(e.target.value)}
        className={styles.input}
      />
      {error && <p className={styles.error}>{error}</p>}
      <button
        onClick={handlePay}
        disabled={loading}
        className={styles.button}
      >
        {loading ? 'Processing...' : `Pay ₦${priceInNaira}`}
      </button>
      <p className={styles.trustBadge}>
        Secured by Flutterwave
      </p>
    </div>
  )
}
```

---

## Confirmation Page

After Flutterwave redirects back, verify via tx_ref:

```ts
// app/api/orders/verify/route.ts
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const txRef = searchParams.get('tx_ref')
  const transactionId = searchParams.get('transaction_id')

  if (!txRef || !transactionId) {
    return Response.json({ error: 'Missing params' }, { status: 400 })
  }

  // Find the order
  const order = await db.order.findUnique({
    where: { transactionReference: txRef },
    include: { product: true },
  })

  if (!order) return Response.json({ error: 'Order not found' }, { status: 404 })
  if (order.status === 'PAID') return Response.json({ data: order }) // Already confirmed

  // Verify with Flutterwave
  const verification = await verifyTransaction(transactionId)
  if (!verification.verified || verification.txRef !== txRef) {
    await db.order.update({ where: { id: order.id }, data: { status: 'FAILED' } })
    return Response.json({ error: 'Payment verification failed' }, { status: 400 })
  }

  // Verify amount matches (Flutterwave returns Naira, order.amount is in kobo)
  if (verification.amount && Math.round(verification.amount * 100) !== order.amount) {
    await db.order.update({ where: { id: order.id }, data: { status: 'FAILED' } })
    return Response.json({ error: 'Payment amount mismatch' }, { status: 400 })
  }

  // Confirm order
  await db.order.update({ where: { id: order.id }, data: { status: 'PAID' } })

  return Response.json({ data: { ...order, status: 'PAID' } })
}
```

---

## Checklist Before Shipping Payment Feature

- [ ] `FLW_SECRET_KEY` is server-only (no `NEXT_PUBLIC_`)
- [ ] Webhook signature verified on every request
- [ ] Transaction amount verified server-side (not just status)
- [ ] `transactionReference` has `@unique` DB constraint
- [ ] Duplicate payment check before confirming
- [ ] Order created BEFORE redirect (PENDING state)
- [ ] Failed payments allow retry (new `tx_ref` generated)
- [ ] "Secured by Flutterwave" trust signal on checkout page
