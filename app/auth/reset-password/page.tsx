'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import styles from '../Auth.module.css'

function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      setLoading(false)
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong')

      setSuccess(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <div className={styles.root}>
        <Link href="/" className={styles.logoLink}>
          <img src="/logo.png" alt="SellSnap" className={styles.logo} />
        </Link>
        <div className={styles.card}>
          <div className={styles.header}>
            <h1 className={styles.title}>Invalid Link</h1>
            <p className={styles.subtitle}>This password reset link is invalid or has expired.</p>
          </div>
          <Link href="/auth/forgot-password">
            <Button fullWidth>Request New Link</Button>
          </Link>
        </div>
      </div>
    )
  }

  if (success) {
    return (
      <div className={styles.root}>
        <Link href="/" className={styles.logoLink}>
          <img src="/logo.png" alt="SellSnap" className={styles.logo} />
        </Link>
        <div className={styles.card}>
          <div className={styles.header}>
            <h1 className={styles.title}>Password Reset</h1>
            <p className={styles.subtitle}>Your password has been successfully reset.</p>
          </div>
          <Link href="/auth?mode=login">
            <Button fullWidth>Login</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.root}>
      <Link href="/" className={styles.logoLink}>
        <img src="/logo.png" alt="SellSnap" className={styles.logo} />
      </Link>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Reset Password</h1>
          <p className={styles.subtitle}>Enter your new password below.</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <Input
            id="password"
            label="New Password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            id="confirmPassword"
            label="Confirm Password"
            type="password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          {error && <p className={styles.error}>{error}</p>}

          <Button type="submit" fullWidth disabled={loading}>
            {loading ? 'Resetting...' : 'Reset Password'}
          </Button>
        </form>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ResetPasswordContent />
    </Suspense>
  )
}
