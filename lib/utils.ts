import { clsx, type ClassValue } from 'clsx'
import { nanoid } from 'nanoid'

/**
 * Merge CSS class names
 */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

/**
 * Format price in Naira
 * @param amountInKobo Amount in kobo (integer)
 */
export function formatPrice(amountInKobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
  }).format(amountInKobo / 100)
}

/**
 * Generate a unique slug for a product
 */
export function generateSlug(productName: string): string {
  const base = productName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 30)
    .replace(/-$/, '')
  
  return `${base || 'product'}-${nanoid(6)}`
}

/**
 * Truncate text
 */
export function truncate(str: string, length: number): string {
  return str.length > length ? `${str.slice(0, length)}…` : str
}
