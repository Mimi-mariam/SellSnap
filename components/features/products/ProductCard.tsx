'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { formatPrice } from '@/lib/utils'
import styles from './ProductCard.module.css'

interface ProductCardProps {
  product: {
    id: string
    name: string
    price: number
    imageUrl: string
    uniqueSlug: string
  }
}

export function ProductCard({ product }: ProductCardProps) {
  const router = useRouter()
  const [copied, setCopied] = useState(false)

  const shareUrl = `${window.location.origin}/p/${product.uniqueSlug}`

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy link', err)
    }
  }

  return (
    <Card className={styles.root} padding="none">
      <div className={styles.imageContainer}>
        <img src={product.imageUrl} alt={product.name} className={styles.image} />
      </div>
      <div className={styles.info}>
        <h3 className={styles.name}>{product.name}</h3>
        <p className={styles.price}>{formatPrice(product.price)}</p>
        <div className={styles.actions}>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={copyToClipboard}
            className={styles.copyBtn}
          >
            {copied ? 'Copied!' : 'Copy Link'}
          </Button>
          <Link href={`/p/${product.uniqueSlug}`} target="_blank">
            <Button variant="ghost" size="sm">View</Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={() => router.push(`/dashboard/products/${product.id}/edit`)}>Edit</Button>
        </div>
      </div>
    </Card>
  )
}
