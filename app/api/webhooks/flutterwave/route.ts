import { type NextRequest } from 'next/server'
import crypto from 'crypto'
import { db } from '@/lib/db'
import { handleApiError } from '@/lib/error'
import { processSuccessfulPayment } from '@/lib/payment'
import { logPaymentEvent } from '@/lib/payment-log'
import { verifyTransaction } from '@/lib/flutterwave'
import { rateLimit, DEFAULTS } from '@/lib/ratelimit'

function stripSensitive(raw: string): string {
  try {
    const parsed = JSON.parse(raw)
    const safe = {
      id: parsed.data?.id,
      tx_ref: parsed.data?.tx_ref,
      status: parsed.data?.status,
      amount: parsed.data?.amount,
      currency: parsed.data?.currency,
      charged_amount: parsed.data?.charged_amount,
      flw_ref: parsed.data?.flw_ref,
      event: parsed.event,
    }
    return JSON.stringify(safe)
  } catch {
    return '[unparseable]'
  }
}

function verifySignature(payload: string, signature: string) {
  const secret = process.env.FLW_SECRET_HASH
  if (!secret) return false
  
  const hmac = crypto.createHmac('sha256', secret)
  const digest = hmac.update(payload).digest('hex')
  return digest === signature
}

export async function POST(req: NextRequest) {
  try {
    const { allowed } = await rateLimit(req, DEFAULTS.webhook)
    if (!allowed) {
      return Response.json({ error: 'Too many requests' }, { status: 429 })
    }

    const payload = await req.text()
    const signature = req.headers.get('x-flw-signature')

    if (!signature || !verifySignature(payload, signature)) {
      await logPaymentEvent({
        eventType: 'payment.webhook.invalid_signature',
        message: 'Webhook signature verification failed',
      })
      return Response.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const body = JSON.parse(payload)
    const { event: flwEvent, data } = body

    if (flwEvent !== 'charge.completed') {
      await logPaymentEvent({
        eventType: 'payment.webhook.ignored',
        message: `Ignored webhook event: ${flwEvent}`,
      })
      return Response.json({ status: 'ignored' }, { status: 200 })
    }

    const { tx_ref, status: txStatus, amount, currency, id: transactionId } = data

    await logPaymentEvent({
      eventType: 'payment.webhook_received',
      transactionRef: tx_ref,
      gatewayReference: String(transactionId),
      amount: Math.round(amount * 100),
      currency,
      status: txStatus,
      rawData: stripSensitive(payload),
    })

    const flwVerify = await verifyTransaction(transactionId)
    if (!flwVerify.verified || !flwVerify.data) {
      await logPaymentEvent({
        eventType: 'payment.webhook.api_verify_failed',
        transactionRef: tx_ref,
        message: flwVerify?.message || 'Flutterwave verify API rejected the transaction',
      })
      return Response.json({ error: 'Transaction verification failed' }, { status: 200 })
    }

    if (flwVerify.data.txRef !== tx_ref) {
      await logPaymentEvent({
        eventType: 'payment.webhook.tx_ref_mismatch',
        transactionRef: tx_ref,
        message: `Flutterwave API returned tx_ref "${flwVerify.data.txRef}", webhook said "${tx_ref}"`,
      })
      return Response.json({ error: 'Transaction reference mismatch' }, { status: 403 })
    }

    const order = await db.order.findUnique({
      where: { transactionReference: tx_ref },
    })

    if (!order) {
      await logPaymentEvent({
        eventType: 'payment.webhook.order_not_found',
        transactionRef: tx_ref,
        message: `No order found for tx_ref: ${tx_ref}`,
      })
      return Response.json({ error: 'Order not found' }, { status: 404 })
    }

    if (order.status === 'PAID') {
      await logPaymentEvent({
        eventType: 'payment.webhook.already_processed',
        orderId: order.id,
        transactionRef: tx_ref,
        message: 'Order already marked as PAID',
      })
      return Response.json({ status: 'already processed' }, { status: 200 })
    }

    const expectedAmount = order.amount / 100
    if (amount < expectedAmount || currency !== 'NGN') {
      await db.order.update({
        where: { id: order.id },
        data: { status: 'FAILED' },
      })
      await logPaymentEvent({
        eventType: 'payment.webhook.amount_mismatch',
        orderId: order.id,
        transactionRef: tx_ref,
        amount: order.amount,
        currency,
        status: 'FAILED',
        message: `Expected ≥ ₦${expectedAmount} NGN, got ${currency} ${amount}`,
      })
      return Response.json({ status: 'payment verification failed' }, { status: 200 })
    }

    await processSuccessfulPayment({
      orderId: order.id,
      gatewayReference: String(transactionId),
    })

    await logPaymentEvent({
      eventType: 'payment.completed',
      orderId: order.id,
      transactionRef: tx_ref,
      gatewayReference: String(transactionId),
      amount: order.amount,
      currency: 'NGN',
      status: 'PAID',
      message: 'Payment processed successfully via webhook',
    })

    return Response.json({ status: 'ok' }, { status: 200 })
  } catch (error) {
    return handleApiError(error)
  }
}
