'use client'

import Link from 'next/link'

import type { Programme } from '@/types'
import { Download, Monitor, Radio } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

import {
  formatRegionalPrice,
  useProgrammeCountryPrices,
  useUserCountry,
} from '@/hooks/api/use-country-prices'

const deliveryIcons = {
  'self-paced': Monitor,
  download: Download,
  live: Radio,
}

const deliveryLabels = {
  'self-paced': 'Self-Paced',
  download: 'Download',
  live: 'Live Sessions',
  'group-live': 'Group Live Sessions',
}

interface ProgrammeCardProps {
  programme: Programme
}

export const ProgrammeCard = ({ programme }: ProgrammeCardProps) => {
  const types = programme.deliveryTypes ?? []
  const pricing = (programme.deliveryPricing ?? {}) as Record<string, number>

  const regionalPricingEnabled = process.env.NEXT_PUBLIC_REGIONAL_PRICING === 'true'

  const { data: country } = useUserCountry()
  const { data: countryPrices } = useProgrammeCountryPrices(
    regionalPricingEnabled ? programme.id : null,
    regionalPricingEnabled ? country : null,
  )

  function renderPrice(dt: string) {
    let priceStr = ''
    let total = pricing[dt] ?? 0
    let currencySymbol = '£'
    let isRegional = false

    if (countryPrices?.[dt]) {
      let { price, currency } = countryPrices[dt]

      if (dt === 'live' && programme.liveSessionDurationHours) {
        price = price * programme.liveSessionDurationHours
      } else if (dt === 'group-live' && pricing['group-live-hours']) {
        price = price * pricing['group-live-hours']
      }

      priceStr = formatRegionalPrice(price, currency)
      total = price
      currencySymbol = currency === 'GBP' ? '£' : currency === 'LKR' ? 'LKR ' : `${currency} `
      isRegional = true
    } else {
      priceStr = `£${total.toFixed(2)}`
    }

    if (dt === 'live' && programme.liveHourlyRate && programme.liveSessionDurationHours) {
      return `${priceStr} (${programme.liveSessionDurationHours}h)`
    }

    if (dt === 'group-live' && pricing['group-live-rate'] && pricing['group-live-hours']) {
      const hours = pricing['group-live-hours']
      return `${priceStr} (${hours}h)`
    }

    return priceStr
  }

  return (
    <Card className="group gap-0 overflow-hidden h-full py-0 transition-shadow hover:shadow-md">
      <div className="relative w-full aspect-[2.4] bg-gradient-to-br from-primary/10 to-primary/5">
        <div className="absolute inset-0 flex items-center justify-center">
          {programme.imageUrl.length > 0 ? (
            <img
              src={programme.imageUrl}
              alt={programme.title}
              className="w-full h-full object-top object-cover"
            />
          ) : (
            <span className="heading-4 font-bold text-primary/10">{programme.title.charAt(0)}</span>
          )}
        </div>
        {programme.badge && (
          <Badge className="absolute right-3 top-3 bg-accent text-foreground hover:bg-accent/90">
            {programme.badge}
          </Badge>
        )}
      </div>
      <CardContent className="flex flex-1 flex-col justify-start gap-2 p-4">
        <div className="flex flex-col justify-between items-start">
          <div className="flex flex-col gap-1">
            <h3 className="font-semibold text-foreground leading-tight group-hover:text-primary transition-colors">
              {programme.title}
            </h3>
            <p className="line-clamp-2 text-sm text-muted-foreground font-medium">
              {programme.description}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2 pt-2">
            <Badge variant="secondary" className="text-xs text-white">
              {programme.level}
            </Badge>
            {types.map((dt) => {
              const Icon = deliveryIcons[dt as keyof typeof deliveryIcons]
              return (
                <span
                  key={dt}
                  className="flex items-center gap-1 text-xs text-muted-foreground font-medium"
                >
                  {Icon && <Icon className="h-3 w-3" />}
                  {deliveryLabels[dt as keyof typeof deliveryLabels] ?? dt}
                </span>
              )
            })}
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex flex-col gap-3 border-t border-border px-4 py-3">
        <div className="w-full flex flex-col gap-1">
          {types.length > 0 ? (
            types.map((dt) => (
              <div key={dt} className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">
                  {deliveryLabels[dt as keyof typeof deliveryLabels] ?? dt}:
                </span>
                <span className="text-xs font-semibold text-foreground">{renderPrice(dt)}</span>
              </div>
            ))
          ) : (
            <span className="body-text-lg text-foreground">£{programme.price.toFixed(2)}</span>
          )}
        </div>
        <Button size="sm" asChild className="w-full">
          <Link href={`/programmes/${programme.slug}`}>View Details</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
