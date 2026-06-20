'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/Button'
import styles from './CheckoutModal.module.css'

declare global {
  interface Window {
    FlutterwaveCheckout: (config: {
      public_key: string
      tx_ref: string
      amount: number
      currency: string
      customer: { email: string; name: string }
      customizations: { title: string; description: string }
      callback: (data: { transaction_id?: number; tx_ref?: string; status?: string }) => void
      onclose: () => void
    }) => void
  }
}

export function CheckoutButton({ productSlug }: { productSlug: string }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sdkReady, setSdkReady] = useState(false)

  useEffect(() => {
    if (document.getElementById('flw-sdk')) {
      setSdkReady(true)
      return
    }

    const script = document.createElement('script')
    script.id = 'flw-sdk'
    script.src = 'https://checkout.flutterwave.com/v3.js'
    script.onload = () => setSdkReady(true)
    script.onerror = () => console.warn('[Flutterwave] SDK failed to load — will use redirect fallback')
    document.body.appendChild(script)
  }, [])

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productSlug, buyerEmail: email, buyerName: name || undefined }),
      })

      const json = await res.json()

      if (!res.ok) {
        throw new Error(json.error || 'Failed to initiate payment')
      }

      const {
        txRef,
        amount,
        currency,
        productName,
        customerEmail,
        customerName,
        publicKey,
        redirectUrl,
        flutterwavePaymentUrl,
      } = json.data

      setOpen(false)

      if (sdkReady && typeof window.FlutterwaveCheckout !== 'undefined') {
        window.FlutterwaveCheckout({
          public_key: publicKey,
          tx_ref: txRef,
          amount,
          currency,
          customer: {
            email: customerEmail,
            name: customerName,
          },
          customizations: {
            title: productName,
            description: `Payment for ${productName}`,
          },
          callback: (data) => {
            const tid = data?.transaction_id
            const url = tid ? `${redirectUrl}&transaction_id=${tid}` : redirectUrl
            window.location.href = url
          },
          onclose: () => {
            // User closed modal without paying — stay on product page
          },
        })
      } else if (flutterwavePaymentUrl) {
        window.location.href = flutterwavePaymentUrl
      } else {
        const flwUrl = `https://checkout.flutterwave.com/v3/hosted/pay?public_key=${publicKey}&amount=${amount}&currency=${currency}&tx_ref=${txRef}&customer[email]=${encodeURIComponent(customerEmail)}&customer[name]=${encodeURIComponent(customerName)}&customizations[title]=${encodeURIComponent(productName)}&redirect_url=${encodeURIComponent(redirectUrl)}`
        window.location.href = flwUrl
      }
    } catch (err: any) {
      const message = err?.message === 'Failed to fetch'
        ? 'Could not connect to server. Please check your internet connection and try again.'
        : err?.message || 'Something went wrong'
      setError(message)
      setLoading(false)
    }
  }, [email, name, productSlug, sdkReady])

  return (
    <>
      <Button size="lg" fullWidth onClick={() => setOpen(true)}>
        Pay Now
      </Button>

      {open && (
        <div className={styles.overlay} onClick={() => setOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <button className={styles.closeBtn} onClick={() => setOpen(false)}>×</button>
            <h2 className={styles.title}>Complete Payment</h2>
            <p className={styles.subtitle}>Enter your details to proceed to secure checkout.</p>

            <form onSubmit={handleSubmit} className={styles.form}>
              <div className={styles.field}>
                <label htmlFor="checkout-email" className={styles.label}>Email *</label>
                <input
                  id="checkout-email"
                  type="email"
                  className={styles.input}
                  placeholder="buyer@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="checkout-name" className={styles.label}>Name (optional)</label>
                <input
                  id="checkout-name"
                  type="text"
                  className={styles.input}
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              {error && <p className={styles.error}>{error}</p>}

              <Button type="submit" fullWidth disabled={loading}>
                {loading ? 'Processing...' : 'Proceed to Payment'}
              </Button>

              <p className={styles.secureBadge}>Secured by Flutterwave</p>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
