import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { formatPrice } from '@/lib/utils'
import Link from 'next/link'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ProductCard } from '@/components/features/products/ProductCard'
import styles from './Dashboard.module.css'
import productsStyles from './products/ProductsList.module.css'
import ordersStyles from './orders/OrdersList.module.css'

async function OverviewSection() {
  const session = await auth()
  const userId = session?.user?.id

  const now = new Date()
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000)

  const [
    currentOrdersCount,
    previousOrdersCount,
    currentRevenue,
    previousRevenue,
    ordersCount,
    totalRevenue,
    recentOrders,
    topProduct,
  ] = await Promise.all([
    db.order.count({ where: { product: { userId }, status: 'PAID', createdAt: { gte: thirtyDaysAgo } } }),
    db.order.count({ where: { product: { userId }, status: 'PAID', createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } } }),
    db.order.aggregate({ where: { product: { userId }, status: 'PAID', createdAt: { gte: thirtyDaysAgo } }, _sum: { amount: true } }),
    db.order.aggregate({ where: { product: { userId }, status: 'PAID', createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } }, _sum: { amount: true } }),
    db.order.count({ where: { product: { userId }, status: 'PAID' } }),
    db.order.aggregate({ where: { product: { userId }, status: 'PAID' }, _sum: { amount: true } }),
    db.order.findMany({
      where: { product: { userId }, status: 'PAID' },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
      take: 5
    }),
    db.product.findFirst({
      where: { userId },
      include: { _count: { select: { orders: { where: { status: 'PAID' } } } } },
      orderBy: { orders: { _count: 'desc' } }
    }),
  ])

  const revenue = totalRevenue._sum.amount || 0
  const prevRevenue = previousRevenue._sum.amount || 0
  const currentRev = currentRevenue._sum.amount || 0
  const prevOrders = previousOrdersCount
  const currOrders = currentOrdersCount

  function calcChange(current: number, previous: number): { pct: number; up: boolean } | null {
    if (previous === 0 && current === 0) return null
    if (previous === 0) return { pct: 100, up: true }
    const pct = Math.round(((current - previous) / previous) * 100)
    return { pct: Math.abs(pct), up: pct >= 0 }
  }

  const revenueChange = calcChange(currentRev, prevRevenue)
  const ordersChange = calcChange(currOrders, prevOrders)
  const topProductPrev = topProduct ? await db.order.count({
    where: { productId: topProduct.id, status: 'PAID', createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } }
  }) : 0
  const topProductCurr = topProduct ? await db.order.count({
    where: { productId: topProduct.id, status: 'PAID', createdAt: { gte: thirtyDaysAgo } }
  }) : 0
  const topProductChange = calcChange(topProductCurr, topProductPrev)

  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.title}>Dashboard</h1>
        <p className={styles.subtitle}>Welcome back, {session?.user?.name}</p>
      </header>

      <div className={styles.statsGrid}>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Total Revenue</span>
          <span className={styles.statValue}>{formatPrice(revenue)}</span>
          <div className={styles.statTrendRow}>
            <span className={styles.statPeriod}>last 30d: {formatPrice(currentRev)}</span>
            {revenueChange && (
              <span className={revenueChange.up ? styles.statTrendPillUp : styles.statTrendPillDown}>
                <span className={styles.statTrendArrow}>{revenueChange.up ? '↑' : '↓'}</span>
                {revenueChange.pct}%
              </span>
            )}
          </div>
          <div className={styles.statBarTrack}>
            <div
              className={styles.statBarFill}
              style={{ width: `${Math.min((prevRevenue + currentRev > 0 ? (currentRev / (prevRevenue + currentRev)) * 100 : 50), 100)}%` }}
            />
          </div>
          <div className={styles.statBarLabels}>
            <span className={styles.statBarLabelPrev}>Prev: {formatPrice(prevRevenue)}</span>
            <span className={styles.statBarLabelCurr}>Curr: {formatPrice(currentRev)}</span>
          </div>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Total Orders</span>
          <span className={styles.statValue}>{ordersCount}</span>
          <div className={styles.statTrendRow}>
            <span className={styles.statPeriod}>last 30d: {currOrders}</span>
            {ordersChange && (
              <span className={ordersChange.up ? styles.statTrendPillUp : styles.statTrendPillDown}>
                <span className={styles.statTrendArrow}>{ordersChange.up ? '↑' : '↓'}</span>
                {ordersChange.pct}%
              </span>
            )}
          </div>
          <div className={styles.statBarTrack}>
            <div
              className={styles.statBarFill}
              style={{ width: `${Math.min((prevOrders + currOrders > 0 ? (currOrders / (prevOrders + currOrders)) * 100 : 50), 100)}%` }}
            />
          </div>
          <div className={styles.statBarLabels}>
            <span className={styles.statBarLabelPrev}>Prev: {prevOrders}</span>
            <span className={styles.statBarLabelCurr}>Curr: {currOrders}</span>
          </div>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Top Product</span>
          <span className={styles.statValueSmall}>{topProduct?.name || 'N/A'}</span>
          {topProduct && (
            <>
              <span className={styles.statSubText}>{topProduct._count.orders} total sales</span>
              <div className={styles.statTrendRow}>
                <span className={styles.statPeriod}>last 30d: {topProductCurr} sales</span>
                {topProductChange && (
                  <span className={topProductChange.up ? styles.statTrendPillUp : styles.statTrendPillDown}>
                    <span className={styles.statTrendArrow}>{topProductChange.up ? '↑' : '↓'}</span>
                    {topProductChange.pct}%
                  </span>
                )}
              </div>
              <div className={styles.statBarTrack}>
                <div
                  className={styles.statBarFill}
                  style={{ width: `${Math.min((topProductPrev + topProductCurr > 0 ? (topProductCurr / (topProductPrev + topProductCurr)) * 100 : 50), 100)}%` }}
                />
              </div>
              <div className={styles.statBarLabels}>
                <span className={styles.statBarLabelPrev}>Prev: {topProductPrev}</span>
                <span className={styles.statBarLabelCurr}>Curr: {topProductCurr}</span>
              </div>
            </>
          )}
        </Card>
      </div>

      <div className={styles.grid}>
        <section className={styles.mainSection}>
          <Card className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>Recent Orders</h2>
              <Link href="/dashboard?tab=orders" className={styles.viewAll}>View All</Link>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Buyer</th>
                    <th>Amount</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={styles.emptyCell}>No sales yet. Share your links!</td>
                    </tr>
                  ) : (
                    recentOrders.map((order) => (
                      <tr key={order.id}>
                        <td>{order.product.name}</td>
                        <td>{order.buyerEmail?.split('@')[0]}</td>
                        <td>{formatPrice(order.amount)}</td>
                        <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        <section className={styles.sideSection}>
          <Card className={styles.tipCard}>
            <h3 className={styles.tipTitle}>💡 Growth Tip</h3>
            <p className={styles.tipText}>
              Share your product link on your <strong>WhatsApp Status</strong> or <strong>Instagram Bio</strong>.
              Sellers who share links on WhatsApp see 3x higher conversion!
            </p>
            <Link href="/dashboard/products/new">
              <Button fullWidth>Create New Link</Button>
            </Link>
          </Card>
        </section>
      </div>
    </>
  )
}

async function ProductsSection() {
  const session = await auth()

  const products = await db.product.findMany({
    where: { userId: session?.user?.id },
    orderBy: { createdAt: 'desc' },
  })

  return (
    <>
      <header className={styles.tabHeader}>
        <div>
          <h1 className={styles.tabTitle}>Your Products</h1>
          <p className={styles.tabSubtitle}>Manage your products and their payment links.</p>
        </div>
        <Link href="/dashboard/products/new">
          <Button>Create Product</Button>
        </Link>
      </header>

      {products.length === 0 ? (
        <Card className={productsStyles.emptyState}>
          <div className={productsStyles.emptyIcon}>📦</div>
          <h3>No products yet</h3>
          <p>Create your first product to start accepting payments.</p>
          <Link href="/dashboard/products/new">
            <Button variant="outline">Create Product</Button>
          </Link>
        </Card>
      ) : (
        <div className={productsStyles.grid}>
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </>
  )
}

async function OrdersSection() {
  const session = await auth()

  const orders = await db.order.findMany({
    where: {
      product: { userId: session?.user?.id }
    },
    include: { product: true },
    orderBy: { createdAt: 'desc' },
  })

  return (
    <>
      <header className={styles.tabHeader}>
        <h1 className={styles.tabTitle}>Your Orders</h1>
        <p className={styles.tabSubtitle}>Track your sales and payment statuses.</p>
      </header>

      <Card padding="none">
        <div className={ordersStyles.tableWrapper}>
          <table className={ordersStyles.table}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>Buyer Email</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={5} className={ordersStyles.emptyCell}>
                    No orders found. Start sharing your product links!
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id}>
                    <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div className={ordersStyles.productCell}>
                        <img src={order.product.imageUrl} alt={order.product.name} className={ordersStyles.productThumbnail} />
                        <span>{order.product.name}</span>
                      </div>
                    </td>
                    <td>{order.buyerEmail || 'Anonymous'}</td>
                    <td>{formatPrice(order.amount)}</td>
                    <td>
                      <Badge variant={order.status === 'PAID' ? 'success' : order.status === 'FAILED' ? 'error' : 'warning'}>
                        {order.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  const currentTab = tab || 'overview'

  return (
    <div className={styles.container}>
      {currentTab === 'overview' && <OverviewSection />}
      {currentTab === 'products' && <ProductsSection />}
      {currentTab === 'orders' && <OrdersSection />}
    </div>
  )
}
