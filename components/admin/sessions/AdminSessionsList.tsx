"use client";

import { useState } from "react";
import { Eye, LayoutList, Layers } from "lucide-react";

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
import { useAllSessions, type SessionData } from "@/hooks/api/use-sessions";
import { useDebounce } from "@/hooks/useDebounce";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSearchInput } from "@/components/shared/TableSearchInput";
import { TableRefreshButton } from "@/components/shared/TableRefreshButton";
import { SortableTableHead } from "@/components/shared/SortableTableHead";
import { TableLoadingSkeleton } from "@/components/shared/TableLoadingSkeleton";
import { SessionReviewDialog } from "./SessionReviewDialog";
import { AdminCreateSessionDialog } from "./AdminCreateSessionDialog";
import { getSessionStatusColor, formatSessionType } from "./session-utils";
import {
  formatSessionDateShort,
  formatSessionTime,
  getSystemTimezone,
} from "@/lib/utils/tz";
import { PAGE_SIZE } from "@/lib/constants/pagination";

const systemTz = getSystemTimezone();

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "TUTOR_REVIEW", label: "Tutor Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "COMPLETED", label: "Completed" },
];

export function AdminSessionsList() {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [adminOnly, setAdminOnly] = useState(true);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const [selectedSession, setSelectedSession] = useState<SessionData | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const filters = {
    ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    adminOnly,
    sortOrder,
    search: debouncedSearch,
  };
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useAllSessions(filters, page, PAGE_SIZE);

  const sessions = data?.items ?? [];
  const pagination = data?.pagination;

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleViewToggle = () => {
    setAdminOnly((prev) => !prev);
    setPage(1);
  };

  function handleReviewSession(session: SessionData) {
    setSelectedSession(session);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-4">
      {/* Filter + Create */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={statusFilter} onValueChange={handleStatusChange}>
            <SelectTrigger className="w-44">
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

          <Button
            variant={adminOnly ? "secondary" : "outline"}
            size="sm"
            className="gap-1.5 h-10 text-xs"
            onClick={handleViewToggle}
          >
            {adminOnly ? (
              <><LayoutList className="h-3.5 w-3.5" /> Admin Slots</>
            ) : (
              <><Layers className="h-3.5 w-3.5" /> All Sessions</>
            )}
          </Button>

          <TableSearchInput
            value={search}
            onChange={(v) => { setSearch(v); setPage(1); }}
            placeholder="Search sessions..."
            className="w-full sm:w-60"
          />

          <TableRefreshButton
            onRefetch={refetch}
            isFetching={isFetching}
            title="Reload sessions"
          />
        </div>
        <AdminCreateSessionDialog />
      </div>

      {adminOnly && (
        <p className="text-xs text-muted-foreground">
          Showing consultation sessions.{" "}
          <button className="underline underline-offset-2 hover:text-foreground" onClick={handleViewToggle}>
            View all sessions
          </button>
        </p>
      )}

      {/* Table */}
      {isLoading ? (
        <TableLoadingSkeleton />
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Failed to load sessions
          {error instanceof Error ? `: ${error.message}` : ""}
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-lg border bg-muted/50 p-8 text-center">
          <p className="text-muted-foreground">
            {statusFilter !== "ALL"
              ? `No ${statusFilter.toLowerCase()} sessions found.`
              : "No session requests found."}
          </p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Learner</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <SortableTableHead
                  label="Created At"
                  sortOrder={sortOrder}
                  onToggle={() => setSortOrder((o) => o === 'desc' ? 'asc' : 'desc')}
                />
                <TableHead className="w-20">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((session) => (
                <TableRow
                  key={session.id}
                  className={
                    session.status === "PENDING"
                      ? "bg-amber-50/50"
                      : session.status === "TUTOR_REVIEW"
                      ? "bg-indigo-50/50"
                      : undefined
                  }
                >
                  <TableCell>
                    <div>
                      <p className="font-medium">
                        {session.user?.fullName || "Unknown"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {session.user?.email}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {formatSessionDateShort(session.preferredDate, systemTz)}
                  </TableCell>
                  <TableCell>{formatSessionTime(session.preferredTime, systemTz)}</TableCell>
                  <TableCell>{formatSessionType(session.sessionType)}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <Badge variant="outline" className="text-xs w-fit">
                        {session.sessionCategory === "GENERAL" ? "Consultation" : "Course"}
                      </Badge>
                      {(session.programme?.title ?? session.payment?.programme?.title) && (
                        <span className="text-xs text-muted-foreground">
                          {session.programme?.title ?? session.payment?.programme?.title}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={getSessionStatusColor(session.status)}>
                      {session.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(session.createdAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleReviewSession(session)}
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
      <SessionReviewDialog
        session={selectedSession}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </div>
  );
}
