import Link from 'next/link'
import styles from './Navbar.module.css'
import { Button } from '@/components/ui/Button'

export function Navbar() {
  return (
    <nav className={styles.navbar}>
      <div className={styles.container}>
        <Link href="/" className={styles.logo}>
          <img src="/logo.png" alt="SellSnap" className={styles.logoImage} />
          <span className={styles.logoText}>SellSnap</span>
        </Link>
        <div className={styles.actions}>
          <Link href="/auth?mode=signup&from=landing">
            <Button>Get Started</Button>
          </Link>
        </div>
      </div>
    </nav>
  )
}
