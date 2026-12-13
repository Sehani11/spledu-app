"use client";

import { useState } from "react";
import { Loader2, XCircle, Eye } from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAllRefunds, useCancelRefundSessions, useRefundProofUrl, type RefundData } from "@/hooks/api/use-refunds";
import { useDebounce } from "@/hooks/useDebounce";
import { usePaymentProofUrl } from "@/hooks/api/use-payments";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSearchInput } from "@/components/shared/TableSearchInput";
import { TableRefreshButton } from "@/components/shared/TableRefreshButton";
import { SortableTableHead } from "@/components/shared/SortableTableHead";
import { TableLoadingSkeleton } from "@/components/shared/TableLoadingSkeleton";
import { getRefundStatusColor } from "./payment-utils";
import { PAGE_SIZE } from "@/lib/constants/pagination";
import { formatCurrency } from "@/lib/utils/currency";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "COMPLETED", label: "Completed" },
  { value: "FAILED", label: "Failed" },
];

function ProofPreview({ paymentId, hasProof }: { paymentId: string; hasProof: boolean }) {
  const { data: signedUrl, isLoading } = useRefundProofUrl(paymentId, hasProof);

  if (!hasProof) return <span className="text-xs text-muted-foreground">No proof</span>;
  if (isLoading) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  if (!signedUrl) return <span className="text-xs text-muted-foreground">Failed to load</span>;

  return (
    <a
      href={signedUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="text-xs text-blue-600 underline hover:text-blue-800"
    >
      View proof
    </a>
  );
}

function PaymentProofPreview({ paymentId, hasProof }: { paymentId: string; hasProof: boolean }) {
  const { data: signedUrl, isLoading } = usePaymentProofUrl(paymentId, hasProof);

  if (!hasProof) return <span className="text-xs text-muted-foreground">No proof</span>;
  if (isLoading) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  if (!signedUrl) return <span className="text-xs text-muted-foreground">Failed to load</span>;

  return (
    <a
      href={signedUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="text-xs text-blue-600 underline hover:text-blue-800"
    >
      View proof
    </a>
  );
}

export function AdminRefundsList() {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const [selectedRefund, setSelectedRefund] = useState<RefundData | null>(null);
  const cancelSessions = useCancelRefundSessions();

  async function handleCancelSessions(refundId: string) {
    try {
      const result = await cancelSessions.mutateAsync(refundId);
      setSelectedRefund(result.refund);
      toast.success("Sessions cancelled successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel sessions");
    }
  }

  const filters = {
    ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    sortOrder,
    search: debouncedSearch,
  };
  const { data, isLoading, isError, error, refetch, isFetching } = useAllRefunds(filters, page, PAGE_SIZE);

  const refunds = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <TableSearchInput
          value={search}
          onChange={(v) => { setSearch(v); setPage(1); }}
          placeholder="Search refunds..."
        />

        <TableRefreshButton
          onRefetch={refetch}
          isFetching={isFetching}
          title="Reload refunds"
        />
      </div>

      {isLoading ? (
        <TableLoadingSkeleton />
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Failed to load refunds{error instanceof Error ? `: ${error.message}` : ""}
        </div>
      ) : refunds.length === 0 ? (
        <div className="rounded-lg border bg-muted/50 p-8 text-center">
          <p className="text-muted-foreground">
            {statusFilter !== "ALL"
              ? `No ${statusFilter.toLowerCase()} refunds found.`
              : "No refunds found."}
          </p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Learner</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <SortableTableHead
                  label="Date"
                  sortOrder={sortOrder}
                  onToggle={() => setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
                />
                <TableHead>Status</TableHead>
                <TableHead>Proof</TableHead>
                <TableHead className="w-20">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {refunds.map((refund) => (
                <TableRow
                  key={refund.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedRefund(refund)}
                >
                  <TableCell>
                    <div>
                      <p className="font-medium">
                        {refund.payment?.user?.fullName || "Unknown"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {refund.payment?.user?.email}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{refund.payment?.programme?.title || "—"}</TableCell>
                  <TableCell>
                    {formatCurrency(refund.amount, refund.currency)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {refund.method === "PAYMENT_GATEWAY" ? "Gateway" : "Manual"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(refund.createdAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell>
                    <Badge className={getRefundStatusColor(refund.status)}>
                      {refund.status}
                    </Badge>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <ProofPreview
                      paymentId={refund.paymentId}
                      hasProof={!!refund.proofUrl}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); setSelectedRefund(refund); }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <TablePagination
        page={pagination?.page ?? 1}
        pageCount={pagination?.pageCount ?? 1}
        from={pagination ? (pagination.page - 1) * pagination.pageSize + 1 : 0}
        to={pagination ? Math.min(pagination.page * pagination.pageSize, pagination.total) : 0}
        total={pagination?.total ?? 0}
        onPageChange={setPage}
      />

      {/* Detail dialog */}
      {selectedRefund && (
        <Dialog open={!!selectedRefund} onOpenChange={() => setSelectedRefund(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Refund Details</DialogTitle>
            </DialogHeader>

            <div className="grid gap-6 py-4">
              {/* Learner & Programme Info */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Learner Details</h4>
                <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-medium">Name</p>
                    <p className="text-sm text-muted-foreground">{selectedRefund.payment?.user?.fullName}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Email</p>
                    <p className="text-sm text-muted-foreground">{selectedRefund.payment?.user?.email}</p>
                  </div>
                  {selectedRefund.payment?.user?.phone && (
                    <div>
                      <p className="text-sm font-medium">Phone</p>
                      <p className="text-sm text-muted-foreground">{selectedRefund.payment?.user?.phone}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium">Programme</p>
                    <p className="text-sm text-muted-foreground">{selectedRefund.payment?.programme?.title || "—"}</p>
                  </div>
                </div>
              </div>

              {/* Original Payment Info */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Original Payment</h4>
                <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-medium">Payment ID</p>
                    <p className="font-mono text-xs text-muted-foreground">{selectedRefund.payment?.id}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Amount</p>
                    <p className="text-sm text-muted-foreground">
                      {formatCurrency(selectedRefund.payment?.amount ?? 0, selectedRefund.payment?.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Method</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedRefund.payment?.method === "PAYMENT_GATEWAY" ? "Payment Gateway" : "Bank Transfer"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Date</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedRefund.payment?.createdAt ? new Date(selectedRefund.payment.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }) : "—"}
                    </p>
                  </div>
                  {selectedRefund.payment?.gatewayTransactionId && (
                    <div className="col-span-2">
                      <p className="text-sm font-medium">Gateway Transaction ID</p>
                      <p className="font-mono text-xs text-muted-foreground">{selectedRefund.payment.gatewayTransactionId}</p>
                    </div>
                  )}
                  {selectedRefund.payment?.proofUrl && (
                    <div className="col-span-2">
                      <p className="text-sm font-medium">Payment Proof</p>
                      <PaymentProofPreview paymentId={selectedRefund.paymentId} hasProof={true} />
                    </div>
                  )}
                </div>
              </div>

              {/* Refund Info */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Refund Information</h4>
                <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-medium">Refund Amount</p>
                    <p className="text-lg font-semibold">
                      {formatCurrency(selectedRefund.amount, selectedRefund.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Status</p>
                    <Badge className={getRefundStatusColor(selectedRefund.status)}>
                      {selectedRefund.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Method</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedRefund.method === "PAYMENT_GATEWAY" ? "Payment Gateway" : "Manual"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Sessions Cancelled</p>
                    {selectedRefund.sessionsCancelled ? (
                      <p className="text-sm text-muted-foreground">Yes</p>
                    ) : (
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-amber-600">No</p>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={cancelSessions.isPending}
                          onClick={() => handleCancelSessions(selectedRefund.id)}
                          className="h-6 border-red-200 px-2 text-xs text-red-700 hover:bg-red-50 hover:text-red-800"
                        >
                          {cancelSessions.isPending ? (
                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          ) : (
                            <XCircle className="mr-1 h-3 w-3" />
                          )}
                          Cancel Sessions
                        </Button>
                      </div>
                    )}
                  </div>
                  {selectedRefund.gatewayRefundId && (
                    <div className="col-span-2">
                      <p className="text-sm font-medium">Gateway Refund ID</p>
                      <p className="font-mono text-xs text-muted-foreground">{selectedRefund.gatewayRefundId}</p>
                    </div>
                  )}
                  <div className="col-span-2">
                    <p className="text-sm font-medium">Reason</p>
                    <p className="text-sm text-muted-foreground">{selectedRefund.reason}</p>
                  </div>
                  {selectedRefund.processedAt && (
                    <div>
                      <p className="text-sm font-medium">Processed At</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(selectedRefund.processedAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  )}
                  {selectedRefund.proofUrl && (
                    <div className="col-span-2">
                      <p className="text-sm font-medium">Refund Proof</p>
                      <ProofPreview paymentId={selectedRefund.paymentId} hasProof={true} />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <Button variant="outline" onClick={() => setSelectedRefund(null)}>
              Close
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
