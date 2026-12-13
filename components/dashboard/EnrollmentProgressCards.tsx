"use client";

import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Loader2, User } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

import {
  useMyEnrollments,
  type EnrollmentData,
} from "@/hooks/api/use-enrollments";

const PAGE_SIZE = 4;

function EnrollmentCard({ enrollment }: { enrollment: EnrollmentData }) {
  const progressPercent =
    enrollment.totalHours > 0
      ? Math.round((enrollment.hoursBooked / enrollment.totalHours) * 100)
      : 0;

  const isComplete = enrollment.hoursRemaining <= 0;

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="font-medium text-foreground">
              {enrollment.programme.title}
            </h3>
            <div className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {enrollment.hoursBooked} / {enrollment.totalHours}h
              </span>
              {enrollment.bookedTutor && (
                <span className="flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  {enrollment.bookedTutor.fullName}
                </span>
              )}
            </div>

            <div className="mt-3">
              <Progress value={progressPercent} className="h-2" />
              <p className="mt-1 text-xs text-muted-foreground">
                {progressPercent}% complete
                {enrollment.hoursRemaining > 0 &&
                  ` — ${enrollment.hoursRemaining}h remaining`}
              </p>
            </div>
          </div>

          <div className="ml-4 flex flex-col items-end gap-1.5">
            <Badge variant="outline" className="text-xs">
              {enrollment.sessionType === "GROUP" ? "Group" : "1-on-1"}
            </Badge>
            {isComplete ? (
              <Badge variant="default">Scheduling Complete</Badge>
            ) : (
              <Badge variant="secondary">Scheduling In Progress</Badge>
            )}
          </div>
        </div>

        {!isComplete && (
          <div className="mt-4">
            <Button asChild size="sm">
              <Link href={`/sessions/request?programmeId=${enrollment.programmeId}`}>
                <CalendarDays className="mr-2 h-4 w-4" />
                {enrollment.bookedTutorId ? "Book Remaining Hours" : "Start Booking"}
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function EnrollmentProgressCards() {
  const { data: enrollments, isLoading } = useMyEnrollments();
  const [page, setPage] = useState(0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!enrollments || enrollments.length === 0) {
    return null;
  }

  const totalPages = Math.ceil(enrollments.length / PAGE_SIZE);
  const paged = enrollments.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">
          Session Schedule Progress
        </h2>
        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {page + 1} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages - 1}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {paged.map((enrollment) => (
          <EnrollmentCard key={enrollment.id} enrollment={enrollment} />
        ))}
      </div>
    </div>
  );
}
