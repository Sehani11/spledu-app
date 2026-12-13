"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Pencil, Plus, Save, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useBankDetails, useUpsertBankDetails } from "@/hooks/api/use-payments";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  bankDetailsSchema,
  type BankDetailsFormData,
} from "@/lib/validations/payment";

const COUNTRY_TABS = [
  { label: "Default (UK)", country: null },
  { label: "🇱🇰 Sri Lanka", country: "LK" },
] as const;

// ── Read-only view ──────────────────────────────────────────────────────────

function BankDetailsView({
  country,
  onEdit,
}: {
  country: string | null;
  onEdit: () => void;
}) {
  const { data: bankDetails, isLoading } = useBankDetails(country);

  if (isLoading) return <LoadingSpinner />;

  if (!bankDetails) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-10 text-center">
        <p className="text-sm text-muted-foreground">
          No bank details configured{country === "LK" ? " for Sri Lanka" : ""} yet.
        </p>
        <Button size="sm" onClick={onEdit}>
          <Plus className="mr-2 h-4 w-4" />
          Add Bank Details
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {country === "LK" && (
        <Alert>
          <AlertDescription className="text-sm">
            Shown to Sri Lankan learners eligible for special LKR pricing.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">Bank Name</p>
          <p className="font-medium">{bankDetails.bankName}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Account Name</p>
          <p className="font-medium">{bankDetails.accountName}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Account Number</p>
          <p className="font-medium">{bankDetails.accountNumber}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">
            {country === "LK" ? "Branch / Sort Code" : "Sort Code"}
          </p>
          <p className="font-medium">{bankDetails.sortCode}</p>
        </div>
        {bankDetails.instructions && (
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground">Additional Instructions</p>
            <p className="whitespace-pre-wrap text-sm">{bankDetails.instructions}</p>
          </div>
        )}
      </div>

      <Button size="sm" variant="outline" onClick={onEdit}>
        <Pencil className="mr-2 h-4 w-4" />
        Edit
      </Button>
    </div>
  );
}

// ── Edit form ───────────────────────────────────────────────────────────────

function BankDetailsEditForm({
  country,
  onCancel,
}: {
  country: string | null;
  onCancel: () => void;
}) {
  const { data: bankDetails, isLoading, isError, error } = useBankDetails(country);
  const upsertMutation = useUpsertBankDetails();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BankDetailsFormData>({
    resolver: zodResolver(bankDetailsSchema),
    defaultValues: {
      bankName: "",
      accountName: "",
      accountNumber: "",
      sortCode: "",
      instructions: "",
      country,
    },
  });

  useEffect(() => {
    if (bankDetails) {
      reset({
        bankName: bankDetails.bankName,
        accountName: bankDetails.accountName,
        accountNumber: bankDetails.accountNumber,
        sortCode: bankDetails.sortCode,
        instructions: bankDetails.instructions ?? "",
        country,
      });
    } else if (!isLoading) {
      reset({ bankName: "", accountName: "", accountNumber: "", sortCode: "", instructions: "", country });
    }
  }, [bankDetails, isLoading, reset, country]);

  async function onSubmit(data: BankDetailsFormData) {
    try {
      await upsertMutation.mutateAsync({ ...data, instructions: data.instructions || null, country });
      toast.success("Bank details saved successfully");
      onCancel(); // return to view
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save bank details");
    }
  }

  if (isLoading) return <LoadingSpinner />;

  return (
    <>
      {isError && (
        <Alert variant="destructive" className="mb-5">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load existing bank details
            {error instanceof Error ? `: ${error.message}` : ""}.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`bankName-${country}`}>Bank Name</Label>
            <Input
              id={`bankName-${country}`}
              placeholder={country === "LK" ? "e.g. Bank of Ceylon" : "e.g. Barclays"}
              aria-invalid={!!errors.bankName}
              {...register("bankName")}
            />
            {errors.bankName && <p className="text-destructive body-text-sm">{errors.bankName.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`accountName-${country}`}>Account Name</Label>
            <Input
              id={`accountName-${country}`}
              placeholder="e.g. Education Platform Ltd"
              aria-invalid={!!errors.accountName}
              {...register("accountName")}
            />
            {errors.accountName && <p className="text-destructive body-text-sm">{errors.accountName.message}</p>}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`accountNumber-${country}`}>Account Number</Label>
            <Input
              id={`accountNumber-${country}`}
              placeholder="e.g. 12345678"
              aria-invalid={!!errors.accountNumber}
              {...register("accountNumber")}
            />
            {errors.accountNumber && <p className="text-destructive body-text-sm">{errors.accountNumber.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`sortCode-${country}`}>
              {country === "LK" ? "Branch / Sort Code" : "Sort Code"}
            </Label>
            <Input
              id={`sortCode-${country}`}
              placeholder={country === "LK" ? "e.g. 01-02-03" : "e.g. 12-34-56"}
              aria-invalid={!!errors.sortCode}
              {...register("sortCode")}
            />
            {errors.sortCode && <p className="text-destructive body-text-sm">{errors.sortCode.message}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`instructions-${country}`}>Additional Instructions</Label>
          <Textarea
            id={`instructions-${country}`}
            placeholder="Any additional payment instructions for learners..."
            rows={4}
            aria-invalid={!!errors.instructions}
            {...register("instructions")}
          />
          {errors.instructions && <p className="text-destructive body-text-sm">{errors.instructions.message}</p>}
        </div>

        <div className="flex gap-2">
          <Button type="submit" disabled={upsertMutation.isPending}>
            {upsertMutation.isPending ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
            ) : (
              <><Save className="mr-2 h-4 w-4" />Save Bank Details</>
            )}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            <X className="mr-2 h-4 w-4" />
            Cancel
          </Button>
        </div>
      </form>
    </>
  );
}

// ── Tab panel — switches between view and edit ──────────────────────────────

function BankDetailsTabPanel({ country }: { country: string | null }) {
  const [editing, setEditing] = useState(false);

  return editing ? (
    <BankDetailsEditForm country={country} onCancel={() => setEditing(false)} />
  ) : (
    <BankDetailsView country={country} onEdit={() => setEditing(true)} />
  );
}

// ── Public export ───────────────────────────────────────────────────────────

export function BankDetailsForm() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bank Details Settings</CardTitle>
        <CardDescription>
          Configure bank account details for each country. Learners will see
          the appropriate account based on their location.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="default">
          <TabsList className="mb-6">
            {COUNTRY_TABS.map((tab) => (
              <TabsTrigger key={tab.label} value={tab.country ?? "default"}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {COUNTRY_TABS.map((tab) => (
            <TabsContent key={tab.label} value={tab.country ?? "default"}>
              <BankDetailsTabPanel country={tab.country} />
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
