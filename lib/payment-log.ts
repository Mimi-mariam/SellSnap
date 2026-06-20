import { db } from './db'

type LogPaymentEventParams = {
  eventType: string
  orderId?: string
  transactionRef?: string
  gatewayReference?: string
  amount?: number
  currency?: string
  status?: string
  message?: string
  rawData?: string
}

export async function logPaymentEvent(params: LogPaymentEventParams) {
  try {
    await db.paymentLog.create({ data: params })
  } catch (err) {
    console.error('[PaymentLog] Failed to write log:', err)
  }
}
