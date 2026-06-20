export function welcomeEmailHtml(name: string, businessName: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 32px;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center">
        <table width="480" cellpadding="24" cellspacing="0" style="background: #fff; border-radius: 8px;">
          <tr>
            <td align="center" style="font-size: 32px; font-weight: 700; color: #7c3aed; padding-bottom: 0;">SellSnap</td>
          </tr>
          <tr>
            <td style="font-size: 16px; color: #333;">
              <p>Hi ${name},</p>
              <p>Welcome to <strong>SellSnap</strong>! Your business <strong>${businessName}</strong> is all set up.</p>
              <p>You can now create products and start sharing payment links with your customers in seconds.</p>
              <table width="100%" cellpadding="12" cellspacing="0">
                <tr>
                  <td align="center" style="background: #7c3aed; border-radius: 6px;">
                    <a href="${process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000'}/dashboard" style="color: #fff; text-decoration: none; font-weight: 600; font-size: 15px; display: block;">Go to Dashboard</a>
                  </td>
                </tr>
              </table>
              <p style="color: #666; font-size: 14px;">If you have any questions, just reply to this email.</p>
              <p style="color: #666; font-size: 14px;">— The SellSnap Team</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function paymentConfirmationSellerHtml(productName: string, amountInNaira: string, buyerEmail: string, dashboardUrl: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 32px;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center">
        <table width="480" cellpadding="24" cellspacing="0" style="background: #fff; border-radius: 8px;">
          <tr>
            <td align="center" style="font-size: 32px; padding-bottom: 0;">🎉</td>
          </tr>
          <tr>
            <td style="font-size: 16px; color: #333;">
              <p><strong>You made a sale!</strong></p>
              <table width="100%" cellpadding="8" style="background: #f9f9f9; border-radius: 6px; margin: 12px 0;">
                <tr><td style="color: #666;">Product</td><td style="font-weight: 600;">${productName}</td></tr>
                <tr><td style="color: #666;">Amount</td><td style="font-weight: 600;">₦${amountInNaira}</td></tr>
                <tr><td style="color: #666;">Buyer</td><td>${buyerEmail}</td></tr>
              </table>
              <table width="100%" cellpadding="12" cellspacing="0">
                <tr>
                  <td align="center" style="background: #7c3aed; border-radius: 6px;">
                    <a href="${dashboardUrl}" style="color: #fff; text-decoration: none; font-weight: 600; font-size: 15px; display: block;">View in Dashboard</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function paymentConfirmationBuyerHtml(productName: string, amountInNaira: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 32px;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center">
        <table width="480" cellpadding="24" cellspacing="0" style="background: #fff; border-radius: 8px;">
          <tr>
            <td align="center" style="font-size: 32px; padding-bottom: 0;">✅</td>
          </tr>
          <tr>
            <td style="font-size: 16px; color: #333;">
              <p><strong>Payment successful!</strong></p>
              <table width="100%" cellpadding="8" style="background: #f9f9f9; border-radius: 6px; margin: 12px 0;">
                <tr><td style="color: #666;">Product</td><td style="font-weight: 600;">${productName}</td></tr>
                <tr><td style="color: #666;">Amount</td><td style="font-weight: 600;">₦${amountInNaira}</td></tr>
              </table>
              <p style="color: #666; font-size: 14px;">The seller will process your order shortly. You can contact them directly if you have any questions.</p>
              <p style="color: #666; font-size: 14px;">— The SellSnap Team</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function passwordResetHtml(resetUrl: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 32px;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center">
        <table width="480" cellpadding="24" cellspacing="0" style="background: #fff; border-radius: 8px;">
          <tr>
            <td align="center" style="font-size: 32px; font-weight: 700; color: #7c3aed; padding-bottom: 0;">SellSnap</td>
          </tr>
          <tr>
            <td style="font-size: 16px; color: #333;">
              <p>You requested a password reset.</p>
              <p>Click the button below to set a new password. This link expires in 1 hour.</p>
              <table width="100%" cellpadding="12" cellspacing="0">
                <tr>
                  <td align="center" style="background: #7c3aed; border-radius: 6px;">
                    <a href="${resetUrl}" style="color: #fff; text-decoration: none; font-weight: 600; font-size: 15px; display: block;">Reset Password</a>
                  </td>
                </tr>
              </table>
              <p style="color: #666; font-size: 14px;">If you didn't request this, you can safely ignore this email.</p>
              <p style="color: #666; font-size: 14px;">— The SellSnap Team</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
