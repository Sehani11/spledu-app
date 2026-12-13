import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'

import { BookOpen, Users } from 'lucide-react'

import { ProgrammeSessionBooking } from '@/components/programmes/ProgrammeSessionBooking'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

import * as programmeService from '@/services/programme.service'
import { getCountryPriceMap } from '@/services/country-price.service'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const programme = await programmeService.getBySlug(slug)
  if (!programme) return {}

  const description = programme.description.slice(0, 160)

  return {
    title: programme.title,
    description,
    alternates: { canonical: `${siteUrl}/programmes/${slug}` },
    openGraph: {
      title: `${programme.title} | SPL Education & Training`,
      description,
      url: `${siteUrl}/programmes/${slug}`,
      type: 'website',
    },
  }
}

function fmtPrice(price: number, currency: string) {
  if (currency === 'GBP') return `£${price.toFixed(2)}`
  if (currency === 'LKR') return `LKR ${price.toLocaleString()}`
  return `${currency} ${price.toFixed(2)}`
}

const deliveryLabels: Record<string, string> = {
  'self-paced': 'Self-Paced',
  download: 'Download',
  live: 'Live Sessions',
  'group-live': 'Group Live',
}

const ProgrammeDetailPage = async ({ params }: Props) => {
  const { slug } = await params
  const programme = await programmeService.getBySlug(slug)

  if (!programme) notFound()

  const regionalPricingEnabled = process.env.NEXT_PUBLIC_REGIONAL_PRICING === 'true'

  let countryPriceMap: Awaited<ReturnType<typeof getCountryPriceMap>> = null
  if (regionalPricingEnabled) {
    const headersList = await headers()
    const country =
      headersList.get('x-vercel-ip-country') ||
      headersList.get('cf-ipcountry') ||
      process.env.NEXT_PUBLIC_DEV_COUNTRY ||
      null
    countryPriceMap = country ? await getCountryPriceMap(programme.id, country) : null
  }

  const deliveryTypes = (programme.deliveryTypes ?? []) as string[]
  const deliveryPricing = (programme.deliveryPricing ?? {}) as Record<string, number>

  // Booking price: prefer regional live-session price, fall back to default
  let bookingPrice = programme.price
  if (countryPriceMap) {
    if (countryPriceMap['live']) {
      bookingPrice = countryPriceMap['live'].price * (programme.liveSessionDurationHours || 1)
    } else if (countryPriceMap[deliveryTypes[0]]) {
      bookingPrice = countryPriceMap[deliveryTypes[0]].price
      if (deliveryTypes[0] === 'group-live' && deliveryPricing['group-live-hours']) {
        bookingPrice *= deliveryPricing['group-live-hours']
      }
    }
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: programme.title,
    description: programme.description,
    provider: {
      '@type': 'EducationalOrganization',
      name: 'SPL Education & Training',
      url: siteUrl,
    },
    educationalLevel: programme.level,
    offers: {
      '@type': 'Offer',
      price: programme.price,
      priceCurrency: 'GBP',
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
        <PageHeader
          title={programme.title}
          breadcrumbs={[
            { label: 'Home', href: '/' },
            { label: 'Courses', href: '/programmes' },
            { label: programme.title },
          ]}
        />
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="relative w-full aspect-[2.4] overflow-hidden rounded-xl bg-gradient-to-br from-primary/15 to-primary/5">
              <div className="absolute inset-0 flex items-center justify-center">
                {programme.imageUrl.length > 0 ? (
                  <img
                    src={programme.imageUrl}
                    alt={programme.title}
                    className="w-full h-full object-top object-cover"
                  />
                ) : (
                  <span className="text-8xl font-bold text-primary/10">
                    {programme.title.charAt(0)}
                  </span>
                )}
              </div>
              {programme.badge && (
                <Badge className="absolute right-4 top-4 bg-accent text-foreground">
                  {programme.badge}
                </Badge>
              )}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {programme.level && <Badge variant="secondary">{programme.level}</Badge>}
              {programme.category && <Badge variant="outline">{programme.category.title}</Badge>}
            </div>
            {programme.description && (
              <div className="mt-6">
                <h2 className="text-lg font-semibold text-foreground">About this Course</h2>
                <p className="mt-3 text-muted-foreground leading-relaxed">{programme.description}</p>
              </div>
            )}

            {/* Dynamic page content sections */}
            {Object.entries((programme.pageContent ?? {}) as Record<string, string[]>)
              .filter(([, items]) => Array.isArray(items) && items.length > 0)
              .map(([heading, items]) => (
                <div key={heading} className="mt-6">
                  <h2 className="text-lg font-semibold text-foreground">{heading}</h2>
                  <ul className="mt-3 flex flex-col gap-2">
                    {items.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-muted-foreground">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

          </div>
          <div>
            <Card className="sticky top-24 gap-0 py-0">
              <CardContent className="flex flex-col gap-4 p-6">
                {/* Pricing section */}
                <div className="flex flex-col gap-1.5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Pricing</p>
                  {deliveryTypes.map((dt) => {
                    const regional = countryPriceMap?.[dt]
                    const label = deliveryLabels[dt] ?? dt
                    
                    let displayPrice = 0
                    let currency = 'GBP'
                    
                    if (regional) {
                      displayPrice = regional.price
                      currency = regional.currency
                      if (dt === 'live' && programme.liveSessionDurationHours) {
                        displayPrice *= programme.liveSessionDurationHours
                      } else if (dt === 'group-live' && deliveryPricing['group-live-hours']) {
                        displayPrice *= deliveryPricing['group-live-hours']
                      }
                    } else {
                      displayPrice = deliveryPricing[dt] ?? programme.price
                    }

                    let priceStr = regional
                      ? fmtPrice(displayPrice, currency)
                      : `£${displayPrice.toFixed(2)}`

                    if (dt === 'live' && programme.liveHourlyRate && programme.liveSessionDurationHours) {
                      priceStr = `${priceStr} (${programme.liveSessionDurationHours}h)`
                    } else if (dt === 'group-live' && deliveryPricing['group-live-rate'] && deliveryPricing['group-live-hours']) {
                      priceStr = `${priceStr} (${deliveryPricing['group-live-hours']}h)`
                    }

                    return (
                      <div key={dt} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-semibold text-foreground">{priceStr}</span>
                      </div>
                    )
                  })}
                </div>
                <Separator />
                <ProgrammeSessionBooking
                  programmeId={programme.id}
                  programmeName={programme.title}
                  price={bookingPrice}
                />
                <Separator />
                <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    Full course materials
                    <Badge variant="secondary" className="ml-auto text-xs">Coming Soon</Badge>
                  </li>
                  <li className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    Expert tutor support
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

      </div>
    </>
  )
}

export default ProgrammeDetailPage
