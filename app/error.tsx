'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import styles from './Error.module.css'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className={styles.root}>
      <Card className={styles.card}>
        <div className={styles.icon}>⚠️</div>
        <h2>Something went wrong!</h2>
        <p>An unexpected error occurred. Our team has been notified.</p>
        <div className={styles.actions}>
          <Button onClick={() => reset()}>Try Again</Button>
          <Button variant="outline" onClick={() => window.location.href = '/'}>
            Go Home
          </Button>
        </div>
      </Card>
    </div>
  )
}
