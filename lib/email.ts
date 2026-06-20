import { Resend } from 'resend'

interface EmailOptions {
  to: string
  subject: string
  text: string
  html: string
}

let resend: Resend | null = null

function getResend(): Resend {
  if (!resend) {
    resend = new Resend(process.env.RESEND_API_KEY!)
  }
  return resend
}

export async function sendEmail({ to, subject, text, html }: EmailOptions) {
  const from = process.env.EMAIL_FROM

  if (!from) {
    console.warn('[Email] EMAIL_FROM not set — using Resend default (onboarding@resend.dev)')
  }

  const resend = getResend()
  const result = await resend.emails.send({
    ...(from ? { from } : {}),
    to,
    subject,
    text,
    html,
  })

  if (result.error) {
    throw new Error(`Resend error: ${result.error.message}`)
  }
}
