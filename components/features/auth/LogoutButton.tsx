'use client'

import { signOut } from 'next-auth/react'
import styles from './LogoutButton.module.css'

export function LogoutButton() {
  return (
    <button 
      onClick={() => signOut({ callbackUrl: '/' })} 
      className={styles.logout}
    >
      Logout
    </button>
  )
}
