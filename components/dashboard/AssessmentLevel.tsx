"use client";

import Link from "next/link";
import { Award } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * Assessment Level display for learner dashboard.
 * Epic 3 (AI-Powered Assessment) is not yet implemented,
 * so this component shows a "Coming Soon" state.
 */
export function AssessmentLevel() {
  // Assessment model doesn't exist yet (Epic 3 backlog)
  // Show "Coming Soon" until assessment feature is built
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Award className="h-6 w-6 text-primary" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Assessment Level</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Coming soon — AI-powered level assessment will help you discover your CEFR/IELTS level.
          </p>
        </div>
        <Button size="sm" variant="outline" disabled>
          Coming Soon
        </Button>
      </CardContent>
    </Card>
  );
}
