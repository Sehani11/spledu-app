"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";

import { useSession } from "@/providers/AuthProvider";
import { Plus, List, CalendarDays } from "lucide-react";

import { useSessions, type SessionData } from "@/hooks/api/use-sessions";
import { useDebounce } from "@/hooks/useDebounce";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SessionCard } from "@/components/sessions/SessionCard";
import { EmptySessionState } from "@/components/sessions/EmptySessionState";
import { LearnerSessionCalendar } from "@/components/sessions/LearnerSessionCalendar";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSearchInput } from "@/components/shared/TableSearchInput";
import { TableRefreshButton } from "@/components/shared/TableRefreshButton";
import { Button } from "@/components/ui/button";
import { PAGE_SIZE } from "@/lib/constants/pagination";

function filterSessions(sessions: SessionData[], query: string): SessionData[] {
  if (!query) return sessions;
  const q = query.toLowerCase();
  return sessions.filter((s) => {
    const date = new Date(s.preferredDate).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).toLowerCase();
    return (
      s.programme?.title?.toLowerCase().includes(q) ||
      s.tutor?.fullName?.toLowerCase().includes(q) ||
      s.status.toLowerCase().includes(q) ||
      s.sessionType.toLowerCase().replace("_", " ").includes(q) ||
      date.includes(q)
    );
  });
}

const MySessionsPage = () => {
  const { session, status: authStatus } = useSession();
  const router = useRouter();
  const [view, setView] = useState<"list" | "calendar">("list");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 350);
  const [upcomingPage, setUpcomingPage] = useState(1);
  const [pastPage, setPastPage] = useState(1);

  const {
    data: upcomingData,
    isLoading: upcomingLoading,
    refetch: refetchUpcoming,
    isFetching: upcomingFetching,
  } = useSessions({ tab: "upcoming", sortOrder }, upcomingPage, PAGE_SIZE);

  const {
    data: pastData,
    isLoading: pastLoading,
    refetch: refetchPast,
    isFetching: pastFetching,
  } = useSessions({ tab: "past", sortOrder }, pastPage, PAGE_SIZE);

  // For calendar view: fetch a larger batch of all sessions
  const { data: allData } = useSessions(undefined, 1, 200);

  const upcomingPagination = upcomingData?.pagination;
  const pastPagination = pastData?.pagination;
  const allSessions = allData?.sessions ?? [];

  // Client-side search filtering applied on top of paginated data
  const upcomingSessions = useMemo(
    () => filterSessions(upcomingData?.sessions ?? [], debouncedSearch),
    [upcomingData, debouncedSearch]
  );
  const pastSessions = useMemo(
    () => filterSessions(pastData?.sessions ?? [], debouncedSearch),
    [pastData, debouncedSearch]
  );

  const isFetching = upcomingFetching || pastFetching;

  function handleRefetch() {
    refetchUpcoming();
    refetchPast();
  }

  function handleSortToggle() {
    setSortOrder((o) => (o === "desc" ? "asc" : "desc"));
    setUpcomingPage(1);
    setPastPage(1);
  }

  function handleSearchChange(val: string) {
    setSearch(val);
    setUpcomingPage(1);
    setPastPage(1);
  }

  useEffect(() => {
    if (authStatus === "unauthenticated") router.replace("/login");
  }, [authStatus, router]);

  if (authStatus === "loading" || !session) return <LoadingSpinner />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="My Sessions"
        description="View your upcoming and past tutorial sessions."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "My Sessions" },
        ]}
      />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center rounded-lg border p-1 gap-1">
          <Button
            variant={view === "list" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-3 text-xs"
            onClick={() => setView("list")}
          >
            <List className="mr-1.5 h-3.5 w-3.5" />
            List
          </Button>
          <Button
            variant={view === "calendar" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-3 text-xs"
            onClick={() => setView("calendar")}
          >
            <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
            Calendar
          </Button>
        </div>

        <Button asChild>
          <Link href="/sessions/request">
            <Plus className="mr-2 h-4 w-4" />
            Request a Session
          </Link>
        </Button>
      </div>

      {view === "list" && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <TableSearchInput
            value={search}
            onChange={handleSearchChange}
            placeholder="Search sessions..."
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleSortToggle}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted transition-colors whitespace-nowrap"
              title={`Sort by created at: ${sortOrder === "desc" ? "Created Last" : "Created First"}`}
            >
              {sortOrder === "desc" ? "↓ Created Last" : "↑ Created First"}
            </button>
            <TableRefreshButton
              onRefetch={handleRefetch}
              isFetching={isFetching}
              title="Reload sessions"
            />
          </div>
        </div>
      )}

      {view === "calendar" && (
        <div className="mt-8">
          <LearnerSessionCalendar sessions={allSessions} />
        </div>
      )}

      {view === "list" && (
        <>
          {/* Upcoming Sessions */}
          <div className="mt-8">
            <h2 className="text-lg font-semibold text-foreground">
              Upcoming Sessions
              {upcomingPagination && upcomingPagination.total > 0 && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({upcomingPagination.total})
                </span>
              )}
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              {upcomingLoading ? (
                <LoadingSpinner />
              ) : upcomingSessions.length === 0 ? (
                <EmptySessionState
                  message={
                    debouncedSearch
                      ? `No upcoming sessions match "${debouncedSearch}".`
                      : "No upcoming sessions — Request one!"
                  }
                  ctaLabel={debouncedSearch ? undefined : "Request a Session"}
                  ctaHref={debouncedSearch ? undefined : "/sessions/request"}
                />
              ) : (
                upcomingSessions.map((s: SessionData) => (
                  <SessionCard key={s.id} session={s} />
                ))
              )}
            </div>
            {!debouncedSearch && (
              <div className="mt-4">
                <TablePagination
                  page={upcomingPagination?.page ?? 1}
                  pageCount={upcomingPagination?.pageCount ?? 1}
                  from={upcomingPagination ? (upcomingPagination.page - 1) * upcomingPagination.pageSize + 1 : 0}
                  to={upcomingPagination ? Math.min(upcomingPagination.page * upcomingPagination.pageSize, upcomingPagination.total) : 0}
                  total={upcomingPagination?.total ?? 0}
                  onPageChange={setUpcomingPage}
                />
              </div>
            )}
          </div>

          {/* Session History */}
          <div className="mt-10">
            <h2 className="text-lg font-semibold text-foreground">
              Session History
              {pastPagination && pastPagination.total > 0 && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({pastPagination.total})
                </span>
              )}
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              {pastLoading ? (
                <LoadingSpinner />
              ) : pastSessions.length === 0 ? (
                <EmptySessionState
                  message={
                    debouncedSearch
                      ? `No past sessions match "${debouncedSearch}".`
                      : "No past sessions yet."
                  }
                />
              ) : (
                pastSessions.map((s: SessionData) => (
                  <SessionCard key={s.id} session={s} isPast />
                ))
              )}
            </div>
            {!debouncedSearch && (
              <div className="mt-4">
                <TablePagination
                  page={pastPagination?.page ?? 1}
                  pageCount={pastPagination?.pageCount ?? 1}
                  from={pastPagination ? (pastPagination.page - 1) * pastPagination.pageSize + 1 : 0}
                  to={pastPagination ? Math.min(pastPagination.page * pastPagination.pageSize, pastPagination.total) : 0}
                  total={pastPagination?.total ?? 0}
                  onPageChange={setPastPage}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default MySessionsPage;
