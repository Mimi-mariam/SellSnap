import { type Metadata } from 'next'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { formatPrice } from '@/lib/utils'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { CheckoutButton } from '@/components/features/checkout/CheckoutButton'
import Link from 'next/link'
import styles from './ProductPage.module.css'

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = await db.product.findUnique({
    where: { uniqueSlug: slug },
    include: { user: { select: { businessName: true } } }
  })

  if (!product) return { title: 'Product Not Found | SellSnap' }

  return {
    title: `${product.name} | ${product.user.businessName} on SellSnap`,
    description: product.description,
    openGraph: {
      title: product.name,
      description: product.description,
      images: [product.imageUrl],
    },
  }
}

async function getProduct(slug: string) {
  const product = await db.product.findUnique({
    where: { uniqueSlug: slug },
    include: {
      user: {
        select: {
          businessName: true,
          name: true,
        }
      }
    }
  })
  
  return product
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = await getProduct(slug)

  if (!product) {
    return (
      <div className={styles.root}>
        <div className={styles.container}>
          <div className={styles.errorCard}>
            <div className={styles.errorIcon}>🔍</div>
            <h1>Product not available</h1>
            <p>The product you are looking for might have been removed or the link is invalid.</p>
            <Link href="/">
              <Button variant="outline">Browse SellSnap</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Fetch more products from the same seller
  const moreProducts = await db.product.findMany({
    where: { 
      userId: product.userId,
      NOT: { id: product.id }
    },
    take: 3,
  })

  const priceFormatted = formatPrice(product.price)

  return (
    <div className={styles.root}>
      <main className={styles.container}>
        <Card className={styles.card} padding="none">
          <div className={styles.grid}>
            <div className={styles.imageSection}>
              <img 
                src={product.imageUrl} 
                alt={product.name} 
                className={styles.image}
              />
            </div>
            
            <div className={styles.infoSection}>
              <div className={styles.header}>
                <span className={styles.businessName}>{product.user.businessName}</span>
                <h1 className={styles.productName}>{product.name}</h1>
                <div className={styles.price}>{priceFormatted}</div>
              </div>
              
              <div className={styles.description}>
                <p>{product.description}</p>
              </div>
              
              <div className={styles.actions}>
                <CheckoutButton productSlug={slug} />
                <p className={styles.trustBadge}>
                  Secured by Flutterwave
                </p>
              </div>
            </div>
          </div>
        </Card>

        {moreProducts.length > 0 && (
          <div className={styles.moreFromSeller}>
            <h2 className={styles.moreTitle}>More from {product.user.businessName}</h2>
            <div className={styles.moreGrid}>
              {moreProducts.map((p: any) => (
                <Link key={p.id} href={`/p/${p.uniqueSlug}`} className={styles.moreCard}>
                  <img src={p.imageUrl} alt={p.name} />
                  <div className={styles.moreInfo}>
                    <h3>{p.name}</h3>
                    <p>{formatPrice(p.price)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
        
        <footer className={styles.footer}>
          <p>Powered by <Link href="/">SellSnap</Link></p>
        </footer>
      </main>
    </div>
  )
}
