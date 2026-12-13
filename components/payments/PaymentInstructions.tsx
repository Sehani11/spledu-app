"use client";

import Link from "next/link";
import { Building2, Info, MapPin } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useBankDetails, useCountryPrices, useGeoCountry } from "@/hooks/api/use-payments";
import { useProgrammes } from "@/hooks/api/use-programmes";

interface PaymentInstructionsProps {
  programmeName: string;
  amount: number;
  paymentReference: string;
  programmeId?: string | null;
  deliveryType?: string | null;
  hoursBooked?: number | null;
}

export function PaymentInstructions({
  programmeName,
  amount,
  paymentReference,
  programmeId,
  deliveryType,
  hoursBooked,
}: PaymentInstructionsProps) {
  const { data: detectedCountry, isLoading: isGeoLoading } = useGeoCountry();

  // Sri Lanka special: only show if country is LK
  const isLK = detectedCountry === "LK";

  const { data: bankDetails, isLoading: isBankLoading } = useBankDetails(isLK ? "LK" : null);
  const { data: countryPrices, isLoading: isPricesLoading } = useCountryPrices(
    isLK && programmeId ? programmeId : null,
    isLK ? "LK" : undefined
  );
  const { data: programmes } = useProgrammes();

  const isLoading = isGeoLoading || isBankLoading || isPricesLoading;

  // Find LKR price for this delivery type, if available
  const lkrPriceEntry = countryPrices?.find(
    (cp) => !deliveryType || cp.deliveryType === deliveryType
  );
  const showLkrPrice = isLK && !!lkrPriceEntry;

  const displayAmount = amount;
  const displayCurrency = showLkrPrice ? "LKR" : "GBP";
  const displaySymbol = showLkrPrice ? "LKR" : "£";

  if (isLoading) return <LoadingSpinner />;

  if (!bankDetails) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Info className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="text-lg font-semibold text-foreground">
            Payment Details Being Set Up
          </h3>
          <p className="mt-2 text-muted-foreground">
            Payment details are being set up. Please contact us for payment
            instructions.
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/contact">Contact Us</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Payment Instructions
          </CardTitle>
          <CardDescription>
            Follow the steps below to complete your bank transfer. Your payment
            is safe and secure.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {showLkrPrice ? (
            <div style={{ borderRadius: '0.75rem', border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', padding: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                <MapPin style={{ marginTop: '0.125rem', height: '1.25rem', width: '1.25rem', flexShrink: 0, color: '#3b82f6' }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                  <p style={{ fontSize: '0.875rem', fontWeight: 600, color: '#1e3a8a' }}>
                    Special Sri Lanka pricing applies.
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#1d4ed8' }}>Please pay</p>
                  <p style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1e3a8a', lineHeight: 1.2 }}>
                    LKR {displayAmount.toLocaleString("en-LK", { minimumFractionDigits: 2 })}{" "}
                    <span style={{ fontSize: '1rem', fontWeight: 600 }}>LKR</span>
                  </p>
                  <p style={{ fontSize: '0.875rem', color: '#1d4ed8' }}>using the bank details below.</p>
                </div>
              </div>
            </div>
          ) : (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Course</AlertTitle>
              <AlertDescription>
                {programmeName} —{" "}
                <span className="font-semibold">
                  £{amount.toFixed(2)} GBP
                </span>
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            <h4 className="font-medium text-foreground">
              Step 1: Bank Account Details
            </h4>
            <div
              className="grid gap-3 rounded-lg p-4 sm:grid-cols-2"
              style={showLkrPrice ? { border: '1px solid #bfdbfe', backgroundColor: '#eff6ff' } : { border: '1px solid var(--border)' }}
            >
              <div>
                <p className="text-sm text-muted-foreground">Bank Name</p>
                <p className="font-medium">{bankDetails.bankName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Account Name</p>
                <p className="font-medium">{bankDetails.accountName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Account Number</p>
                <p className="font-medium">{bankDetails.accountNumber}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  {isLK ? "Branch / Sort Code" : "Sort Code"}
                </p>
                <p className="font-medium">{bankDetails.sortCode}</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium text-foreground">
              Step 2: Amount to Pay
            </h4>
            <div
              className="rounded-lg p-4"
              style={showLkrPrice ? { border: '1px solid #bfdbfe', backgroundColor: '#eff6ff' } : { border: '1px solid var(--border)' }}
            >
              <p className="text-2xl font-bold text-foreground">
                {displaySymbol}{displayAmount.toLocaleString("en-LK", { minimumFractionDigits: 2 })}{" "}
                <span className="text-base font-normal text-muted-foreground">{displayCurrency}</span>
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium text-foreground">
              Step 3: Payment Reference
            </h4>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">
                Please use this reference when making your transfer:
              </p>
              <Badge variant="outline" className="mt-2 text-base">
                {paymentReference}
              </Badge>
            </div>
          </div>

          {bankDetails.instructions && (
            <div className="space-y-2">
              <h4 className="font-medium text-foreground">
                Additional Instructions
              </h4>
              <div className="rounded-lg border p-4">
                <p className="whitespace-pre-wrap text-muted-foreground">
                  {bankDetails.instructions}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h4 className="font-medium text-foreground">
              Step 4: Upload Your Receipt
            </h4>
            <p className="text-sm text-muted-foreground">
              Once you&apos;ve completed the bank transfer, upload a photo or
              screenshot of your receipt below to confirm your payment.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
