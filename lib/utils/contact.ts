export const getContactDetails = () => {
  const rawPhone = process.env.NEXT_PUBLIC_CONTACT_PHONE || ''

  // Remove everything except digits
  const digits = rawPhone.replace(/\D/g, '')

  // Format for display (basic UK style grouping)
  const formattedPhone = rawPhone.replace(/^(\+\d{2})(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3 $4')

  return {
    rawPhone,
    digits,
    formattedPhone,
    whatsappLink: `https://wa.me/${digits}`,
    telLink: `tel:${rawPhone}`,
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || '',
    mailto: `mailto:${process.env.NEXT_PUBLIC_CONTACT_EMAIL}`,
  }
}
