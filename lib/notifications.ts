import { sendEmail } from './email'
import {
  paymentConfirmationSellerHtml,
  paymentConfirmationBuyerHtml,
} from './emails/templates'

export async function sendPaymentNotification(params: {
  sellerEmail: string
  buyerEmail: string
  productName: string
  amount: number
  txRef: string
}) {
  const { sellerEmail, buyerEmail, productName, amount } = params
  const amountInNaira = (amount / 100).toLocaleString()

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000'

  await Promise.all([
    sendEmail({
      to: sellerEmail,
      subject: `New Sale! ₦${amountInNaira} — ${productName}`,
      text: `You just sold ${productName} for ₦${amountInNaira}. Check your dashboard at ${appUrl}/dashboard`,
      html: paymentConfirmationSellerHtml(productName, amountInNaira, buyerEmail, `${appUrl}/dashboard`),
    }),
    ...(buyerEmail
      ? [
          sendEmail({
            to: buyerEmail,
            subject: `Payment Confirmed — ${productName} — ₦${amountInNaira}`,
            text: `Your payment of ₦${amountInNaira} for ${productName} was successful.`,
            html: paymentConfirmationBuyerHtml(productName, amountInNaira),
          }),
        ]
      : []),
  ])
}
