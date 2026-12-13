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
import { useTutorSessions } from "@/hooks/api/use-tutor-sessions";
import type { SessionData } from "@/hooks/api/use-sessions";
import { TutorSessionReviewDialog } from "./TutorSessionReviewDialog";
import { getSessionStatusColor, formatSessionType, getPendingStatusLabel } from "@/components/admin/sessions/session-utils";
import {
  formatSessionDateShort,
  formatSessionTime,
  getSystemTimezone,
} from "@/lib/utils/tz";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSearchInput } from "@/components/shared/TableSearchInput";
import { TableRefreshButton } from "@/components/shared/TableRefreshButton";
import { SortableTableHead } from "@/components/shared/SortableTableHead";
import { TableLoadingSkeleton } from "@/components/shared/TableLoadingSkeleton";
import { useDebounce } from "@/hooks/useDebounce";
import { PAGE_SIZE } from "@/lib/constants/pagination";

const systemTz = getSystemTimezone();

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Sessions" },
  { value: "PENDING", label: "Pending" },
  { value: "TUTOR_REVIEW", label: "Needs Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "COMPLETED", label: "Completed" },
];

export function TutorSessionsList() {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 350);
  const [selectedSession, setSelectedSession] = useState<SessionData | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const filters = {
    ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    sortOrder,
    search: debouncedSearch,
  };

  const { data, isLoading, isError, error, refetch, isFetching } = useTutorSessions(filters, page, PAGE_SIZE);

  const sessions = data?.items ?? [];
  const pagination = data?.pagination;

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleSortToggle = () => {
    setSortOrder((o) => o === 'desc' ? 'asc' : 'desc');
    setPage(1);
  };

  function handleReview(session: SessionData) {
    setSelectedSession(session);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-4">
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
          onChange={handleSearchChange}
          placeholder="Search sessions..."
        />

        <TableRefreshButton
          onRefetch={refetch}
          isFetching={isFetching}
          title="Reload sessions"
        />
      </div>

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
              ? `No ${statusFilter === "TUTOR_REVIEW" ? "needs review" : statusFilter === "PENDING" ? "pending" : statusFilter.toLowerCase()} sessions found.`
              : "No sessions assigned to you yet."}
          </p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Learner</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <SortableTableHead
                  label="Created At"
                  sortOrder={sortOrder}
                  onToggle={handleSortToggle}
                />
                <TableHead className="w-20">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((session) => (
                <TableRow
                  key={session.id}
                  className={
                    session.status === "TUTOR_REVIEW"
                      ? "bg-indigo-50/50"
                      : session.status === "PENDING"
                      ? "bg-amber-50/50"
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
                    <span className="text-sm">
                      {session.programme?.title ?? session.payment?.programme?.title ?? (
                        <span className="text-muted-foreground">Consultation</span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    {formatSessionDateShort(session.preferredDate, systemTz)}
                  </TableCell>
                  <TableCell>
                    {formatSessionTime(session.preferredTime, systemTz)}
                  </TableCell>
                  <TableCell>{formatSessionType(session.sessionType)}</TableCell>
                  <TableCell>
                    <Badge className={getSessionStatusColor(session.status)}>
                      {session.status === "TUTOR_REVIEW"
                        ? "Needs Review"
                        : session.status === "PENDING"
                        ? getPendingStatusLabel(session.sessionCategory, session.payment)
                        : session.status}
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
                      onClick={() => handleReview(session)}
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

      <TutorSessionReviewDialog
        session={selectedSession}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </div>
  );
}
