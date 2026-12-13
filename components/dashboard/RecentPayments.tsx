"use client";

import { CreditCard } from "lucide-react";

import { useUserPayments } from "@/hooks/api/use-payments";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getStatusColor, getStatusLabel } from "@/components/payments/payment-status-utils";
import { formatCurrency } from "@/lib/utils/currency";

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function RecentPayments() {
  const { data: paymentsData, isLoading } = useUserPayments(undefined, 1, 20);
  const payments = paymentsData?.items ?? [];

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="gap-0 py-0">
            <CardContent className="flex items-center gap-4 p-3">
              <div className="h-8 w-8 animate-pulse rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded bg-muted" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const recentPayments = payments.slice(0, 3);

  if (recentPayments.length === 0) {
    return (
      <Card className="gap-0 py-0">
        <CardContent className="p-6 text-center">
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {recentPayments.map((payment) => (
        <Card key={payment.id} className="gap-0 py-0">
          <CardContent className="flex items-center justify-between p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <CreditCard className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-xs font-medium text-foreground">
                  {payment.programme?.title ?? "Payment"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatDate(payment.createdAt)}
                  {payment.amount > 0 && ` \u00B7 ${formatCurrency(payment.amount, payment.currency)}`}
                </p>
              </div>
            </div>
            <Badge className={`${getStatusColor(payment.status)} border`} variant="outline">
              {getStatusLabel(payment.status)}
            </Badge>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
