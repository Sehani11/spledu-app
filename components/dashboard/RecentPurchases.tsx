"use client";

import Link from "next/link";
import { CreditCard } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserPayments } from "@/hooks/api/use-payments";
import { getStatusLabel, getStatusColor } from "@/components/payments/payment-status-utils";
import { formatCurrency } from "@/lib/utils/currency";

function RecentPurchasesSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3].map((i) => (
        <Card key={i} className="gap-0 py-0">
          <CardContent className="flex items-center gap-4 p-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-5 w-20" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export const RecentPurchases = () => {
  const { data: paymentsData, isLoading, isError } = useUserPayments(undefined, 1, 20);
  const payments = paymentsData?.items ?? [];

  if (isLoading) {
    return <RecentPurchasesSkeleton />;
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <CreditCard className="h-8 w-8 text-muted-foreground" />
        <p className="body-text-sm text-muted-foreground">
          Unable to load payments
        </p>
      </div>
    );
  }

  if (payments.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <CreditCard className="h-8 w-8 text-muted-foreground" />
        <p className="body-text-sm text-muted-foreground">No payments yet</p>
        <Link
          href="/programmes"
          className="body-text-xs text-primary hover:underline"
        >
          Browse courses
        </Link>
      </div>
    );
  }

  const recentPayments = payments.slice(0, 5);

  return (
    <div className="flex flex-col gap-3">
      {recentPayments.map((payment) => (
        <Card key={payment.id} className="gap-0 py-0">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-100">
              <CreditCard className="h-5 w-5 text-green-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="body-text-sm font-semibold text-foreground truncate">
                {payment.programme?.title || "Course"}
              </h4>
              <p className="body-text-xs text-muted-foreground">
                {new Date(payment.createdAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="body-text-sm font-bold text-foreground">
                {formatCurrency(payment.amount, payment.currency)}
              </span>
              <Badge className={getStatusColor(payment.status)}>
                {getStatusLabel(payment.status)}
              </Badge>
            </div>
          </CardContent>
        </Card>
      ))}

      <Link
        href="/payments"
        className="body-text-xs text-center text-primary hover:underline pt-1"
      >
        View All Payments
      </Link>
    </div>
  );
};
