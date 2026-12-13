"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminSessionsList } from "@/components/admin/sessions/AdminSessionsList";
import { AdminSlotManagement } from "@/components/admin/sessions/AdminSlotManagement";
import { AdminSessionCalendar } from "@/components/admin/sessions/AdminSessionCalendar";
import { SessionRatesSettings } from "@/components/admin/sessions/SessionRatesSettings";

const AdminSessionsPage = () => {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Session Management
        </h1>
        <p className="mt-1 text-muted-foreground">
          Review session requests from learners and manage available time slots.
        </p>
      </div>

      <Tabs defaultValue="calendar">
        <div className="overflow-x-auto">
          <TabsList className="w-max">
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="requests">Session Requests</TabsTrigger>
            <TabsTrigger value="slots">Available Slots</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="calendar" className="mt-6">
          <AdminSessionCalendar />
        </TabsContent>
        <TabsContent value="requests" className="mt-6">
          <AdminSessionsList />
        </TabsContent>
        <TabsContent value="slots" className="mt-6">
          <AdminSlotManagement />
        </TabsContent>
        <TabsContent value="settings" className="mt-6">
          <SessionRatesSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminSessionsPage;
