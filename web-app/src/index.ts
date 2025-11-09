// src/index.ts

import express from 'express';
import { google } from 'googleapis';
import open from 'open';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = 3000;

// Replace these with values from your Google Cloud OAuth client
import * as dotenv from 'dotenv';
// dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Now you can access your environment variables using process.env
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const REDIRECT_URI = process.env.REDIRECT_URI;

const TOKEN_PATH = 'token.json';

const oAuth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);

// Step 1: Redirect to Google Login
app.get('/auth', (_, res) => {
  const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];
  const url = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent select_account',
    include_granted_scopes: false,
    hd: '*', // <- this tells Google not to auto-select based on domain
  });

  res.redirect(url);
});

// Step 2: Handle OAuth callback
app.get('/oauth2callback', async (req, res) => {
  const code = req.query.code as string;
  const { tokens } = await oAuth2Client.getToken(code);
  oAuth2Client.setCredentials(tokens);
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));

  res.send('✅ Auth successful! You can close this tab.');
  await listEmails(oAuth2Client);
});

function findPlainTextPart(part: any): string | null {
  if (!part) return null;

  if (part.mimeType === 'text/plain' && part.body?.data) {
    const buffer = Buffer.from(part.body.data, 'base64');
    return buffer.toString('utf-8');
  }

  if (part.parts) {
    for (const subPart of part.parts) {
      const result = findPlainTextPart(subPart);
      if (result) return result;
    }
  }

  return null;
}

async function getEmailById(messageIds: any, gmail: any) {
  try {
    let emails: any[] = [];
    for (const messageId of messageIds){
      // Correct usage of the Gmail API get method
      const res = await gmail.users.messages.get({
        userId: 'me',  // Ensure 'me' is always a valid string
        id: messageId, // Pass the message ID here
      });
      // Now, res contains the email details
      emails.push(res.data)
    }
    console.log(emails);
    return emails;
  } catch (error) {
    console.error('Error fetching email:', error);
  }
}

// Step 3: Fetch Gmail messages
async function listEmails(auth: any) {
  const gmail = google.gmail({ version: 'v1', auth });
  const res = await gmail.users.messages.list({
    userId: 'me',
    maxResults: 5,
  });

  const messageIds = res.data?.messages?.map(msg => msg.id) || [];
  if (messageIds.length === 0) {
    console.log("No messages found.");
    return;  // Return early if no messages exist
  }

  const emails = getEmailById(messageIds, gmail);




  // console.log('\n📬 Your latest emails:');

  // for (const msg of messages) {
  //   const msgData = await gmail.users.messages.get({
  //     userId: 'me',
  //     id: msg.id!,
  //     format: 'full',
  //   });

  //   const headers = msgData.data.payload?.headers || [];
  //   const subject = headers.find(h => h.name === 'Subject')?.value;

  //   const body = findPlainTextPart(msgData.data.payload) || '(no plain text body found)';

  //   console.log('• Subject:', subject);
  //   console.log('  Body:', body);
  // }


}

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`🔗 Visit http://localhost:${PORT}/auth to log in`);
});
