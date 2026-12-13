export function getSessionStatusColor(status: string) {
  switch (status) {
    case "APPROVED":
      return "bg-green-100 text-green-800 border-green-200";
    case "REJECTED":
      return "bg-red-100 text-red-800 border-red-200";
    case "PENDING":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "TUTOR_REVIEW":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "COMPLETED":
      return "bg-blue-100 text-blue-800 border-blue-200";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
}

export function formatSessionType(type: string) {
  return type === "ONE_ON_ONE" ? "1-on-1" : "Group";
}

/**
 * Returns the human-readable label for a PENDING session.
 * Programme sessions are paid upfront, so PENDING means waiting for admin to assign a tutor.
 * Consultation sessions with no payment still need payment first.
 */
export function getPendingStatusLabel(
  sessionCategory?: string | null,
  payment?: { id: string } | null
): string {
  if (sessionCategory === "PROGRAM" || payment) return "Awaiting Admin";
  return "Pending Payment";
}
