"use client";

import { PageHeader } from "@/components/shared/PageHeader";
import { TutorSessionsList } from "@/components/tutor/TutorSessionsList";
import { TutorSessionCalendar } from "@/components/tutor/TutorSessionCalendar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function TutorSessionsPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="My Sessions"
        description="Review and manage session requests assigned to you."
      />
      <div className="mt-8">
        <Tabs defaultValue="calendar">
          <TabsList>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="list">Session List</TabsTrigger>
          </TabsList>
          <TabsContent value="calendar" className="mt-6">
            <TutorSessionCalendar />
          </TabsContent>
          <TabsContent value="list" className="mt-6">
            <TutorSessionsList />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
