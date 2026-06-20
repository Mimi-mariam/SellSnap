import { env } from './env'

const FLW_BASE_URL = process.env.NODE_ENV === 'development' && process.env.FLW_BASE_URL
  ? process.env.FLW_BASE_URL
  : 'https://api.flutterwave.com/v3'
const FLW_TIMEOUT_MS = 15000

function getSecretKey(): string {
  const key = process.env.FLW_SECRET_KEY
  if (!key) throw new Error('FLW_SECRET_KEY is not set')
  return key
}

async function flwFetch(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FLW_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
    })
    return response
  } finally {
    clearTimeout(timeoutId)
  }
}

export type InitiatePaymentParams = {
  txRef: string
  amount: number // in Naira
  currency?: string
  customerEmail: string
  customerName?: string
  productName: string
  redirectUrl: string
  meta?: Record<string, any>
}

export async function initiatePayment(params: InitiatePaymentParams) {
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
      description: `Payment for ${productName} on SellSnap`,
      logo: `${process.env.NEXTAUTH_URL}/logo.png`, // placeholder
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

  const data = await res.json()

  if (!res.ok) {
    throw new Error(data.message || `Flutterwave payment initiation failed: ${res.status}`)
  }

  return { paymentUrl: data.data.link }
}

export async function verifyTransaction(transactionId: number | string) {
  const res = await flwFetch(
    `${FLW_BASE_URL}/transactions/${transactionId}/verify`,
    {
      headers: {
        Authorization: `Bearer ${getSecretKey()}`,
      },
    }
  )

  const data = await res.json()

  if (!res.ok || data.status !== 'success') {
    return { verified: false, message: data.message }
  }

  return {
    verified: true,
    data: {
      id: data.data.id,
      txRef: data.data.tx_ref,
      amount: data.data.amount,
      currency: data.data.currency,
      status: data.data.status,
      flwRef: data.data.flw_ref,
    }
  }
}
