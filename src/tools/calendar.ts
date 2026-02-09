import { tool } from 'ai';
import { z } from 'zod';
import { google } from 'googleapis';
import { getAuthorizedClient } from '../config/google-auth.js';

/**
 * Represents a calendar event
 */
interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  description?: string;
  attendees?: string[];
}

/**
 * Fetches calendar events for today
 */
async function fetchTodayEvents(): Promise<string> {
  try {
    const auth = await getAuthorizedClient();
    const calendar = google.calendar({ version: 'v3', auth });

    // Get start and end of today
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    // Fetch events
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items;

    if (!events || events.length === 0) {
      return 'No events scheduled for today.';
    }

    // Format events nicely
    const formatted = events.map((event, index) => {
      const start = event.start?.dateTime || event.start?.date;
      const end = event.end?.dateTime || event.end?.date;
      
      // Parse times for display
      const startTime = start ? new Date(start).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }) : 'All day';
      
      const endTime = end ? new Date(end).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }) : '';

      const timeRange = endTime ? `${startTime} - ${endTime}` : startTime;
      
      const attendees = event.attendees?.map(a => a.email).join(', ') || 'None';

      return `
Event ${index + 1}:
Title: ${event.summary || '(No title)'}
Time: ${timeRange}
Location: ${event.location || 'No location specified'}
Attendees: ${attendees}
${event.description ? `Description: ${event.description}` : ''}
---`;
    }).join('\n');

    return `Found ${events.length} event(s) today:\n${formatted}`;

  } catch (error) {
    return `Failed to fetch calendar events: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * Calendar tool for the AI agent
 */
export const calendarTool = tool({
  description: 'Fetch today\'s calendar events from Google Calendar. Use this to check for meetings, appointments, or scheduled activities for today.',
  inputSchema: z.object({}), // No parameters needed - always fetches today
  execute: async () => {
    console.log(`📅 Fetching today's calendar events...`);
    return await fetchTodayEvents();
  },
});