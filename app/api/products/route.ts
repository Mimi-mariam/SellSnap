import { type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { generateSlug } from '@/lib/utils'
import { handleApiError } from '@/lib/error'

const CreateProductSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  description: z.string().min(10).max(1000).trim(),
  // price is incoming as Naira (number), convert to kobo (int)
  price: z.number().positive().max(10000000).transform(val => Math.round(val * 100)),
  imageUrl: z.string().refine((val) => val.startsWith('https://') || val.startsWith('/uploads/'), {
    message: 'Image must be an HTTPS URL or an uploaded image',
  }),
})

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const parsed = CreateProductSchema.safeParse(body)
    
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 })
    }

    const { name, description, price, imageUrl } = parsed.data
    const uniqueSlug = generateSlug(name)

    const product = await db.product.create({
      data: {
        name,
        description,
        price,
        imageUrl,
        uniqueSlug,
        userId: session.user.id,
      },
    })

    return Response.json({ data: product }, { status: 201 })

  } catch (error) {
    return handleApiError(error)
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const products = await db.product.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
    })

    return Response.json({ data: products })

  } catch (error) {
    return handleApiError(error)
  }
}
