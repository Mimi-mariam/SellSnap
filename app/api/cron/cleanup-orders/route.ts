import { type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logPaymentEvent } from '@/lib/payment-log'

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  const expectedToken = process.env.CRON_SECRET

  if (!expectedToken || authHeader !== `Bearer ${expectedToken}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const THIRTY_MINUTES_MS = 30 * 60 * 1000
  const cutoff = new Date(Date.now() - THIRTY_MINUTES_MS)

  try {
    const staleOrders = await db.order.findMany({
      where: {
        status: 'PENDING',
        createdAt: { lt: cutoff },
      },
    })

    const ids = staleOrders.map(o => o.id)
    let failedCount = 0

    if (ids.length > 0) {
      await db.order.updateMany({
        where: { id: { in: ids } },
        data: { status: 'FAILED' },
      })

      for (const order of staleOrders) {
        await logPaymentEvent({
          eventType: 'payment.stale_timeout',
          orderId: order.id,
          transactionRef: order.transactionReference,
          amount: order.amount,
          status: 'FAILED',
          message: 'Order auto-cancelled after 30 minutes',
        }).catch(() => {})
      }

      failedCount = ids.length
    }

    return Response.json({ staleOrdersFailed: failedCount })
  } catch (error) {
    console.error('[Cron] Failed to cleanup stale orders:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
