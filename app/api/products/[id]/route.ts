import { type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { handleApiError } from '@/lib/error'

const UpdateProductSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  description: z.string().min(10).max(1000).trim().optional(),
  price: z.number().positive().max(10000000).transform(val => Math.round(val * 100)).optional(),
  imageUrl: z.string().refine((val) => val.startsWith('https://') || val.startsWith('/uploads/'), {
    message: 'Image must be an HTTPS URL or an uploaded image',
  }).optional(),
})

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const product = await db.product.findUnique({ where: { id } })
    if (!product) {
      return Response.json({ error: 'Product not found' }, { status: 404 })
    }
    if (product.userId !== session.user.id) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    const parsed = UpdateProductSchema.safeParse(body)

    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 })
    }

    const updated = await db.product.update({
      where: { id },
      data: parsed.data,
    })

    return Response.json({ data: updated })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const product = await db.product.findUnique({ where: { id } })
    if (!product) {
      return Response.json({ error: 'Product not found' }, { status: 404 })
    }
    if (product.userId !== session.user.id) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    await db.product.delete({ where: { id } })

    return Response.json({ status: 'deleted' })
  } catch (error) {
    return handleApiError(error)
  }
}
