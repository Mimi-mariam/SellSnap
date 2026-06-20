'use client'

import { useState, Suspense, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import styles from './Auth.module.css'

function AuthContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const mode = searchParams.get('mode') === 'login' ? 'login' : 'signup'
  const fromLanding = searchParams.get('from') === 'landing'
  const nameRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({ name: '', email: '', businessName: '', password: '' })
  const [loginErrors, setLoginErrors] = useState({ email: '', password: '' })

  useEffect(() => {
    if (mode === 'signup' && step === 1 && fromLanding) {
      nameRef.current?.focus()
    }
  }, [mode, step, fromLanding])

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    businessName: '',
    password: '',
  })

  function goToStep2() {
    const errors = {
      name: !formData.name ? 'Field cannot be empty' : formData.name.length < 2 ? 'Full name must be at least 2 characters' : '',
      email: !formData.email ? 'Field cannot be empty' : '',
    }
    setFieldErrors(errors)
    if (errors.name || errors.email) return
    setStep(2)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      if (mode === 'signup') {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        })

        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Signup failed')

        const result = await signIn('credentials', {
          email: formData.email,
          password: formData.password,
          redirect: false,
        })

        if (result?.error) {
          router.push('/login?registered=true')
        } else {
          router.push('/onboarding')
          router.refresh()
        }
        return
      } else {
        const newLoginErrors = { email: '', password: '' }
        let hasError = false

        if (!formData.email) {
          newLoginErrors.email = 'Field must not be empty'
          hasError = true
        }
        if (!formData.password) {
          newLoginErrors.password = 'Field must not be empty'
          hasError = true
        }

        setLoginErrors(newLoginErrors)

        if (hasError) {
          setLoading(false)
          return
        }

        const result = await signIn('credentials', {
          email: formData.email,
          password: formData.password,
          redirect: false,
        })

        if (result?.error) {
          setError('Invalid email or password')
        } else {
          router.push('/dashboard')
          router.refresh()
        }
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.root}>
      <Link href="/" className={styles.logoLink}>
        <img src="/logo.png" alt="SellSnap" className={styles.logo} />
      </Link>
      <Card className={styles.card}>
        {error && mode === 'login' && (
          <div className={styles.snackbar}>{error}</div>
        )}
        <div className={styles.header}>
          <h1 className={styles.title}>
            {mode === 'login' ? 'Welcome Back' : 'Join SellSnap'}
          </h1>
          <p className={styles.subtitle}>
            {mode === 'login' ? 'Log in to manage your products.' : 'Start selling in seconds.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {mode === 'signup' && step === 1 && (
            <>
              <Input
                id="name"
                label="Enter full name"
                placeholder="John Doe"
                value={formData.name}
                onChange={(e) => {
                  const value = e.target.value
                  setFormData({ ...formData, name: value })
                  if (value && value.length < 2) {
                    setFieldErrors({ ...fieldErrors, name: 'Full name must be at least 2 characters' })
                  } else {
                    setFieldErrors({ ...fieldErrors, name: '' })
                  }
                }}
                onBlur={() => {
                  if (!formData.name) {
                    setFieldErrors({ ...fieldErrors, name: 'This field cannot be empty' })
                  }
                }}
                error={fieldErrors.name}
                ref={nameRef}
                required
              />
              <Input
                id="email"
                label="Enter email address"
                type="email"
                placeholder="john@example.com"
                value={formData.email}
                onChange={(e) => {
                  const value = e.target.value
                  setFormData({ ...formData, email: value })
                  if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                    setFieldErrors({ ...fieldErrors, email: 'Enter a valid email address' })
                  } else {
                    setFieldErrors({ ...fieldErrors, email: '' })
                  }
                }}
                error={fieldErrors.email}
                required
              />
              <Button type="button" fullWidth onClick={goToStep2}>
                Next <span className={styles.hideOnMobile}>→</span>
              </Button>
            </>
          )}

          {mode === 'signup' && step === 2 && (
            <>
              <Input
                id="businessName"
                label="Business Name"
                placeholder="John's Boutique"
                value={formData.businessName}
                onChange={(e) => {
                  setFormData({ ...formData, businessName: e.target.value })
                  setFieldErrors({ ...fieldErrors, businessName: '' })
                }}
                onBlur={() => {
                  if (!formData.businessName) {
                    setFieldErrors({ ...fieldErrors, businessName: 'This field cannot be empty' })
                  }
                }}
                error={fieldErrors.businessName}
                required
              />
              <Input
                id="password"
                label="Password"
                type="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => {
                  const value = e.target.value
                  setFormData({ ...formData, password: value })
                  if (value) {
                    const errors = []
                    if (value.length < 8) errors.push('at least 8 characters')
                    if (!/[A-Z]/.test(value)) errors.push('an uppercase letter')
                    if (!/[a-z]/.test(value)) errors.push('a lowercase letter')
                    if (!/[0-9]/.test(value)) errors.push('a number')
                    if (!/[!@#$%^&*(),.?":{}|<>]/.test(value)) errors.push('a special character')
                    setFieldErrors({ ...fieldErrors, password: errors.length > 0 ? errors.join(', ') : '' })
                  } else {
                    setFieldErrors({ ...fieldErrors, password: '' })
                  }
                }}
                onBlur={() => {
                  if (!formData.password) {
                    setFieldErrors({ ...fieldErrors, password: 'This field cannot be empty' })
                  }
                }}
                error={!formData.password && fieldErrors.password ? fieldErrors.password : undefined}
                required
              />
              {formData.password && (
                <ul className={styles.passwordRequirements}>
                  {!/[A-Z]/.test(formData.password) ? (
                    <li>Must contain 1 uppercase letter</li>
                  ) : !/[a-z]/.test(formData.password) ? (
                    <li>Must contain 1 lowercase letter</li>
                  ) : !/[0-9]/.test(formData.password) ? (
                    <li>Must contain 1 number</li>
                  ) : !/[!@#$%^&*(),.?":{}|<>]/.test(formData.password) ? (
                    <li>Must contain 1 special character</li>
                  ) : formData.password.length < 8 ? (
                    <li>Must be at least 8 characters</li>
                  ) : null}
                </ul>
              )}
              {error && <p className={styles.error}>{error}</p>}
              <Button type="button" variant="ghost" fullWidth onClick={() => { setStep(1); setFieldErrors({ name: '', email: '', businessName: '', password: '' }) }}>
                Back
              </Button>
              <Button type="submit" fullWidth disabled={loading}>
                {loading ? 'Creating Account...' : 'Create Account'}
              </Button>
            </>
          )}

          {mode === 'login' && (
            <>
              <Input
                id="email"
                label="Email Address"
                type="email"
                placeholder="john@example.com"
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value })
                  setLoginErrors({ ...loginErrors, email: '' })
                }}
                onFocus={() => setError('')}
                error={loginErrors.email}
              />
              <div className={styles.passwordWrapper}>
                <div className={styles.passwordHeader}>
                  <label htmlFor="password" className={styles.passwordLabel}>Password</label>
                  <Link href="/auth/forgot-password" className={styles.forgotLink}>Forgot password?</Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => {
                    setFormData({ ...formData, password: e.target.value })
                    setLoginErrors({ ...loginErrors, password: '' })
                  }}
                  onFocus={() => setError('')}
                  error={loginErrors.password}
                />
              </div>
              <Button type="submit" fullWidth disabled={loading}>
                {loading ? 'Logging in...' : 'Login'}
              </Button>
            </>
          )}
        </form>

        <div className={styles.footer}>
          {mode === 'login' ? (
            <>Don't have an account? <Link href="/auth?mode=signup">Sign Up</Link></>
          ) : (
            <>Already have an account? <Link href="/auth?mode=login">Login</Link></>
          )}
        </div>
      </Card>
    </div>
  )
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AuthContent />
    </Suspense>
  )
}
