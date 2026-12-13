"use client";

import { PageHeader } from "@/components/shared/PageHeader";
import { TutorAvailabilityManager } from "@/components/tutor/TutorAvailabilityManager";

export default function TutorAvailabilityPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="My Availability"
        description="Manage your weekly availability for learners to book sessions."
      />
      <div className="mt-8">
        <TutorAvailabilityManager />
      </div>
    </div>
  );
}
