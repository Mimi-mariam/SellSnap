import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import styles from './Error.module.css'

export default function NotFound() {
  return (
    <div className={styles.root}>
      <Card className={styles.card}>
        <div className={styles.icon}>404</div>
        <h2>Page Not Found</h2>
        <p>The page you are looking for doesn't exist or has been moved.</p>
        <div className={styles.actions}>
          <Link href="/">
            <Button>Go Home</Button>
          </Link>
        </div>
      </Card>
    </div>
  )
}
