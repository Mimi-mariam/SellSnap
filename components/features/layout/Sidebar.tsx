'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { clsx } from 'clsx'
import styles from './Sidebar.module.css'

const navItems = [
  { name: 'Overview', tab: 'overview' },
  { name: 'Products', tab: 'products' },
  { name: 'Orders', tab: 'orders' },
]

function getInitials(name?: string | null) {
  if (!name) return '?'
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function Sidebar({ userName, userEmail }: { userName?: string | null; userEmail?: string | null }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const currentTab = searchParams.get('tab') || 'overview'
  const [showLogout, setShowLogout] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setShowLogout(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <aside className={styles.sidebar}>
      <nav className={styles.nav}>
        {navItems.map((item) => {
          const isActive = pathname === '/dashboard' && currentTab === item.tab
          return (
            <Link
              key={item.tab}
              href={`/dashboard?tab=${item.tab}`}
              className={clsx(styles.navItem, isActive && styles.active)}
            >
              {item.name}
            </Link>
          )
        })}
      </nav>

      <div className={styles.userSection} ref={ref}>
        <div className={styles.userInfo} onClick={() => setShowLogout((v) => !v)}>
          <div className={styles.avatar}>{getInitials(userName)}</div>
          <div className={styles.userDetails}>
            <span className={styles.userName}>{userName || 'User'}</span>
            {userEmail && <span className={styles.userEmail}>{userEmail}</span>}
          </div>
        </div>
        {showLogout && (
          <button onClick={() => signOut({ callbackUrl: '/' })} className={styles.logoutBtn}>
            Logout
          </button>
        )}
      </div>
    </aside>
  )
}
