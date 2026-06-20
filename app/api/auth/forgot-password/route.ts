import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'
import { randomUUID } from 'crypto'
import { sendEmail } from '@/lib/email'
import { passwordResetHtml } from '@/lib/emails/templates'

const prisma = new PrismaClient()

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json()

    const user = await prisma.user.findUnique({
      where: { email },
    })

    if (!user) {
      return NextResponse.json({ message: 'If an account exists, you will receive an email' })
    }

    const token = randomUUID()
    const expiresAt = new Date(Date.now() + 3600000) // 1 hour

    await prisma.passwordResetToken.create({
      data: {
        token,
        expiresAt,
        userId: user.id,
      },
    })

    const resetUrl = `${process.env.NEXTAUTH_URL}/auth/reset-password?token=${token}`

    await sendEmail({
      to: email,
      subject: 'Reset your SellSnap password',
      text: `Click the link to reset your password: ${resetUrl}. This link expires in 1 hour.`,
      html: passwordResetHtml(resetUrl),
    })

    return NextResponse.json({ message: 'If an account exists, you will receive an email' })
  } catch (error) {
    console.error('Forgot password error:', error)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
  }
}
