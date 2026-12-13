"use client";

import Link from "next/link";
import { Clock } from "lucide-react";

import { useSession } from "@/providers/AuthProvider";
import { PageHeader } from "@/components/shared/PageHeader";
import { TutorSessionsDashboard } from "@/components/dashboard/TutorSessionsDashboard";
import { Button } from "@/components/ui/button";

export default function TutorDashboardPage() {
  const { session } = useSession();
  const userName = session?.user.name ?? "";

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title={`Welcome back, ${userName}`}
        description="View your assigned sessions and learner details."
      />

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Your Upcoming Sessions</h2>
      </div>
      <div className="mt-4">
        <TutorSessionsDashboard />
      </div>
    </div>
  );
}
