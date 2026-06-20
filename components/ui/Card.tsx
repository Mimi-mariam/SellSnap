import { type FC, type ReactNode } from 'react'
import { clsx } from 'clsx'
import styles from './Card.module.css'

interface CardProps {
  children: ReactNode
  className?: string
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

export const Card: FC<CardProps> = ({
  children,
  className,
  padding = 'md',
}) => {
  return (
    <div className={clsx(styles.root, styles[padding], className)}>
      {children}
    </div>
  )
}
