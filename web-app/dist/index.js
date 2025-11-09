"use strict";
// src/index.ts
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const googleapis_1 = require("googleapis");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const app = (0, express_1.default)();
const PORT = 3000;
// Replace these with values from your Google Cloud OAuth client
const dotenv = __importStar(require("dotenv"));
// dotenv.config();
dotenv.config({ path: path_1.default.resolve(__dirname, '../../.env') });
// Now you can access your environment variables using process.env
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const REDIRECT_URI = process.env.REDIRECT_URI;
const TOKEN_PATH = 'token.json';
const oAuth2Client = new googleapis_1.google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);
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
app.get('/oauth2callback', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const code = req.query.code;
    const { tokens } = yield oAuth2Client.getToken(code);
    oAuth2Client.setCredentials(tokens);
    fs_1.default.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
    res.send('✅ Auth successful! You can close this tab.');
    yield listEmails(oAuth2Client);
}));
function findPlainTextPart(part) {
    var _a;
    if (!part)
        return null;
    if (part.mimeType === 'text/plain' && ((_a = part.body) === null || _a === void 0 ? void 0 : _a.data)) {
        const buffer = Buffer.from(part.body.data, 'base64');
        return buffer.toString('utf-8');
    }
    if (part.parts) {
        for (const subPart of part.parts) {
            const result = findPlainTextPart(subPart);
            if (result)
                return result;
        }
    }
    return null;
}
function getEmailById(messageIds, gmail) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            let emails = [];
            for (const messageId of messageIds) {
                // Correct usage of the Gmail API get method
                const res = yield gmail.users.messages.get({
                    userId: 'me', // Ensure 'me' is always a valid string
                    id: messageId, // Pass the message ID here
                });
                console.log(messageId);
                // Now, res contains the email details
                emails.push(res.data);
            }
            console.log(emails);
            return emails;
        }
        catch (error) {
            console.error('Error fetching email:', error);
        }
    });
}
// Step 3: Fetch Gmail messages
function listEmails(auth) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        const gmail = googleapis_1.google.gmail({ version: 'v1', auth });
        const res = yield gmail.users.messages.list({
            userId: 'me',
            maxResults: 5,
        });
        const messageIds = ((_b = (_a = res.data) === null || _a === void 0 ? void 0 : _a.messages) === null || _b === void 0 ? void 0 : _b.map(msg => msg.id)) || [];
        if (messageIds.length === 0) {
            console.log("No messages found.");
            return; // Return early if no messages exist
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
    });
}
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`🔗 Visit http://localhost:${PORT}/auth to log in`);
});
