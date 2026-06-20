import { type FC, type ReactNode } from 'react'
import { clsx } from 'clsx'
import styles from './Badge.module.css'

interface BadgeProps {
  children: ReactNode
  variant?: 'default' | 'success' | 'warning' | 'error' | 'outline'
  className?: string
}

export const Badge: FC<BadgeProps> = ({
  children,
  variant = 'default',
  className,
}) => {
  return (
    <span className={clsx(styles.root, styles[variant], className)}>
      {children}
    </span>
  )
}
