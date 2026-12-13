"use client";

import { TutorAssignmentsList } from "@/components/admin/tutor-assignments/TutorAssignmentsList";
import { useProgrammes } from "@/hooks/api/use-programmes";
import { Skeleton } from "@/components/ui/skeleton";

const TutorAssignmentsPage = () => {
  const { data: programmes, isLoading } = useProgrammes();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Tutor Assignments
        </h1>
        <p className="mt-1 text-muted-foreground">
          Assign tutors to courses and manage their assignments.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : (
        <TutorAssignmentsList
          programmes={
            programmes?.map((p) => ({ id: p.id, title: p.title })) ?? []
          }
        />
      )}
    </div>
  );
};

export default TutorAssignmentsPage;
