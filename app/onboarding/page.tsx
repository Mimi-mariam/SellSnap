'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { clsx } from 'clsx'
import { Button } from '@/components/ui/Button'
import styles from './OnboardingAnimated.module.css'

interface ConfettiPiece {
  id: number
  left: number
  delay: number
  duration: number
  color: string
  size: number
}

function Confetti() {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([])

  useEffect(() => {
    const colors = [
      'hsl(25, 95%, 53%)',
      'hsl(199, 100%, 29%)',
      'hsl(26, 100%, 31%)',
      'hsl(0, 84%, 60%)',
      '#10b981',
    ]
    const newPieces: ConfettiPiece[] = []
    for (let i = 0; i < 30; i++) {
      newPieces.push({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.5,
        duration: 2 + Math.random() * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 6 + Math.random() * 8,
      })
    }
    setPieces(newPieces)
  }, [])

  return (
    <div className={styles.confetti}>
      {pieces.map((p) => (
        <div
          key={p.id}
          style={{
            position: 'fixed',
            left: `${p.left}%`,
            top: '-20px',
            width: p.size,
            height: p.size,
            background: p.color,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
            animation: `confettiFall ${p.duration}s ease-out ${p.delay}s forwards`,
            zIndex: 100,
            pointerEvents: 'none',
          }}
        />
      ))}
      <style jsx>{`
        @keyframes confettiFall {
          0% {
            transform: translateY(0) rotate(0deg) scale(1);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg) scale(0.5);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  )
}

interface StepContent {
  badge: string
  badgeIcon: string
  title: string
  highlight: string
  cardIcon: string
  cardTitle: string
  cardSubtitle: string
  features: Array<{ icon: string; text: string }>
  showConfetti?: boolean
  useName?: boolean
}

const steps: Record<number, StepContent> = {
  1: {
    badge: 'Welcome',
    badgeIcon: '🎊',
    title: 'You\'re all',
    highlight: 'set.',
    cardIcon: '🎊',
    useName: true,
    cardTitle: '',
    cardSubtitle: 'Start selling in seconds',
    features: [
      { icon: '📊', text: 'Track sales in real-time' },
      { icon: '💰', text: 'Fast payouts' },
      { icon: '📈', text: 'Unlimited products' },
    ],
    showConfetti: true,
  },
  2: {
    badge: 'Payment Links',
    badgeIcon: '🔗',
    title: 'Sell with just a',
    highlight: 'link.',
    cardIcon: '🔗',
    cardTitle: 'How it works',
    cardSubtitle: 'Simple 3-step process to start selling',
    features: [
      { icon: '⚡', text: 'Instant setup' },
      { icon: '🌍', text: 'Share anywhere' },
      { icon: '💳', text: 'Card & bank payments' },
    ],
  },
  3: {
    badge: 'Beautiful Pages',
    badgeIcon: '✨',
    title: 'Products that',
    highlight: 'convert.',
    cardIcon: '📱',
    cardTitle: 'Optimized for mobile',
    cardSubtitle: 'Built for how Nigerians shop',
    features: [
      { icon: '📱', text: 'Mobile-first design' },
      { icon: '🎨', text: 'Clean, professional look' },
      { icon: '🔒', text: 'Secure checkout' },
    ],
  },
}

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showConfetti, setShowConfetti] = useState(true)
  const [animationKey, setAnimationKey] = useState(0)
  const [userName, setUserName] = useState('')

  useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        if (data?.user?.name) setUserName(data.user.name)
      })
      .catch(() => {})
  }, [])

  const goToStep = useCallback((newStep: number) => {
    if (newStep === 1 && !showConfetti) {
      setShowConfetti(true)
    }
    setStep(newStep)
    setAnimationKey((k) => k + 1)
    setError('')
  }, [showConfetti])

  async function skipToDashboard() {
    setLoading(true)
    try {
      const res = await fetch('/api/onboarding/complete', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
        },
        body: JSON.stringify({ businessDescription: '' }),
      })

      if (res.ok) {
        window.location.href = '/dashboard'
      } else {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to complete setup')
      }
    } catch (err: any) {
      setError(err.message)
      setLoading(false)
    }
  }

  function nextStep() {
    if (step < 3) {
      goToStep(step + 1)
    } else {
      skipToDashboard()
    }
  }

  function backStep() {
    if (step > 1) {
      goToStep(step - 1)
    }
  }

  const content = steps[step]
  const progressPercent = ((step - 1) / 2) * 100
  const pageDots = [1, 2, 3]

  return (
    <div className={styles.root}>
      <div className={clsx(styles.floatingOrb, styles.orb1)} />
      <div className={clsx(styles.floatingOrb, styles.orb2)} />
      {showConfetti && <Confetti />}

      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.logo}>
            <div className={styles.logoDot} />
            <span>SellSnap</span>
          </div>
          <Button
            variant="ghost"
            onClick={skipToDashboard}
            disabled={loading}
            style={{ fontWeight: 500 }}
          >
            Skip →
          </Button>
        </header>

        <main className={styles.main}>
          <div className={styles.wrapper} key={animationKey}>
            <div className={styles.marketingPanel}>
              <div className={styles.badge}>
                <span className={styles.badgeIcon}>{content.badgeIcon}</span>
                {content.badge}
              </div>

              <h1 className={styles.marketingTitle}>
                {content.title}{' '}
                <span className={styles.highlight}>{content.highlight}</span>
              </h1>

              <div className={styles.progressVisual}>
                <div
                  className={styles.progressBar}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>


            </div>

            <div className={styles.formPanel}>
              <div className={styles.card}>
                <div className={styles.fadeTransition}>
                  <div className={styles.stepHeader}>
                    <div className={styles.stepIcon}>{content.cardIcon}</div>
                    <h2 className={styles.stepTitle}>
                      {content.useName && userName ? `Welcome ${userName}` : content.cardTitle}
                    </h2>
                    <p className={styles.stepSubtitle}>{content.cardSubtitle}</p>
                  </div>

                  <div className={styles.featuresList} style={{ marginBottom: '24px' }}>
                    {content.features.map((feature, i) => (
                      <div key={i} className={styles.featureItem}>
                        <div className={styles.featureIcon}>{feature.icon}</div>
                        <div className={styles.featureText}>
                          <div className={styles.featureTitle}>{feature.text}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '24px' }}>
                    {pageDots.map((dotStep) => (
                      <button
                        key={dotStep}
                        onClick={() => goToStep(dotStep)}
                        style={{
                          width: dotStep === step ? '32px' : '8px',
                          height: '8px',
                          borderRadius: '4px',
                          background: dotStep === step
                            ? 'var(--color-primary)'
                            : 'var(--color-surface-variant)',
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.3s ease',
                          minHeight: 'auto',
                        }}
                      />
                    ))}
                  </div>

                  {error && <p className={styles.error}>{error}</p>}

                  <div className={styles.buttonRow}>
                    {step > 1 ? (
                      <Button variant="ghost" onClick={backStep} disabled={loading}>
                        ← Back
                      </Button>
                    ) : (
                      <div style={{ flex: 1 }} />
                    )}
                    <Button onClick={nextStep} disabled={loading} fullWidth={step === 1}>
                      {loading ? (
                        <>
                          <span className={styles.loadingSpinner} />
                          Loading...
                        </>
                      ) : step === 3 ? (
                        'Go to Dashboard →'
                      ) : (
                        'Get Started'
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
