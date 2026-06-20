'use client'

import { useEffect, useState, Suspense, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import styles from './ConfirmPage.module.css'

const MAX_RETRIES = 12
const BASE_INTERVAL = 1000
const MAX_INTERVAL = 10000

function formatPrice(amountInKobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
  }).format(amountInKobo / 100)
}

function ConfirmationContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [retries, setRetries] = useState(0)
  const [amount, setAmount] = useState(0)
  const txRef = searchParams.get('tx_ref')
  const transactionId = searchParams.get('transaction_id')

  const checkStatus = useCallback(async () => {
    if (!txRef) {
      setStatus('error')
      return
    }

    try {
      const params = new URLSearchParams({ tx_ref: txRef })
      if (transactionId) params.set('transaction_id', transactionId)
      const res = await fetch(`/api/orders/verify?${params}`)
      const data = await res.json()

      if (res.ok && data.data?.status === 'PAID') {
        setAmount(data.data.amount)
        setStatus('success')
        return
      }

      if (retries + 1 >= MAX_RETRIES) {
        setStatus('error')
        return
      }

      setRetries((r) => r + 1)
    } catch {
      if (retries + 1 >= MAX_RETRIES) {
        setStatus('error')
        return
      }
      setRetries((r) => r + 1)
    }
  }, [txRef, transactionId, retries])

  useEffect(() => {
    if (!txRef) {
      setStatus('error')
      return
    }

    const delay = retries === 0 ? 0 : Math.min(BASE_INTERVAL * Math.pow(2, retries - 1), MAX_INTERVAL)
    const timer = setTimeout(checkStatus, delay)
    return () => clearTimeout(timer)
  }, [txRef, retries, checkStatus])

  if (status === 'loading') {
    return (
      <Card className={styles.card}>
        <div className={styles.loader} />
        <h2>Verifying Payment...</h2>
        <p>Please wait while we confirm your transaction.</p>
      </Card>
    )
  }

  if (status === 'success') {
    return (
      <Card className={styles.card}>
        <div className={styles.successIcon}>✅</div>
        <h2>Payment Successful!</h2>
        <p className={styles.amount}>{formatPrice(amount)}</p>
        <p>Thank you for your purchase. A receipt has been sent to your email. The seller will contact you shortly.</p>
        <Button onClick={() => router.push('/')}>Back to Home</Button>
      </Card>
    )
  }

  return (
    <Card className={styles.card}>
      <div className={styles.errorIcon}>❌</div>
      <h2>Something went wrong</h2>
      <p>We couldn't verify your payment. If you were charged, please contact the seller.</p>
      <Button onClick={() => router.push('/')}>Back to Home</Button>
    </Card>
  )
}

export default function ConfirmPage() {
  return (
    <div className={styles.root}>
      <Suspense fallback={<div>Loading...</div>}>
        <ConfirmationContent />
      </Suspense>
    </div>
  )
}
