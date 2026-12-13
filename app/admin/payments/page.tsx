"use client";

import { BankDetailsForm } from "@/components/admin/payments/BankDetailsForm";
import { AdminPaymentsList } from "@/components/admin/payments/AdminPaymentsList";
import { AdminRefundsList } from "@/components/admin/payments/AdminRefundsList";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const AdminPaymentsPage = () => {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Payment Management
        </h1>
        <p className="mt-1 text-muted-foreground">
          Review payment proofs, manage refunds, and configure bank account settings.
        </p>
      </div>

      <Tabs defaultValue="review">
        <TabsList>
          <TabsTrigger value="review">Review Payments</TabsTrigger>
          <TabsTrigger value="refunds">Refunds</TabsTrigger>
          <TabsTrigger value="settings">Bank Details</TabsTrigger>
        </TabsList>
        <TabsContent value="review" className="mt-4">
          <AdminPaymentsList />
        </TabsContent>
        <TabsContent value="refunds" className="mt-4">
          <AdminRefundsList />
        </TabsContent>
        <TabsContent value="settings" className="mt-4">
          <BankDetailsForm />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminPaymentsPage;
