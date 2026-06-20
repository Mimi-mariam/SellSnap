import { type FC, type InputHTMLAttributes, forwardRef, type Ref } from 'react'
import { clsx } from 'clsx'
import styles from './Input.module.css'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, className, id, ...props },
  ref
) {
  return (
    <div className={clsx(styles.container, className)}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      )}
      <input
        id={id}
        ref={ref}
        className={clsx(styles.input, error && styles.inputError)}
        {...props}
      />
      {error && <p className={styles.errorMessage}>{error}</p>}
    </div>
  )
})
