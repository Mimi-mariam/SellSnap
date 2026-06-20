import { db } from './db'

type ProcessPaymentParams = {
  orderId: string
  gatewayReference: string
  paidAt?: Date
}

export async function processSuccessfulPayment({
  orderId,
  gatewayReference,
  paidAt = new Date(),
}: ProcessPaymentParams) {
  const updated = await db.order.updateMany({
    where: { id: orderId, status: 'PENDING' },
    data: { status: 'PAID' },
  })

  if (updated.count === 0) {
    return null
  }

  await db.payment.create({
    data: {
      orderId,
      gatewayReference: String(gatewayReference),
      status: 'SUCCESS',
      paidAt,
    },
  })

  const fullOrder = await db.order.findUnique({
    where: { id: orderId },
    include: { product: { select: { userId: true, name: true } } },
  })

  if (fullOrder?.product) {
    const seller = await db.user.findUnique({
      where: { id: fullOrder.product.userId },
      select: { email: true },
    })

    if (seller) {
      const { sendPaymentNotification } = await import('@/lib/notifications')
      await sendPaymentNotification({
        sellerEmail: seller.email,
        buyerEmail: fullOrder.buyerEmail || '',
        productName: fullOrder.product.name,
        amount: fullOrder.amount,
        txRef: fullOrder.transactionReference,
      })
    }
  }

  return fullOrder
}
