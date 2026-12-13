"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SessionRates {
  gbpRate: number | null;
  lkrRate: number | null;
  groupGbpRate: number | null;
  groupLkrRate: number | null;
  generalGroupMaxParticipants: number | null;
}

async function fetchRates(): Promise<SessionRates> {
  const res = await fetch("/api/v1/admin/session-rates");
  if (!res.ok) throw new Error("Failed to fetch session rates");
  return (await res.json()).data;
}

async function saveRates(rates: SessionRates): Promise<SessionRates> {
  const res = await fetch("/api/v1/admin/session-rates", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rates),
  });
  if (!res.ok) throw new Error("Failed to save session rates");
  return (await res.json()).data;
}

function toStr(v: number | null) { return v != null ? String(v) : "0"; }
function toNum(s: string) { const n = parseFloat(s); return isNaN(n) ? 0 : n; }
function fmt(v: number | null, symbol: string) { return v != null ? `${symbol}${v}` : "—"; }

interface RateErrors {
  gbpRate?: string;
  lkrRate?: string;
  groupGbpRate?: string;
  groupLkrRate?: string;
  generalGroupMaxParticipants?: string;
}

function validateRates(
  gbpRate: string,
  lkrRate: string,
  groupGbpRate: string,
  groupLkrRate: string,
  generalGroupMaxParticipants: string,
): RateErrors {
  const errors: RateErrors = {};
  const checkRate = (val: string, key: keyof RateErrors, label: string) => {
    const n = parseFloat(val);
    if (val.trim() === "" || isNaN(n)) errors[key] = `${label} is required`;
    else if (n < 0) errors[key] = `${label} cannot be negative`;
  };
  checkRate(gbpRate, "gbpRate", "GBP hourly rate");
  checkRate(lkrRate, "lkrRate", "LKR hourly rate");
  checkRate(groupGbpRate, "groupGbpRate", "Group GBP hourly rate");
  checkRate(groupLkrRate, "groupLkrRate", "Group LKR hourly rate");
  const mp = parseFloat(generalGroupMaxParticipants);
  if (generalGroupMaxParticipants.trim() === "" || isNaN(mp)) errors.generalGroupMaxParticipants = "Max participants is required";
  else if (!Number.isInteger(mp) || mp < 1) errors.generalGroupMaxParticipants = "Max participants must be a whole number of at least 1";
  return errors;
}

function RateRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

export function SessionRatesSettings() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["session-rates"], queryFn: fetchRates });
  const { mutate: save, isPending } = useMutation({
    mutationFn: saveRates,
    onSuccess: (updated) => {
      queryClient.setQueryData(["session-rates"], updated);
      queryClient.invalidateQueries({ queryKey: ["session-config"] });
      setEditing(false);
      toast.success("Session rates saved");
    },
    onError: () => toast.error("Failed to save rates"),
  });

  const [editing, setEditing] = useState(false);
  const [gbpRate, setGbpRate] = useState("0");
  const [lkrRate, setLkrRate] = useState("0");
  const [groupGbpRate, setGroupGbpRate] = useState("0");
  const [groupLkrRate, setGroupLkrRate] = useState("0");
  const [generalGroupMaxParticipants, setGeneralGroupMaxParticipants] = useState("0");
  const [errors, setErrors] = useState<RateErrors>({});

  useEffect(() => {
    if (data) {
      setGbpRate(toStr(data.gbpRate));
      setLkrRate(toStr(data.lkrRate));
      setGroupGbpRate(toStr(data.groupGbpRate));
      setGroupLkrRate(toStr(data.groupLkrRate));
      setGeneralGroupMaxParticipants(toStr(data.generalGroupMaxParticipants));
    }
  }, [data]);

  function handleCancel() {
    if (data) {
      setGbpRate(toStr(data.gbpRate));
      setLkrRate(toStr(data.lkrRate));
      setGroupGbpRate(toStr(data.groupGbpRate));
      setGroupLkrRate(toStr(data.groupLkrRate));
      setGeneralGroupMaxParticipants(toStr(data.generalGroupMaxParticipants));
    }
    setErrors({});
    setEditing(false);
  }

  function handleSave() {
    const errs = validateRates(gbpRate, lkrRate, groupGbpRate, groupLkrRate, generalGroupMaxParticipants);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    save({
      gbpRate: toNum(gbpRate),
      lkrRate: toNum(lkrRate),
      groupGbpRate: toNum(groupGbpRate),
      groupLkrRate: toNum(groupLkrRate),
      generalGroupMaxParticipants: toNum(generalGroupMaxParticipants),
    });
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Session Rates</h2>
        {!editing ? (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
          </Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={handleCancel}>
            <X className="mr-1.5 h-3.5 w-3.5" /> Cancel
          </Button>
        )}
      </div>

      {/* ── View mode ── */}
      {!editing && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Consultation Session (1-on-1)</CardTitle>
              <CardDescription className="text-xs">Rates for non-course 1-on-1 sessions.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              <RateRow label="Hourly Rate (GBP)" value={fmt(data?.gbpRate ?? null, "£")} />
              <RateRow label="Hourly Rate (LKR)" value={fmt(data?.lkrRate ?? null, "LKR ")} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Consultation (Group Session)</CardTitle>
              <CardDescription className="text-xs">Rates and limits for non-programme group sessions.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              <RateRow label="Hourly Rate (GBP)" value={fmt(data?.groupGbpRate ?? null, "£")} />
              <RateRow label="Hourly Rate (LKR)" value={fmt(data?.groupLkrRate ?? null, "LKR ")} />
              <RateRow
                label="Max Participants"
                value={data?.generalGroupMaxParticipants != null ? String(data.generalGroupMaxParticipants) : "—"}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Edit mode ── */}
      {editing && (
        <>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Consultation Session (1-on-1)</CardTitle>
              <CardDescription className="text-xs">Rates for non-course 1-on-1 sessions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="gbpRate">Hourly Rate (GBP)</Label>
                <Input id="gbpRate" type="number" min="0" step="0.01" placeholder="e.g. 10.00" value={gbpRate} onChange={(e) => { setGbpRate(e.target.value); setErrors((p) => ({ ...p, gbpRate: undefined })); }} className={errors.gbpRate ? "border-red-500" : ""} />
                {errors.gbpRate && <p className="text-xs text-red-600">{errors.gbpRate}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lkrRate">Hourly Rate (LKR)</Label>
                <Input id="lkrRate" type="number" min="0" step="1" placeholder="e.g. 1500" value={lkrRate} onChange={(e) => { setLkrRate(e.target.value); setErrors((p) => ({ ...p, lkrRate: undefined })); }} className={errors.lkrRate ? "border-red-500" : ""} />
                {errors.lkrRate && <p className="text-xs text-red-600">{errors.lkrRate}</p>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Consultation (Group Session)</CardTitle>
              <CardDescription className="text-xs">Rates and limits for non-programme group sessions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="groupGbpRate">Hourly Rate (GBP)</Label>
                <Input id="groupGbpRate" type="number" min="0" step="0.01" placeholder="e.g. 8.00" value={groupGbpRate} onChange={(e) => { setGroupGbpRate(e.target.value); setErrors((p) => ({ ...p, groupGbpRate: undefined })); }} className={errors.groupGbpRate ? "border-red-500" : ""} />
                {errors.groupGbpRate && <p className="text-xs text-red-600">{errors.groupGbpRate}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="groupLkrRate">Hourly Rate (LKR)</Label>
                <Input id="groupLkrRate" type="number" min="0" step="1" placeholder="e.g. 1200" value={groupLkrRate} onChange={(e) => { setGroupLkrRate(e.target.value); setErrors((p) => ({ ...p, groupLkrRate: undefined })); }} className={errors.groupLkrRate ? "border-red-500" : ""} />
                {errors.groupLkrRate && <p className="text-xs text-red-600">{errors.groupLkrRate}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="generalGroupMaxParticipants">Max Participants</Label>
                <Input id="generalGroupMaxParticipants" type="number" min="1" step="1" placeholder="e.g. 10" value={generalGroupMaxParticipants} onChange={(e) => { setGeneralGroupMaxParticipants(e.target.value); setErrors((p) => ({ ...p, generalGroupMaxParticipants: undefined })); }} className={errors.generalGroupMaxParticipants ? "border-red-500" : ""} />
                {errors.generalGroupMaxParticipants && <p className="text-xs text-red-600">{errors.generalGroupMaxParticipants}</p>}
              </div>
            </CardContent>
          </Card>

        </div>
        <Button onClick={handleSave} disabled={isPending} className="w-fit">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Changes
        </Button>
        </>
      )}
    </div>
  );
}
