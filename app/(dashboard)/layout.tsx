import { redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { Sidebar } from '@/components/features/layout/Sidebar'
import { Button } from '@/components/ui/Button'
import styles from './DashboardLayout.module.css'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session?.user) {
    redirect('/login')
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { onboardingComplete: true },
  })

  if (user && !user.onboardingComplete) {
    redirect('/onboarding')
  }

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.container}>
          <a href="/dashboard" className={styles.logo}>SellSnap Dashboard</a>
          <Link href="/dashboard/products/new">
            <Button>+ Create Product</Button>
          </Link>
        </div>
      </header>
      
      <div className={styles.mainContainer}>
        <Sidebar userName={session.user.name} userEmail={session.user.email} />
        
        <main className={styles.content}>
          {children}
        </main>
      </div>
    </div>
  )
}
