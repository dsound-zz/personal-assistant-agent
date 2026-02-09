import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { env } from './env.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as http from 'http';
import { URL } from 'url';

const TOKEN_PATH = path.join(process.cwd(), 'token.json');

// Scopes define what we can access
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.readonly',
];

/**
 * Creates an OAuth2 client with our credentials
 */
function createOAuth2Client(): OAuth2Client {
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI
  );
}

/**
 * Loads previously saved token from disk
 */
async function loadSavedToken(): Promise<OAuth2Client | null> {
  try {
    const content = await fs.readFile(TOKEN_PATH, 'utf-8');
    const credentials = JSON.parse(content);
    
    const client = createOAuth2Client();
    client.setCredentials(credentials);
    
    return client;
  } catch (error) {
    return null;
  }
}

/**
 * Saves token to disk for future use
 */
async function saveToken(client: OAuth2Client): Promise<void> {
  const credentials = client.credentials;
  await fs.writeFile(TOKEN_PATH, JSON.stringify(credentials, null, 2));
  console.log('✅ Token saved to', TOKEN_PATH);
}

/**
 * Opens browser for user to authorize, then captures the code
 */
async function getNewToken(client: OAuth2Client): Promise<OAuth2Client> {
  const authUrl = client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
  });

  console.log('\n🔐 Authorize this app by visiting this URL:');
  console.log('\n', authUrl, '\n');

  // Create a simple HTTP server to receive the OAuth callback
  const code = await new Promise<string>((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        if (req.url?.startsWith('/oauth2callback')) {
          const url = new URL(req.url, 'http://localhost:3000');
          const code = url.searchParams.get('code');
          
          if (code) {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end('<h1>✅ Success! You can close this window.</h1>');
            server.close();
            resolve(code);
          } else {
            throw new Error('No code in callback');
          }
        }
      } catch (error) {
        reject(error);
      }
    });

    server.listen(3000, () => {
      console.log('🌐 Listening on http://localhost:3000 for OAuth callback...');
    });
  });

  // Exchange the code for tokens
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  
  await saveToken(client);
  
  return client;
}

/**
 * Main function: Gets authorized OAuth2 client
 * - Tries to load saved token
 * - If not found or expired, goes through OAuth flow
 */
export async function getAuthorizedClient(): Promise<OAuth2Client> {
  let client = await loadSavedToken();
  
  if (client) {
    console.log('✅ Using saved token');
    return client;
  }
  
  console.log('🔑 No saved token found. Starting OAuth flow...');
  client = createOAuth2Client();
  return await getNewToken(client);
}
