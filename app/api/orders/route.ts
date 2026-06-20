import { type NextRequest } from 'next/server'
import { z } from 'zod'
import { nanoid } from 'nanoid'
import { db } from '@/lib/db'
import { handleApiError } from '@/lib/error'
import { env } from '@/lib/env'
import { initiatePayment } from '@/lib/flutterwave'
import { logPaymentEvent } from '@/lib/payment-log'
import { rateLimit, DEFAULTS } from '@/lib/ratelimit'

const InitiateOrderSchema = z.object({
  productSlug: z.string(),
  buyerEmail: z.string().email(),
  buyerName: z.string().min(1).max(100).optional(),
})

export async function POST(req: NextRequest) {
  try {
    const { allowed } = await rateLimit(req, DEFAULTS.orders)
    if (!allowed) {
      return Response.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const body = await req.json()
    const parsed = InitiateOrderSchema.safeParse(body)
    
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 })
    }

    const { productSlug, buyerEmail, buyerName } = parsed.data

    const product = await db.product.findUnique({
      where: { uniqueSlug: productSlug },
      include: { user: true },
    })

    if (!product) {
      return Response.json({ error: 'Product not found' }, { status: 404 })
    }

    const txRef = `sellsnap-${productSlug}-${nanoid(10)}-${Date.now()}`

    const order = await db.order.create({
      data: {
        productId: product.id,
        buyerEmail,
        amount: product.price,
        status: 'PENDING',
        transactionReference: txRef,
      },
    })

    await logPaymentEvent({
      eventType: 'payment.initiated',
      orderId: order.id,
      transactionRef: txRef,
      amount: product.price,
      currency: 'NGN',
      status: 'PENDING',
      message: `Order created for ${product.name}`,
    })

    const amountInNaira = product.price / 100
    const baseUrl = env.NEXT_PUBLIC_APP_URL
    const redirectUrl = `${baseUrl}/p/confirm?tx_ref=${txRef}`

    let flutterwavePaymentUrl: string | null = null

    try {
      const result = await initiatePayment({
        txRef,
        amount: amountInNaira,
        currency: 'NGN',
        customerEmail: buyerEmail,
        customerName: buyerName || 'Customer',
        productName: product.name,
        redirectUrl,
        meta: {
          orderId: order.id,
          productSlug,
        },
      })
      flutterwavePaymentUrl = result.paymentUrl
    } catch {
      console.warn('[Orders] Flutterwave initiatePayment failed — client will use inline SDK fallback')
    }

    return Response.json({
      data: {
        orderId: order.id,
        txRef,
        amount: amountInNaira,
        currency: 'NGN',
        productName: product.name,
        customerEmail: buyerEmail,
        customerName: buyerName || 'Customer',
        publicKey: env.NEXT_PUBLIC_FLW_PUBLIC_KEY,
        redirectUrl,
        flutterwavePaymentUrl,
      }
    }, { status: 201 })

  } catch (error) {
    return handleApiError(error)
  }
}
