import { NextResponse } from 'next/server'

export function handleApiError(error: any) {
  console.error('[API Error]', error)

  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' && error.code.startsWith('P')) {
    const code = error.code
    switch (code) {
      case 'P2002':
        return NextResponse.json({ error: 'Duplicate entry (unique constraint violation)' }, { status: 409 })
      case 'P2025':
        return NextResponse.json({ error: 'Record not found' }, { status: 404 })
      case 'P2003':
        return NextResponse.json({ error: 'Invalid reference (foreign key violation)' }, { status: 400 })
      default:
        return NextResponse.json({ error: `Database error: ${code}` }, { status: 500 })
    }
  }

  if (error instanceof Error) {
    console.error('[API Error Detail]', error.message, error.stack)
    return NextResponse.json({ error: error.message || 'Something went wrong' }, { status: 500 })
  }

  return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
}
