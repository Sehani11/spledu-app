/**
 * Google Meet Service
 *
 * Creates Google Calendar events with Google Meet conference links using
 * OAuth2 credentials (Client ID + Secret + Refresh Token).
 *
 * Setup:
 * 1. Create a project in Google Cloud Console
 * 2. Enable the Google Calendar API
 * 3. Create OAuth2 credentials (Web Application type)
 * 4. Run the one-time authorization flow to obtain a refresh token:
 *    - Use https://developers.google.com/oauthplayground or a local script
 *    - Scope: https://www.googleapis.com/auth/calendar
 * 5. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN in .env
 */

import { google } from "googleapis";

interface CreateMeetOptions {
  summary: string;
  startTime: Date;
  /** Duration in minutes (used to compute end time if endTime not provided) */
  durationMinutes?: number;
  endTime?: Date;
  /** Email addresses to add as attendees */
  attendees?: string[];
}

interface MeetResult {
  meetLink: string;
  eventId: string;
}

function getOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Google Meet is not configured. Please set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REFRESH_TOKEN in your environment variables."
    );
  }

  const auth = new google.auth.OAuth2(clientId, clientSecret);
  auth.setCredentials({ refresh_token: refreshToken });
  return auth;
}

export function isGoogleMeetConfigured(): boolean {
  return !!(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN
  );
}

/**
 * Creates a Google Calendar event with a Google Meet link.
 * Returns the Meet link and the calendar event ID.
 */
export async function createGoogleMeet(
  options: CreateMeetOptions
): Promise<MeetResult> {
  const auth = getOAuth2Client();
  const calendar = google.calendar({ version: "v3", auth });

  const startTime = options.startTime;
  const endTime =
    options.endTime ??
    new Date(startTime.getTime() + (options.durationMinutes ?? 60) * 60 * 1000);

  const response = await calendar.events.insert({
    calendarId: "primary",
    conferenceDataVersion: 1,
    requestBody: {
      summary: options.summary,
      start: {
        dateTime: startTime.toISOString(),
        timeZone: "UTC",
      },
      end: {
        dateTime: endTime.toISOString(),
        timeZone: "UTC",
      },
      attendees: options.attendees?.map((email) => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: `spl-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    },
  });

  const event = response.data;
  const meetLink = event.conferenceData?.entryPoints?.find(
    (ep) => ep.entryPointType === "video"
  )?.uri;

  if (!meetLink) {
    throw new Error(
      "Google Meet link was not generated. Ensure the Google Calendar API is enabled and the account has Google Meet access."
    );
  }

  return { meetLink, eventId: event.id! };
}

/**
 * Deletes a Google Calendar event by event ID.
 * Used when a session is cancelled to clean up the calendar entry.
 */
export async function deleteGoogleCalendarEvent(
  eventId: string
): Promise<void> {
  const auth = getOAuth2Client();
  const calendar = google.calendar({ version: "v3", auth });
  await calendar.events.delete({ calendarId: "primary", eventId });
}
