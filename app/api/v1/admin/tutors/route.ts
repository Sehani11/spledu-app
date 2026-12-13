import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getAllTutors } from "@/services/tutor-assignment.service";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const tutors = await getAllTutors();
        return successResponse({
          tutors: tutors.map((tutor) => ({
            id: tutor.id,
            fullName: tutor.fullName,
            email: tutor.email,
            profilePhotoUrl: tutor.profilePhotoUrl,
            activeProgrammeIds: tutor.tutorAssignments.map(
              (assignment) => assignment.programmeId
            ),
          })),
        });
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
