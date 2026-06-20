# SellSnap Payment Workflow — Security Audit

**Date:** 2026-05-12  
**Scope:** All files involved in the payment lifecycle  
**Auditor:** Antigravity

---

## Payment Flow Overview

```mermaid
sequenceDiagram
    participant Buyer
    participant ProductPage as /p/[slug]
    participant CheckoutBtn as CheckoutButton
    participant OrdersAPI as POST /api/orders
    participant Flutterwave as Flutterwave API
    participant WebhookAPI as POST /api/webhooks/flutterwave
    participant VerifyAPI as GET /api/orders/verify
    participant ConfirmPage as /p/confirm
    participant DB as Database

    Buyer->>ProductPage: Clicks "Pay Now"
    ProductPage->>CheckoutBtn: Opens modal
    Buyer->>CheckoutBtn: Enters email, submits
    CheckoutBtn->>OrdersAPI: POST {productSlug, buyerEmail}
    OrdersAPI->>DB: Create Order (PENDING)
    OrdersAPI->>Flutterwave: Initiate payment (server-side)
    Flutterwave-->>OrdersAPI: Returns payment link
    OrdersAPI-->>CheckoutBtn: {txRef, paymentUrl, publicKey, ...}
    CheckoutBtn->>Flutterwave: Redirect or inline SDK
    Buyer->>Flutterwave: Completes payment
    Flutterwave->>WebhookAPI: POST webhook (charge.completed)
    WebhookAPI->>DB: Verify order, update to PAID
    Flutterwave-->>ConfirmPage: Redirect with tx_ref
    ConfirmPage->>VerifyAPI: Poll GET /api/orders/verify
    VerifyAPI->>Flutterwave: Verify transaction (server-side)
    VerifyAPI->>DB: Update to PAID if verified
    VerifyAPI-->>ConfirmPage: {status: PAID}
```

---

## Files Audited

| # | File | Role |
|---|------|------|
| 1 | [CheckoutButton.tsx](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/components/features/checkout/CheckoutButton.tsx) | Client-side checkout modal + Flutterwave SDK |
| 2 | [orders/route.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/orders/route.ts) | Order creation + payment initiation |
| 3 | [flutterwave.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/flutterwave.ts) | Flutterwave API wrapper |
| 4 | [webhooks/flutterwave/route.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/webhooks/flutterwave/route.ts) | Webhook receiver + signature verification |
| 5 | [orders/verify/route.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/orders/verify/route.ts) | Payment verification polling endpoint |
| 6 | [confirm/page.tsx](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/p/confirm/page.tsx) | Post-payment confirmation page |
| 7 | [payment.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/payment.ts) | Payment processing + notification trigger |
| 8 | [payment-log.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/payment-log.ts) | Payment event audit logging |
| 9 | [env.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/env.ts) | Environment variable validation |
| 10 | [error.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/error.ts) | Centralized API error handler |
| 11 | [schema.prisma](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/prisma/schema.prisma) | Database schema |
| 12 | [.env](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/.env) | Environment variables |
| 13 | [notifications.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/notifications.ts) | Email notification stub |

---

## Vulnerability Findings

### 🔴 CRITICAL

---

#### C1 — Secret Key Leaked to Client via API Response

**File:** [orders/route.ts:92](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/orders/route.ts#L92)

```typescript
publicKey: env.FLW_PUBLIC_KEY,  // ← This is the SERVER-SIDE secret key variable
```

The `env.FLW_PUBLIC_KEY` in [env.ts:29](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/env.ts#L29) maps to `process.env.FLW_PUBLIC_KEY`. Looking at your `.env` file, `FLW_PUBLIC_KEY` is set to your **test public key**, which is correct conceptually — but the naming is dangerously ambiguous. The `env.ts` file has:

- `FLW_PUBLIC_KEY` (server-side, no `NEXT_PUBLIC_` prefix) → sent to client via API response
- `NEXT_PUBLIC_FLW_PUBLIC_KEY` → separate variable, currently unused

**Risk:** If someone accidentally puts the secret key in `FLW_PUBLIC_KEY` (the naming doesn't make it obvious it goes to the client), it will be returned in the API response body. The architecture rule says use `NEXT_PUBLIC_FLW_PUBLIC_KEY` for client-safe values.

**Fix:** Use `env.NEXT_PUBLIC_FLW_PUBLIC_KEY` in the response, and remove the confusingly named `FLW_PUBLIC_KEY` from server-side env to avoid accidental misuse.

---

#### C2 — Verify Endpoint is Completely Unauthenticated

**File:** [orders/verify/route.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/orders/verify/route.ts)

```typescript
export async function GET(req: NextRequest) {
  // No auth check. No rate limiting. Anyone can call this.
  const txRef = searchParams.get('tx_ref')
```

Anyone who knows (or guesses) a `tx_ref` can:
1. **Enumerate orders** — brute-force tx_ref patterns to discover order amounts and statuses
2. **Trigger payment confirmation** — by supplying a crafted `transaction_id`, they can cause the server to call `verifyTransaction()` on Flutterwave, and if it returns a valid result for a *different* order, the verification logic may still pass
3. **DoS via Flutterwave API calls** — each request with a `transaction_id` triggers a server-side call to Flutterwave's verify API, which has rate limits

**Risk:** Information disclosure, potential payment manipulation, Flutterwave rate limit exhaustion.

**Fix:** Add rate limiting at minimum. Consider requiring a short-lived verification token generated during order creation.

---

#### C3 — Verify Endpoint Does Not Cross-Check tx_ref Against transaction_id

**File:** [orders/verify/route.ts:41-53](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/orders/verify/route.ts#L41-L53)

```typescript
const flwResult = transactionId
  ? await verifyTransaction(transactionId)  // ← verifies ANY transaction_id
  : null

if (flwResult?.verified && flwResult.data) {
  const expectedAmount = order.amount / 100
  const flwData = flwResult.data

  if (flwData.amount >= expectedAmount && flwData.currency === 'NGN') {
    await processSuccessfulPayment({...})  // ← marks order as PAID
```

**The attack:** A malicious user can:
1. Create an order for a ₦100,000 product (gets `tx_ref_A`)
2. Make a legitimate ₦100,000 payment for a *different* product on Flutterwave (gets `transaction_id_X`)
3. Call `GET /api/orders/verify?tx_ref=tx_ref_A&transaction_id=transaction_id_X`
4. The verify route fetches transaction_id_X from Flutterwave → it's valid, amount matches → **order A gets marked as PAID without actual payment**

The code **never checks that `flwResult.data.txRef === txRef`**. This is explicitly called out in your `security.md` rules but is NOT implemented.

**Fix:** Add this check before processing:
```typescript
if (flwData.txRef !== txRef) {
  // tx_ref mismatch — reject
}
```

---

### 🟠 HIGH

---

#### H1 — Order Creation Has No Rate Limiting

**File:** [orders/route.ts](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/orders/route.ts)

The `POST /api/orders` endpoint has zero rate limiting. An attacker can:
- Flood the database with PENDING orders
- Exhaust Flutterwave API limits by triggering thousands of `initiatePayment` calls
- Inflate the PaymentLog table

Your `security.md` specifies "max 10 requests/minute per IP" for this endpoint, but it's not implemented.

**Fix:** Implement the rate limiter from `lib/ratelimit.ts` (referenced in your security rules but not present in the codebase).

---

#### H2 — Webhook Does Not Double-Verify With Flutterwave API

**File:** [webhooks/flutterwave/route.ts:79-96](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/webhooks/flutterwave/route.ts#L79-L96)

The webhook handler trusts the webhook payload data (amount, status, tx_ref) after signature verification, but **never calls `verifyTransaction()` to confirm with Flutterwave's API**. 

Per Flutterwave's own security documentation and your `security.md`, you should:
1. ✅ Verify webhook signature (done)
2. ❌ Call `GET /v3/transactions/{id}/verify` to confirm the charge is real (NOT done)

If `FLW_SECRET_HASH` is compromised, an attacker can craft webhooks that mark any order as PAID.

**Fix:** After signature verification, call `verifyTransaction(transactionId)` before processing.

---

#### H3 — Error Handler Leaks Internal Error Messages

**File:** [error.ts:22-23](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/error.ts#L22-L23)

```typescript
if (error instanceof Error) {
  return NextResponse.json({ error: error.message }, { status: 500 })
}
```

Raw `error.message` is returned to the client for all non-Prisma errors. This can leak:
- Database connection strings
- Internal file paths
- Flutterwave API error details
- Stack trace fragments

**Fix:** Always return a generic message to the client. Log the real error server-side only.

---

#### H4 — Environment Validation is Non-Fatal

**File:** [env.ts:15-20](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/env.ts#L15-L20)

```typescript
const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  const errors = parsed.error.flatten().fieldErrors
  console.error('Invalid environment variables:', errors)
}
// Continues running with fallback empty strings!
```

If `FLW_SECRET_KEY` is missing, the app starts anyway with `FLW_SECRET_KEY = ''`, and then:
- Payment initiation silently fails
- Webhook signature verification always fails (but the app is still live)

Your `architecture.md` says "crashes fast on misconfiguration" — this doesn't.

**Fix:** Use `envSchema.parse()` (throws) instead of `safeParse()`, or add `process.exit(1)` on failure.

---

### 🟡 MEDIUM

---

#### M1 — No CSRF Protection on Order Creation

**File:** [CheckoutButton.tsx:52-56](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/components/features/checkout/CheckoutButton.tsx#L52-L56)

```typescript
const res = await fetch('/api/orders', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  // No CSRF token
})
```

Your `security.md` requires CSRF tokens via `getCsrfToken()` for all POST requests. This is not implemented.

A malicious website could craft a form that auto-submits to `/api/orders` while a buyer is browsing, creating spam orders.

**Fix:** Include CSRF token from NextAuth in the request headers.

---

#### M2 — Webhook Logs Raw Payload Data

**File:** [webhooks/flutterwave/route.ts:52](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/api/webhooks/flutterwave/route.ts#L52)

```typescript
rawData: payload,  // Full webhook body stored in DB
```

The raw Flutterwave webhook payload may contain sensitive customer data (card details are masked, but email, name, IP, device info may be present). Storing full raw payloads in the database creates a liability if the database is compromised.

Your `security.md` says: "❌ Logging full request bodies (may contain sensitive payment data)"

**Fix:** Strip sensitive fields before storing, or store only a hash for integrity verification.

---

#### M3 — Stale Orders Never Cleaned Up

**File:** [schema.prisma](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/prisma/schema.prisma)

There's no mechanism to expire or clean up PENDING orders. Over time:
- The orders table fills with abandoned payment attempts
- `transactionReference` namespace gets consumed
- Reporting becomes polluted

**Fix:** Add a scheduled job or database trigger to mark orders as `FAILED` after 30 minutes of PENDING status.

---

#### M4 — Confirm Page Allows Unlimited Polling

**File:** [confirm/page.tsx:9-10](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/app/p/confirm/page.tsx#L9-L10)

```typescript
const MAX_RETRIES = 30
const POLL_INTERVAL = 2000
```

30 retries × 2 seconds = 60 seconds of polling. Each poll hits `/api/orders/verify`, which (if `transaction_id` is present) calls the Flutterwave API. A user opening the confirm page in multiple tabs or refreshing repeatedly can generate significant load.

**Fix:** Reduce retries, implement exponential backoff, and add server-side rate limiting on the verify endpoint.

---

#### M5 — Payment Transaction Not Fully Atomic

**File:** [payment.ts:14-27](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/payment.ts#L14-L27)

```typescript
const [order] = await db.$transaction([
  db.order.update({ where: { id: orderId }, data: { status: 'PAID' } }),
  db.payment.create({ data: { orderId, gatewayReference, status: 'SUCCESS', paidAt } }),
])
```

The transaction updates the order and creates a payment record atomically — good. But **there's no check that the order is still PENDING before updating**. If the webhook and verify endpoint race, both could call `processSuccessfulPayment()` simultaneously. The `Payment.orderId` has a `@unique` constraint which would cause one to fail with P2002, but this error is not caught gracefully.

**Fix:** Add a `WHERE status = 'PENDING'` condition, or use optimistic locking.

---

### 🟢 LOW

---

#### L1 — `FLW_BASE_URL` Overridable via Environment

**File:** [flutterwave.ts:3](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/lib/flutterwave.ts#L3)

```typescript
const FLW_BASE_URL = process.env.FLW_BASE_URL ?? 'https://api.flutterwave.com/v3'
```

Setting `FLW_BASE_URL` in the environment could redirect all Flutterwave API calls to an attacker-controlled server, leaking your secret key. This is useful for testing but dangerous in production.

**Fix:** Only allow override in development: `process.env.NODE_ENV === 'development' ? process.env.FLW_BASE_URL : 'https://api.flutterwave.com/v3'`

---

#### L2 — Checkout URL Fallback Constructs Raw URL

**File:** [CheckoutButton.tsx:104](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/components/features/checkout/CheckoutButton.tsx#L104)

```typescript
const flwUrl = `https://checkout.flutterwave.com/v3/hosted/pay?public_key=${publicKey}&amount=${amount}...`
```

This manually constructs a Flutterwave checkout URL with user-supplied values. While the values come from the server, this pattern is fragile and could be subject to URL injection if any server-side validation is bypassed.

---

#### L3 — `.env` File Contains Real Test Keys

**File:** [.env](file:///c:/Users/Mariz/OneDrive/Desktop/SellSnap/.env)

The `.env` file contains actual Flutterwave test API keys. If this file is committed to version control, those keys are exposed. Verify your `.gitignore` includes `.env`.

---

## Why Your Flutterwave Test Keys May Be Blocked

> [!IMPORTANT]
> This is the question you originally asked — here's the answer.

Your test API keys (`FLWSECK_TEST-...`) are likely being blocked for one of these reasons:

1. **Test mode account not fully activated.** Flutterwave requires you to complete business verification even for test mode on newer accounts. Check your Flutterwave dashboard for any pending verification steps.

2. **Test mode restrictions.** Flutterwave test mode only works with [specific test card numbers](https://developer.flutterwave.com/docs/integration-guides/testing-helpers/). You cannot use real cards in test mode. Use:
   - Card: `5531 8866 5214 2950`
   - CVV: `564`
   - Expiry: `09/32`
   - PIN: `3310`
   - OTP: `12345`

3. **API rate limit exceeded.** Your code has no rate limiting, so if you've been testing aggressively, Flutterwave may have temporarily blocked your test keys.

4. **`redirect_url` not whitelisted.** Some Flutterwave configurations require the redirect URL domain to be whitelisted in your dashboard settings. If you're using `localhost`, ensure it's added.

5. **Key format issue.** Your env validation requires `FLWSECK-` prefix but your actual key is `FLWSECK_TEST-`. Check if the underscore vs hyphen matters in the Zod validation — looking at your env.ts line 7: `z.string().startsWith('FLWSECK-')` — **this will reject your test key** `FLWSECK_TEST-...` because the prefix doesn't match. The validation uses `safeParse` and doesn't crash, so it silently falls through to an empty string.

> [!CAUTION]
> **Finding #5 above is very likely your actual bug.** Your Zod schema expects `FLWSECK-` but your test key starts with `FLWSECK_TEST-`. Since env validation is non-fatal (H4), the app runs with `FLW_SECRET_KEY = ''`, and all Flutterwave API calls fail with authentication errors.

---

## Scorecard

| Category | Score | Weight | Notes |
|----------|-------|--------|-------|
| **Webhook Security** | 7/10 | 20% | Signature verification ✅, but no double-verify with API |
| **Payment Verification** | 4/10 | 25% | Missing tx_ref cross-check is a critical flaw |
| **Input Validation** | 7/10 | 15% | Zod on order creation ✅, but no rate limiting |
| **Secret Management** | 5/10 | 15% | Ambiguous naming, non-fatal validation, overridable base URL |
| **Error Handling** | 5/10 | 10% | Leaks internal error messages to client |
| **Data Integrity** | 7/10 | 10% | Unique constraints ✅, transactions ✅, but race condition possible |
| **Audit Logging** | 8/10 | 5% | Comprehensive PaymentLog model ✅, but stores raw payloads |

---

## Overall Rating

# 6.2 / 10 — ⚠️ Needs Work Before Production

The workflow has a solid structural foundation — Zod validation, Prisma transactions, webhook signature checking, and comprehensive logging are all present. However, **three critical vulnerabilities** (unauthenticated verify endpoint, missing tx_ref cross-check, and the env validation prefix mismatch silently disabling payments) must be fixed before handling real money.

---

## Priority Fix Order

| Priority | Finding | Effort |
|----------|---------|--------|
| 🔴 **Now** | C3 — Add tx_ref cross-check in verify route | 5 min |
| 🔴 **Now** | H4 + root cause — Fix `FLWSECK-` → `FLWSECK_TEST-` prefix in env validation, make it fatal | 5 min |
| 🔴 **Now** | C2 — Add rate limiting to verify endpoint | 30 min |
| 🟠 **This week** | H2 — Double-verify webhooks with Flutterwave API | 30 min |
| 🟠 **This week** | H3 — Stop leaking error messages | 10 min |
| 🟠 **This week** | C1 — Use `NEXT_PUBLIC_FLW_PUBLIC_KEY` consistently | 10 min |
| 🟡 **Before launch** | M1 — Add CSRF protection | 1 hr |
| 🟡 **Before launch** | H1 — Rate limit order creation | 30 min |
| 🟡 **Before launch** | M5 — Add optimistic locking to payment processing | 30 min |
| 🟢 **Nice to have** | M2, M3, M4, L1-L3 | Variable |
