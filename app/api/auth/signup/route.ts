import { type NextRequest } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { handleApiError } from '@/lib/error'
import { sendEmail } from '@/lib/email'
import { welcomeEmailHtml } from '@/lib/emails/templates'

const SignupSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  businessName: z.string().min(2).max(100),
  password: z.string().min(8),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = SignupSchema.safeParse(body)
    
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 })
    }

    const { name, email, businessName, password } = parsed.data

    const existing = await db.user.findUnique({
      where: { email },
    })

    if (existing) {
      return Response.json({ error: 'User already exists with this email' }, { status: 409 })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const user = await db.user.create({
      data: {
        name,
        email,
        businessName,
        passwordHash,
      },
    })

    sendEmail({
      to: email,
      subject: `Welcome to SellSnap, ${name}!`,
      text: `Hi ${name}, welcome to SellSnap! Your business ${businessName} is all set up. You can now create products and start sharing payment links.`,
      html: welcomeEmailHtml(name, businessName),
    }).catch(err => console.error('[Signup] Welcome email failed:', err))

    const { passwordHash: _, ...safeUser } = user
    return Response.json({ data: safeUser }, { status: 201 })

  } catch (error) {
    return handleApiError(error)
  }
}
