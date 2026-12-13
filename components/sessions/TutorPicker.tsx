"use client";

import { useEffect } from "react";
import { User } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useProgrammeTutors,
  type ProgrammeTutor,
} from "@/hooks/api/use-tutor-assignments";

interface TutorPickerProps {
  programmeId: string;
  selectedTutorId: string | null;
  onSelect: (tutorId: string | null) => void;
}

export function TutorPicker({
  programmeId,
  selectedTutorId,
  onSelect,
}: TutorPickerProps) {
  const { data: tutors, isLoading } = useProgrammeTutors(programmeId);

  // Auto-select when there's exactly one tutor
  useEffect(() => {
    if (tutors?.length === 1 && !selectedTutorId) {
      onSelect(tutors[0].id);
    }
  }, [tutors, selectedTutorId, onSelect]);

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (!tutors || tutors.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-muted/30 p-4 text-center">
        <User className="mx-auto h-6 w-6 text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">
          A tutor will be assigned by the admin after your request is submitted.
        </p>
      </div>
    );
  }

  if (tutors.length === 1) {
    const tutor = tutors[0];
    return (
      <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <TutorAvatar tutor={tutor} />
        <div>
          <p className="text-sm font-medium">{tutor.fullName}</p>
          <p className="text-xs text-muted-foreground">Your assigned tutor</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">Select your preferred tutor:</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {tutors.map((tutor) => (
          <button
            key={tutor.id}
            type="button"
            onClick={() => onSelect(tutor.id)}
            className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
              selectedTutorId === tutor.id
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border hover:border-primary/50 hover:bg-muted/50"
            }`}
          >
            <TutorAvatar tutor={tutor} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{tutor.fullName}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function TutorAvatar({ tutor }: { tutor: ProgrammeTutor }) {
  return (
    <Avatar className="h-10 w-10">
      <AvatarImage
        src={tutor.profilePhotoUrl ?? undefined}
        alt={tutor.fullName}
      />
      <AvatarFallback>
        {tutor.fullName
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase()
          .slice(0, 2)}
      </AvatarFallback>
    </Avatar>
  );
}
