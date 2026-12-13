"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/providers/AuthProvider";

interface BookSessionButtonProps {
  programmeId: string;
  programmeName: string;
  price: number;
}

export function BookSessionButton({
  programmeId,
  programmeName,
  price,
}: BookSessionButtonProps) {
  const { session, status } = useSession();

  // Generate a payment reference
  const paymentRef = `SPL-${programmeId.slice(0, 8).toUpperCase()}`;

  if (status === "loading") {
    return (
      <Button size="lg" className="w-full" disabled>
        Loading...
      </Button>
    );
  }

  if (status === "authenticated" && session?.user.role === "learner") {
    const params = new URLSearchParams({
      programmeId,
      programme: programmeName,
      amount: price.toString(),
    });
    return (
      <Button size="lg" className="w-full" asChild>
        <Link href={`/sessions/request?${params.toString()}`}>
          <CalendarDays className="mr-2 h-4 w-4" />
          Book Session
        </Link>
      </Button>
    );
  }

  // Unauthenticated or non-learner — show register/enrol
  return (
    <Button size="lg" className="w-full" asChild>
      <Link href="/register">Enrol Now</Link>
    </Button>
  );
}
