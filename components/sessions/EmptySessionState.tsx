"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface EmptySessionStateProps {
  message: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export function EmptySessionState({
  message,
  ctaLabel,
  ctaHref,
}: EmptySessionStateProps) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
        <p className="text-sm text-muted-foreground">{message}</p>
        {ctaLabel && ctaHref && (
          <Button size="sm" asChild>
            <Link href={ctaHref}>{ctaLabel}</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
