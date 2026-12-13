"use client";

import { useState } from "react";
import { Eye } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAllPayments, type PaymentData } from "@/hooks/api/use-payments";
import { useDebounce } from "@/hooks/useDebounce";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSearchInput } from "@/components/shared/TableSearchInput";
import { TableRefreshButton } from "@/components/shared/TableRefreshButton";
import { SortableTableHead } from "@/components/shared/SortableTableHead";
import { TableLoadingSkeleton } from "@/components/shared/TableLoadingSkeleton";
import { PaymentReviewDialog } from "./PaymentReviewDialog";
import { getStatusColor, getPaymentSubjectLabel, getPaymentMethodLabel } from "./payment-utils";
import { PAGE_SIZE } from "@/lib/constants/pagination";
import { formatCurrency } from "@/lib/utils/currency";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "REFUNDED", label: "Refunded" },
  { value: "PENDING", label: "Pending" },
];

export function AdminPaymentsList() {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const [selectedPayment, setSelectedPayment] = useState<PaymentData | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const filters = {
    ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    sortOrder,
    search: debouncedSearch,
  };
  const { data, isLoading, isError, error, refetch, isFetching } = useAllPayments(filters, page, PAGE_SIZE);

  const payments = data?.items ?? [];
  const pagination = data?.pagination;

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  function handleReviewPayment(payment: PaymentData) {
    setSelectedPayment(payment);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-4">
      {/* Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select value={statusFilter} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <TableSearchInput
          value={search}
          onChange={(v) => { setSearch(v); setPage(1); }}
          placeholder="Search payments..."
        />

        <TableRefreshButton
          onRefetch={refetch}
          isFetching={isFetching}
          title="Reload payments"
        />
      </div>

      {/* Table */}
      {isLoading ? (
        <TableLoadingSkeleton />
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Failed to load payments
          {error instanceof Error ? `: ${error.message}` : ""}
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-lg border bg-muted/50 p-8 text-center">
          <p className="text-muted-foreground">
            {statusFilter !== "ALL"
              ? `No ${statusFilter.toLowerCase()} payments found.`
              : "No payments found."}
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
                  label="Created At"
                  sortOrder={sortOrder}
                  onToggle={() => setSortOrder((o) => o === 'desc' ? 'asc' : 'desc')}
                />
                <TableHead>Status</TableHead>
                <TableHead className="w-20">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">
                        {payment.user?.fullName || "Unknown"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {payment.user?.email}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{getPaymentSubjectLabel(payment)}</TableCell>
                  <TableCell>{formatCurrency(payment.amount, payment.currency)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {getPaymentMethodLabel(payment)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(payment.createdAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const isPartialRefund =
                        payment.status === "REFUNDED" &&
                        payment.refundedAmount != null &&
                        payment.refundedAmount < payment.amount;
                      return (
                        <div className="space-y-1">
                          <Badge className={getStatusColor(payment.status)}>
                            {isPartialRefund ? "PARTIALLY REFUNDED" : payment.status}
                          </Badge>
                          {payment.status === "REFUNDED" &&
                            payment.refundedAmount != null && (
                              <p className="text-xs text-muted-foreground">
                                {isPartialRefund
                                  ? `${formatCurrency(payment.refundedAmount, payment.currency)} of ${formatCurrency(payment.amount, payment.currency)} refunded`
                                  : `${formatCurrency(payment.refundedAmount, payment.currency)} refunded`}
                              </p>
                            )}
                          {/* Booking the learner attempted, when a gateway
                              payment never produced a session. */}
                          {payment.bookingAttempt && (
                            <p className="text-xs text-amber-700">
                              Attempted booking: {payment.bookingAttempt.label}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleReviewPayment(payment)}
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

      {/* Review Dialog */}
      <PaymentReviewDialog
        payment={selectedPayment}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </div>
  );
}
