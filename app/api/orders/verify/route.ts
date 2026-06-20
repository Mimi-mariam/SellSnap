import { type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { handleApiError } from '@/lib/error'
import { verifyTransaction } from '@/lib/flutterwave'
import { processSuccessfulPayment } from '@/lib/payment'
import { logPaymentEvent } from '@/lib/payment-log'
import { rateLimit, DEFAULTS } from '@/lib/ratelimit'

export async function GET(req: NextRequest) {
  try {
    const { allowed } = await rateLimit(req, DEFAULTS.verify)
    if (!allowed) {
      return Response.json({ error: 'Too many requests' }, { status: 429 })
    }

    const { searchParams } = new URL(req.url)
    const txRef = searchParams.get('tx_ref')
    const transactionId = searchParams.get('transaction_id')

    if (!txRef) {
      return Response.json({ error: 'Missing transaction reference' }, { status: 400 })
    }

    const order = await db.order.findUnique({
      where: { transactionReference: txRef },
      select: {
        id: true,
        status: true,
        amount: true,
        product: {
          select: {
            name: true,
            imageUrl: true,
          }
        }
      }
    })

    if (!order) {
      return Response.json({ error: 'Order not found' }, { status: 404 })
    }

    if (order.status === 'PAID') {
      return Response.json({ data: order })
    }

    if (!transactionId) {
      return Response.json({ data: order })
    }

    const flwResult = await verifyTransaction(transactionId)

    if (!flwResult.verified || !flwResult.data) {
      await logPaymentEvent({
        eventType: 'payment.verify.failed',
        orderId: order.id,
        transactionRef: txRef,
        message: flwResult?.message || 'Flutterwave verify API returned no data',
      })
      return Response.json({ data: order })
    }

    const flwData = flwResult.data

    if (flwData.txRef !== txRef) {
      await logPaymentEvent({
        eventType: 'payment.verify.tx_ref_mismatch',
        orderId: order.id,
        transactionRef: txRef,
        message: `Flutterwave returned tx_ref "${flwData.txRef}", expected "${txRef}"`,
      })
      return Response.json({ error: 'Transaction reference mismatch' }, { status: 403 })
    }

    const expectedAmount = order.amount / 100
    if (flwData.amount < expectedAmount || flwData.currency !== 'NGN') {
      await logPaymentEvent({
        eventType: 'payment.verify.amount_mismatch',
        orderId: order.id,
        transactionRef: txRef,
        amount: order.amount,
        currency: flwData.currency,
        status: 'FAILED',
        message: `Flutterwave returned ${flwData.currency} ${flwData.amount}, expected ≥ ₦${expectedAmount} NGN`,
      })
      return Response.json({ data: order })
    }

    await processSuccessfulPayment({
      orderId: order.id,
      gatewayReference: String(flwData.id),
    })

    await logPaymentEvent({
      eventType: 'payment.verify.success',
      orderId: order.id,
      transactionRef: txRef,
      gatewayReference: String(flwData.id),
      amount: order.amount,
      currency: 'NGN',
      status: 'PAID',
      message: 'Payment confirmed via Flutterwave verify API',
    })

    return Response.json({ data: { ...order, status: 'PAID' } })
  } catch (error) {
    return handleApiError(error)
  }
}
