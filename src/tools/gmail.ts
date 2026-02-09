import { tool } from 'ai';
import { z } from 'zod';
import { google } from 'googleapis';
import { getAuthorizedClient } from '../config/google-auth.js';

/**
 * Represents a simplified email message
 */
interface EmailMessage {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  date: string;
}

/**
 * Fetches recent emails from Gmail
 */
async function fetchEmails(maxResults: number): Promise<string> {
  try {
    const auth = await getAuthorizedClient();
    const gmail = google.gmail({ version: 'v1', auth });

    // Get list of message IDs
    const listResponse = await gmail.users.messages.list({
      userId: 'me',
      maxResults: maxResults,
      q: 'is:unread',  // Only unread emails
    });

    const messages = listResponse.data.messages;

    if (!messages || messages.length === 0) {
      return 'No unread emails found.';
    }

    // Fetch details for each message
    const emailPromises = messages.map(async (message) => {
      const msg = await gmail.users.messages.get({
        userId: 'me',
        id: message.id!,
        format: 'metadata',
        metadataHeaders: ['From', 'Subject', 'Date'],
      });

      const headers = msg.data.payload?.headers || [];
      
      const from = headers.find(h => h.name === 'From')?.value || 'Unknown';
      const subject = headers.find(h => h.name === 'Subject')?.value || '(No subject)';
      const date = headers.find(h => h.name === 'Date')?.value || 'Unknown date';
      const snippet = msg.data.snippet || '';

      return {
        id: message.id!,
        from,
        subject,
        snippet,
        date,
      };
    });

    const emails = await Promise.all(emailPromises);

    // Format emails nicely
    const formatted = emails.map((email, index) => {
      return `
      Email ${index + 1}:
      From: ${email.from}
      Subject: ${email.subject}
      Date: ${email.date}
      Preview: ${email.snippet}
      ---`;
    }).join('\n');

    return `Found ${emails.length} unread email(s):\n${formatted}`;

  } catch (error) {
    return `Failed to fetch emails: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * Gmail tool for the AI agent
 */
export const gmailTool = tool({
  description: 'Fetch recent unread emails from Gmail. Use this to check for new messages, important emails, or when the user asks about their inbox.',
  inputSchema: z.object({
    maxResults: z.number()
      .min(1)
      .max(10)
      .describe('Number of recent unread emails to fetch (1-10)'),
  }),
  execute: async ({ maxResults }) => {
    console.log(`📧 Fetching ${maxResults} unread emails...`);
    return await fetchEmails(maxResults);
  },
});