import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const businessDescription = typeof body.businessDescription === 'string'
      ? body.businessDescription.trim() || null
      : null

    await db.user.update({
      where: { id: session.user.id },
      data: {
        onboardingComplete: true,
        ...(businessDescription !== null ? { businessDescription } : {}),
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Onboarding completion error:', error)
    return NextResponse.json({ error: 'Failed to complete onboarding' }, { status: 500 })
  }
}
