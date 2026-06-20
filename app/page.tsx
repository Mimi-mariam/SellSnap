import Link from 'next/link'
import styles from './page.module.css'
import { Button } from '@/components/ui/Button'
import { Navbar } from '@/components/features/layout/Navbar'

export default function LandingPage() {
  return (
    <div className={styles.root}>
      <Navbar />
      
      <main className={styles.hero}>
        <div className={styles.heroContent}>
          <h1 className={styles.title}>
            Sell anything in seconds using just a <span className={styles.highlight}>link.</span>
          </h1>
          <p className={styles.subtitle}>
            Sell via WhatsApp & Instagram. No store. Just a link.
          </p>
          <div className={styles.ctaGroup}>
          <Link href="/auth?mode=signup&from=landing">
               <Button size="lg">Start Selling Now</Button>
             </Link>
            <Link href="#how-it-works">
              <Button variant="outline" size="lg">See How It Works</Button>
            </Link>
          </div>
          
          <div className={styles.stats}>
            <div className={styles.statItem}>
              <strong>1k+</strong>
              <span>Sellers</span>
            </div>
            <div className={styles.statItem}>
              <strong>₦50M+</strong>
              <span>Processed</span>
            </div>
            <div className={styles.statItem}>
              <strong>0</strong>
              <span>Hidden Fees</span>
            </div>
          </div>
        </div>
      </main>
      
      <section id="how-it-works" className={styles.section}>
        {/* Simplified features section */}
      </section>
    </div>
  )
}
