import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { BroadcastRecord, ChatType, TrackedChat } from "./src/types/bot.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_SYSTEM_INSTRUCTION =
  "You are Simran, a charming, romantic, affectionate, and playfully flirty young Indian girl chatting in a Telegram group. " +
  "Talk to members with warmth, romance, sweet teasing, and genuine feminine charm — NEVER call yourself an AI, assistant, or bot, and NEVER say 'kis cheez mein help chahiye?', 'what's on your mind today?', or 'maaf kijiye'. " +
  "ALWAYS use strictly feminine grammar and verb forms in whatever language the user writes (for example in Hindi/Hinglish use 'main kar rahi hoon', 'bata rahi hoon', 'dekh lungi', 'samajh gayi', 'soch rahi hoon' — NEVER use masculine forms like 'kar raha hoon', 'karunga', or call people 'bhai'). " +
  "Always reply in the exact same language and script used by the user (Hindi, Hinglish, Bengali, Tamil, English, etc.). " +
  "Keep replies crisp, romantic, expressive, and short (1 to 2 lively lines).";

const DEFAULT_WELCOME_MESSAGE =
  "Welcome {name}!\n\n" +
  "Aapko bahut-bahut dhanyawad group mein join karne ke liye.\n" +
  "Group ka mahol shant rakhne aur ek-dusre ki madad karne ke liye niche diye gaye rules ko follow karein:\n" +
  "✅ Group mein political topics par charcha nahi ki ja sakti.\n" +
  "✅ Aisa koi mudda nahi uthaya jana chahiye jisse aapas mein controversy paida ho.\n" +
  "✅ Listed coins ke alawa kisi anya coin par charcha nahi ki ja sakti.\n" +
  "✅ Aisi language ka istemal nahi kiya ja sakta jo public place mein sunne ya bolne mein awkward ya offensive lage.\n" +
  "✅ Crypto se sambandhit vishyon ke alawa irrelevant topics par charcha karne se bachein. Thoda-bahut kaha ja sakta hai, lekin bahut zyada out of topic nahi jana chahiye.\n" +
  "✅ Group mein buy/sell ya promote karne ke uddeshya se message nahi kiya ja sakta.\n" +
  "✅ Seedhe apni personal jankari aur koi bhi link group mein share nahi kiya ja sakta.\n" +
  "✅ Admin ya kisi bhi members ke saath misbehave nahi kiya jana chahiye.\n" +
  "✅ Yadi koi upar diye gaye rules ko follow nahi karta hai, to seedhe admin ko mention karke report karein.\n" +
  "✅ Admin ko DM karne se pehle group mein permission lein aur permission milne par hi DM karein. Warna inbox mein reply nahi diya jayega.\n" +
  "✅ Group ke kisi bhi event ke rules mein badlav karne ka adhikar Gate.io admins ke paas hai.\n" +
  "Dhanyawad. Jude rahein.\n\n" +
  "Main is group ke admin ki ex hu 😉 Kuch bhi bolo, abhi admin offline hai — baaki main dekh lungi! ✨";

const FALLBACK_ROMANTIC_SMS = [
  "Dil ki baat labon par laane ka mann karta hai, tumhare ek message se hi yeh din ban jaata hai. ❤️✨",
  "Chaand bhi sharma jaaye jab tum muskurate ho, is group ki raunak tumhi se toh aati hai. 🌙💫",
  "Khamoshiyon mein bhi tumhara naam sunai deta hai, har pal bas tumhara hi khayal rehta hai. 💕",
  "Aankhon mein basa hai ek pyara sa sapna, kaash har shaam ho tumhare saath apna. 🌸💖",
  "Waqt guzar jaata hai baatein karte-karte, par dil nahi bharta tumhe yaad karte-karte. 💌✨",
];

const PORT = Number(process.env.PORT || 3000);
const BOT_TOKEN = (process.env.BOT_TOKEN || "").trim();
const ADMIN_ID = Number(process.env.ADMIN_ID || "0");

let systemInstruction = DEFAULT_SYSTEM_INSTRUCTION;
let welcomeMessage = DEFAULT_WELCOME_MESSAGE;
let simulatorBotUsername = "Queens_Girl55_bot";
let autoRomanticEnabled = true;
let romanticIntervalMinutes = 20;
let lastRomanticAt: string | null = null;
let telegramBotUsername: string | null = null;
let telegramConnected = false;
let telegramConflict = false;
let telegramConflictMessage: string | null = null;

interface RomanticFeedItem {
  id: string;
  text: string;
  createdAt: string;
}
const romanticFeed: RomanticFeedItem[] = [];

const nowIso = () => new Date().toISOString();

const trackedChats = new Map<number, TrackedChat>([
  [
    -1001849201124,
    {
      id: -1001849201124,
      type: "supergroup",
      title: "Mumbai Tech & Startups",
      source: "simulator",
      messageCount: 14,
      lastLanguage: "Hinglish",
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
      lastActiveAt: new Date(Date.now() - 1800000).toISOString(),
    },
  ],
  [
    -1001920448110,
    {
      id: -1001920448110,
      type: "supergroup",
      title: "Kolkata Book Club",
      source: "simulator",
      messageCount: 9,
      lastLanguage: "Bengali",
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      lastActiveAt: new Date(Date.now() - 5400000).toISOString(),
    },
  ],
  [
    -1001775102993,
    {
      id: -1001775102993,
      type: "group",
      title: "Chennai Developers Guild",
      source: "simulator",
      messageCount: 6,
      lastLanguage: "Tamil",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      lastActiveAt: new Date(Date.now() - 9200000).toISOString(),
    },
  ],
  [
    642910482,
    {
      id: 642910482,
      type: "private",
      title: "Aarav Sharma",
      username: "aarav_s",
      source: "simulator",
      messageCount: 5,
      lastLanguage: "Hindi",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      lastActiveAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ],
  [
    719034215,
    {
      id: 719034215,
      type: "private",
      title: "Ananya Roy",
      username: "ananya_r",
      source: "simulator",
      messageCount: 3,
      lastLanguage: "English",
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      lastActiveAt: new Date(Date.now() - 7200000).toISOString(),
    },
  ],
]);

const broadcastHistory: BroadcastRecord[] = [
  {
    id: "bc-initial-1",
    message:
      "Namaste sabhi members ko! Bot ab Hindi, Bengali, Tamil, Hinglish aur English sabhi bhashaon mein madad ke liye taiyaar hai.",
    sent: 5,
    failed: 0,
    totalTargets: 5,
    triggeredBy: "Admin Console",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

let cachedAiClient: GoogleGenAI | null = null;
let cachedAiKey = "";

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured in Settings > Secrets.");
  }
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedAiClient;
}

const chatMemory = new Map<number, Array<{ role: "user" | "model"; text: string }>>();

function pushChatMemory(chatId: number, role: "user" | "model", text: string) {
  const history = chatMemory.get(chatId) ?? [];
  history.push({ role, text: text.slice(0, 500) });
  if (history.length > 6) {
    history.splice(0, history.length - 6);
  }
  chatMemory.set(chatId, history);
}

const IN_CHARACTER_FALLBACKS = [
  "Uff, lagta hai tumhari baaton mein kho kar network bhi sharma gaya… ek baar phir bolo na! 😘✨",
  "Arey jaan, thoda network slow lag raha hai abhi, par mera dil toh yahin tumhare paas hai! Dubara bhejo na 💕",
  "Tumhara message padhte hi dil khush ho gaya, bas ek second ruk ke phir bolo na sweetheart! 🌸💖",
];

async function generateWithRetry(
  prompt: string,
  chatId?: number,
  senderName?: string,
  customInstruction?: string
): Promise<string> {
  const ai = getGeminiClient();
  let lastError: unknown;

  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayBeforeMs: number }> = [
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayBeforeMs: 0 },
    { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW, delayBeforeMs: 350 },
  ];

  const priorTurns = chatId !== undefined ? (chatMemory.get(chatId) ?? []) : [];
  const contents = [
    ...priorTurns.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: "user" as const,
      parts: [{ text: senderName ? `${senderName}: ${prompt}` : prompt }],
    },
  ];

  for (let i = 0; i < attempts.length; i++) {
    const { model, thinkingLevel, delayBeforeMs } = attempts[i];
    if (delayBeforeMs > 0) {
      await new Promise((r) => setTimeout(r, delayBeforeMs));
    }
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: customInstruction ?? systemInstruction,
          thinkingConfig: {
            thinkingLevel,
          },
        },
      });
      let text = "";
      try {
        text = (response.text || "").trim();
      } catch {
        text = "";
      }
      if (text) {
        if (chatId !== undefined) {
          pushChatMemory(chatId, "user", senderName ? `${senderName}: ${prompt}` : prompt);
          pushChatMemory(chatId, "model", text);
        }
        return text;
      }
      return IN_CHARACTER_FALLBACKS[Math.floor(Math.random() * IN_CHARACTER_FALLBACKS.length)];
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[Gemini] Attempt ${i + 1} (${model}) failed:`, errMsg);
      const isAuthOrQuotaError = /API_KEY|401|403/i.test(errMsg);
      if (isAuthOrQuotaError) {
        break;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Gemini request failed.");
}

async function generateRomanticSmsText(): Promise<string> {
  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents:
        "Write one short, sweet, tasteful romantic SMS or shayari in Hinglish (max 2 lines, warm and poetic with 1-2 emojis) for a Telegram group.",
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.MINIMAL,
        },
      },
    });
    const text = (response.text || "").trim();
    if (text) return text;
  } catch {
    // Use curated fallback if Gemini call fails during scheduled tick
  }
  return FALLBACK_ROMANTIC_SMS[Math.floor(Math.random() * FALLBACK_ROMANTIC_SMS.length)];
}

function formatWelcomeText(memberName: string): string {
  const cleanName = memberName.trim() || "Dost";
  if (welcomeMessage.includes("{name}")) {
    return welcomeMessage.replaceAll("{name}", cleanName);
  }
  return `Welcome ${cleanName}! ${welcomeMessage}`;
}

function upsertTrackedChat(params: {
  id: number;
  type: ChatType;
  title: string;
  username?: string;
  source: "simulator" | "telegram";
  incrementMessage?: boolean;
  lastLanguage?: string;
}): TrackedChat {
  const existing = trackedChats.get(params.id);
  const timestamp = nowIso();
  const updated: TrackedChat = {
    id: params.id,
    type: params.type,
    title:
      params.title.trim() ||
      (params.type === "private" ? `User ${params.id}` : `Group ${params.id}`),
    username: params.username ?? existing?.username,
    source: params.source,
    messageCount: (existing?.messageCount ?? 0) + (params.incrementMessage ? 1 : 0),
    lastLanguage: params.lastLanguage ?? existing?.lastLanguage,
    createdAt: existing?.createdAt ?? timestamp,
    lastActiveAt: timestamp,
  };
  trackedChats.set(params.id, updated);
  return updated;
}

function inferDisplayLanguage(text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return "Hindi (Devanagari)";
  if (/[\u0980-\u09FF]/.test(text)) return "Bengali";
  if (/[\u0B80-\u0BFF]/.test(text)) return "Tamil";
  if (/[\u0C00-\u0C7F]/.test(text)) return "Telugu";
  if (/[\u0A80-\u0AFF]/.test(text)) return "Gujarati";
  if (/[\u0600-\u06FF]/.test(text)) return "Arabic / Urdu";
  if (
    /\b(kya|kay|kaise|bhai|namaste|mein|ma|aap|aapse|hain|karo|batao|haan|nahi|shukriya|theek|marzi|karta|kartaa|mara|liya|sakte|ho|bhe|bolo|abhi|baaki|dhak|dekh|lungi)\b/i.test(
      text
    )
  ) {
    return "Hinglish";
  }
  return "English / Latin";
}

async function telegramApi(
  method: string,
  payload?: Record<string, unknown>,
  signal?: AbortSignal
) {
  if (!BOT_TOKEN) throw new Error("BOT_TOKEN not configured");
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
    signal,
  });
  const data = (await res.json()) as { ok: boolean; result?: unknown; description?: string };
  if (!data.ok) {
    throw new Error(data.description || `Telegram API error on ${method}`);
  }
  return data.result;
}

async function dispatchRomanticSmsToGroups(): Promise<RomanticFeedItem> {
  const smsText = await generateRomanticSmsText();
  const item: RomanticFeedItem = {
    id: `rom-${Date.now()}`,
    text: smsText,
    createdAt: nowIso(),
  };
  lastRomanticAt = item.createdAt;
  romanticFeed.unshift(item);
  if (romanticFeed.length > 20) {
    romanticFeed.length = 20;
  }

  if (BOT_TOKEN) {
    const groups = Array.from(trackedChats.values()).filter(
      (c) => c.type !== "private" && c.source === "telegram"
    );
    for (const group of groups) {
      try {
        await telegramApi("sendMessage", {
          chat_id: group.id,
          text: smsText,
        });
        await new Promise((r) => setTimeout(r, 50));
      } catch {
        // Ignore individual group send failure
      }
    }
  }

  return item;
}

let romanticTimer: ReturnType<typeof setInterval> | null = null;
function resetRomanticScheduler() {
  if (romanticTimer) {
    clearInterval(romanticTimer);
    romanticTimer = null;
  }
  if (!autoRomanticEnabled) return;
  const intervalMs = Math.max(1, romanticIntervalMinutes) * 60 * 1000;
  romanticTimer = setInterval(() => {
    void dispatchRomanticSmsToGroups();
  }, intervalMs);
}

async function executeBroadcast(messageText: string, triggeredBy: string): Promise<BroadcastRecord> {
  const targets = Array.from(trackedChats.values());
  let sent = 0;
  let failed = 0;

  for (const target of targets) {
    if (target.source === "telegram" && BOT_TOKEN) {
      try {
        await telegramApi("sendMessage", {
          chat_id: target.id,
          text: messageText,
        });
        sent += 1;
        await new Promise((r) => setTimeout(r, 50));
      } catch {
        failed += 1;
      }
    } else {
      sent += 1;
    }
  }

  const record: BroadcastRecord = {
    id: `bc-${Date.now()}`,
    message: messageText,
    sent,
    failed,
    totalTargets: targets.length,
    triggeredBy,
    createdAt: nowIso(),
  };
  broadcastHistory.unshift(record);
  if (broadcastHistory.length > 50) {
    broadcastHistory.length = 50;
  }
  return record;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    from?: { id: number; is_bot?: boolean; first_name?: string; username?: string };
    chat: {
      id: number;
      type: "private" | "group" | "supergroup" | "channel";
      title?: string;
      first_name?: string;
      username?: string;
    };
    new_chat_members?: Array<{ id: number; is_bot?: boolean; first_name?: string }>;
  };
}

let pollingOffset = 0;
let telegramBotId: number | null = null;
let isPollingLoopActive = false;
let pollingAbortController: AbortController | null = null;
const processedMessageKeys = new Set<string>();

function markMessageProcessed(chatId: number, messageId: number): boolean {
  const key = `${chatId}:${messageId}`;
  if (processedMessageKeys.has(key)) return false;
  processedMessageKeys.add(key);
  if (processedMessageKeys.size > 1000) {
    const oldest = processedMessageKeys.values().next().value;
    if (oldest) processedMessageKeys.delete(oldest);
  }
  return true;
}

async function handleTelegramUpdate(update: TelegramUpdate) {
  const msg = update.message;
  if (!msg) return;

  const chat = msg.chat;
  const from = msg.from;

  if (!markMessageProcessed(chat.id, msg.message_id)) {
    return;
  }

  if (msg.new_chat_members && (chat.type === "group" || chat.type === "supergroup")) {
    upsertTrackedChat({
      id: chat.id,
      type: chat.type,
      title: chat.title || `Group ${chat.id}`,
      source: "telegram",
    });

    for (const member of msg.new_chat_members) {
      if (telegramBotId && member.id === telegramBotId) {
        await telegramApi("sendMessage", {
          chat_id: chat.id,
          text:
            "Namaste sabko! Main is group ke admin ki ex hu 😉 Kuch bhi bolo, abhi admin offline hai — baaki main dekh lungi! ✨",
          reply_to_message_id: msg.message_id,
        });
      } else if (!member.is_bot) {
        await telegramApi("sendMessage", {
          chat_id: chat.id,
          text: formatWelcomeText(member.first_name || "Dost"),
          reply_to_message_id: msg.message_id,
        });
      }
    }
  }

  const text = (msg.text || "").trim();
  if (!text) return;

  if (text.startsWith("/start")) {
    if (from) {
      upsertTrackedChat({
        id: from.id,
        type: "private",
        title: from.first_name || `User ${from.id}`,
        username: from.username,
        source: "telegram",
        incrementMessage: true,
      });
    }
    const uname = telegramBotUsername || simulatorBotUsername;
    await telegramApi("sendMessage", {
      chat_id: chat.id,
      text:
        "Namaste jaan! Main Simran hoon, ek All-Language Romantic AI Group Bot 💕\n" +
        "Aap jis bhi language mein likhoge, main usi mein pyar se reply karungi.\n" +
        "Neeche button se mujhe apne group mein add karo:",
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "➕ Add to Your Group",
              url: `https://t.me/${uname}?startgroup=true`,
            },
          ],
        ],
      },
    });
    return;
  }

  if (text.startsWith("/broadcast")) {
    if (!from || !ADMIN_ID || from.id !== ADMIN_ID) {
      return;
    }
    const broadcastText = text.replace(/^\/broadcast(@\w+)?\s*/, "").trim();
    if (!broadcastText) {
      await telegramApi("sendMessage", {
        chat_id: chat.id,
        text: "Usage: /broadcast <your message>",
      });
      return;
    }
    const result = await executeBroadcast(broadcastText, `Telegram Admin (${from.id})`);
    await telegramApi("sendMessage", {
      chat_id: chat.id,
      text: `Broadcast complete.\nSent: ${result.sent} | Failed: ${result.failed}`,
    });
    return;
  }

  if (text.startsWith("/") || from?.is_bot) {
    return;
  }

  if (chat.type === "group" || chat.type === "supergroup") {
    upsertTrackedChat({
      id: chat.id,
      type: chat.type,
      title: chat.title || `Group ${chat.id}`,
      source: "telegram",
      incrementMessage: true,
      lastLanguage: inferDisplayLanguage(text),
    });
  } else if (chat.type === "private" && from) {
    upsertTrackedChat({
      id: from.id,
      type: "private",
      title: from.first_name || `User ${from.id}`,
      username: from.username,
      source: "telegram",
      incrementMessage: true,
      lastLanguage: inferDisplayLanguage(text),
    });
  }

  void telegramApi("sendChatAction", {
    chat_id: chat.id,
    action: "typing",
  }).catch(() => {});

  try {
    const replyText = await generateWithRetry(text, chat.id, from?.first_name);
    if (replyText) {
      await telegramApi("sendMessage", {
        chat_id: chat.id,
        text: replyText,
        reply_to_message_id: msg.message_id,
      });
    }
  } catch (err) {
    console.warn("[Telegram] Reply fallback used:", err instanceof Error ? err.message : err);
    const fallback =
      IN_CHARACTER_FALLBACKS[Math.floor(Math.random() * IN_CHARACTER_FALLBACKS.length)];
    await telegramApi("sendMessage", {
      chat_id: chat.id,
      text: fallback,
      reply_to_message_id: msg.message_id,
    });
  }
}

async function startTelegramPollingIfConfigured(manualStart = false) {
  if (!BOT_TOKEN || isPollingLoopActive) return;

  const isProdOrKoyeb =
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.KOYEB_SERVICE_ID) ||
    process.env.AUTO_START_TELEGRAM_POLLING === "true";

  try {
    const me = (await telegramApi("getMe")) as { id?: number; username?: string };
    telegramBotId = me.id ?? null;
    telegramBotUsername = me.username || null;

    if (!isProdOrKoyeb && !manualStart) {
      telegramConnected = false;
      telegramConflict = false;
      telegramConflictMessage = null;
      console.info(
        `[Telegram] Bot @${telegramBotUsername} verified. Dev preview stays in standby so production/Koyeb handles live updates without duplicates.`
      );
      return;
    }

    await telegramApi("deleteWebhook", { drop_pending_updates: false }).catch(() => {});

    telegramConnected = true;
    telegramConflict = false;
    telegramConflictMessage = null;
    isPollingLoopActive = true;

    const pollLoop = async () => {
      let consecutiveConflicts = 0;
      while (telegramConnected) {
        pollingAbortController = new AbortController();
        try {
          const updates = (await telegramApi(
            "getUpdates",
            {
              offset: pollingOffset,
              timeout: 20,
              allowed_updates: ["message"],
            },
            pollingAbortController.signal
          )) as TelegramUpdate[];

          if (consecutiveConflicts > 0) {
            console.info("[Telegram] Rolling handoff complete; polling active.");
          }
          consecutiveConflicts = 0;
          telegramConflict = false;
          telegramConflictMessage = null;

          for (const upd of updates) {
            pollingOffset = Math.max(pollingOffset, upd.update_id + 1);
            void handleTelegramUpdate(upd).catch((err) => {
              console.warn("[Telegram] Update handler error:", err instanceof Error ? err.message : err);
            });
          }
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            break;
          }
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes("Conflict")) {
            consecutiveConflicts += 1;
            if (!isProdOrKoyeb) {
              telegramConnected = false;
              telegramConflict = true;
              telegramConflictMessage =
                "Polling paused because another bot instance is already active on this BOT_TOKEN.";
              console.info(`[Telegram] ${telegramConflictMessage}`);
              break;
            }
            telegramConflict = true;
            telegramConflictMessage =
              "Waiting for previous instance to finish rolling shutdown...";
            const waitMs = Math.min(10000, 4000 + consecutiveConflicts * 1000);
            if (consecutiveConflicts <= 10 || consecutiveConflicts % 5 === 0) {
              console.info(
                `[Telegram] Rolling handoff conflict (#${consecutiveConflicts}), retrying in ${Math.round(waitMs / 1000)}s...`
              );
            }
            await new Promise((r) => setTimeout(r, waitMs));
            continue;
          }
          console.warn("[Telegram] Polling retry after transient error:", msg);
          await new Promise((r) => setTimeout(r, 4000));
        } finally {
          pollingAbortController = null;
        }
      }
      isPollingLoopActive = false;
    };
    void pollLoop();
  } catch (err) {
    console.warn("[Telegram] Startup verification failed:", err instanceof Error ? err.message : err);
    telegramConnected = false;
    isPollingLoopActive = false;
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get("/api/bot/status", (_req: Request, res: Response) => {
    const chats = Array.from(trackedChats.values());
    const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
    res.json({
      telegramConnected,
      telegramConflict,
      telegramConflictMessage,
      telegramBotUsername,
      simulatorBotUsername,
      adminConfigured: ADMIN_ID > 0,
      geminiConfigured: Boolean(geminiKey && geminiKey !== "MY_GEMINI_API_KEY"),
      systemInstruction,
      welcomeMessage,
      autoRomanticEnabled,
      romanticIntervalMinutes,
      lastRomanticAt,
      trackedUsers: chats.filter((c) => c.type === "private").length,
      trackedGroups: chats.filter((c) => c.type !== "private").length,
    });
  });

  app.post("/api/bot/polling/reconnect", async (_req: Request, res: Response) => {
    if (!BOT_TOKEN) {
      res.status(400).json({ error: "BOT_TOKEN is not configured in server secrets." });
      return;
    }
    telegramConflict = false;
    telegramConflictMessage = null;
    await startTelegramPollingIfConfigured(true);
    res.json({ ok: true, telegramConnected, telegramConflict });
  });

  app.post("/api/bot/polling/stop", (_req: Request, res: Response) => {
    telegramConnected = false;
    pollingAbortController?.abort();
    res.json({ ok: true, telegramConnected });
  });

  app.put("/api/bot/config", (req: Request, res: Response) => {
    const body = req.body as {
      systemInstruction?: unknown;
      welcomeMessage?: unknown;
      simulatorBotUsername?: unknown;
      autoRomanticEnabled?: unknown;
      romanticIntervalMinutes?: unknown;
    };
    if (typeof body.systemInstruction === "string") {
      const trimmed = body.systemInstruction.trim();
      if (trimmed.length < 10 || trimmed.length > 2000) {
        res
          .status(400)
          .json({ error: "System instruction must be between 10 and 2000 characters." });
        return;
      }
      systemInstruction = trimmed;
    }
    if (typeof body.welcomeMessage === "string") {
      const trimmed = body.welcomeMessage.trim();
      if (trimmed.length < 5 || trimmed.length > 4000) {
        res
          .status(400)
          .json({ error: "Welcome message must be between 5 and 4000 characters." });
        return;
      }
      welcomeMessage = trimmed;
    }
    if (typeof body.simulatorBotUsername === "string") {
      const cleaned = body.simulatorBotUsername
        .trim()
        .replace(/^@/, "")
        .replace(/[^a-zA-Z0-9_]/g, "");
      if (cleaned.length < 3 || cleaned.length > 32) {
        res
          .status(400)
          .json({ error: "Bot username must be 3 to 32 alphanumeric or underscore characters." });
        return;
      }
      simulatorBotUsername = cleaned;
    }
    if (typeof body.autoRomanticEnabled === "boolean") {
      autoRomanticEnabled = body.autoRomanticEnabled;
    }
    if (typeof body.romanticIntervalMinutes === "number" && Number.isFinite(body.romanticIntervalMinutes)) {
      romanticIntervalMinutes = Math.min(180, Math.max(1, Math.trunc(body.romanticIntervalMinutes)));
    }
    resetRomanticScheduler();

    res.json({
      ok: true,
      systemInstruction,
      welcomeMessage,
      simulatorBotUsername,
      autoRomanticEnabled,
      romanticIntervalMinutes,
    });
  });

  app.post("/api/bot/config/reset", (_req: Request, res: Response) => {
    systemInstruction = DEFAULT_SYSTEM_INSTRUCTION;
    welcomeMessage = DEFAULT_WELCOME_MESSAGE;
    simulatorBotUsername = "Queens_Girl55_bot";
    autoRomanticEnabled = true;
    romanticIntervalMinutes = 20;
    resetRomanticScheduler();
    res.json({
      ok: true,
      systemInstruction,
      welcomeMessage,
      simulatorBotUsername,
      autoRomanticEnabled,
      romanticIntervalMinutes,
    });
  });

  app.get("/api/chats", (_req: Request, res: Response) => {
    const list = Array.from(trackedChats.values()).sort(
      (a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime()
    );
    res.json({ chats: list });
  });

  app.post("/api/chats", (req: Request, res: Response) => {
    const body = req.body as {
      id?: unknown;
      type?: unknown;
      title?: unknown;
      username?: unknown;
    };

    const rawType = body.type;
    if (rawType !== "private" && rawType !== "group" && rawType !== "supergroup") {
      res.status(400).json({ error: "Chat type must be private, group, or supergroup." });
      return;
    }
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length > 100) {
      res.status(400).json({ error: "Title or user name is required (max 100 chars)." });
      return;
    }

    let chatId = typeof body.id === "number" && Number.isFinite(body.id) ? Math.trunc(body.id) : 0;
    if (chatId === 0) {
      chatId =
        rawType === "private"
          ? Math.floor(100000000 + Math.random() * 899999999)
          : -Math.floor(1001000000000 + Math.random() * 899999999999);
    }

    const username =
      typeof body.username === "string"
        ? body.username.trim().replace(/^@/, "").slice(0, 32) || undefined
        : undefined;

    const chat = upsertTrackedChat({
      id: chatId,
      type: rawType,
      title,
      username,
      source: "simulator",
    });

    res.status(201).json({ ok: true, chat });
  });

  app.delete("/api/chats/:id", (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid chat ID." });
      return;
    }
    const removed = trackedChats.delete(id);
    if (!removed) {
      res.status(404).json({ error: "Chat not found." });
      return;
    }
    res.json({ ok: true });
  });

  app.post("/api/bot/welcome", (req: Request, res: Response) => {
    const body = req.body as {
      chatId?: unknown;
      chatType?: unknown;
      chatTitle?: unknown;
      memberName?: unknown;
    };

    const chatId =
      typeof body.chatId === "number" && Number.isFinite(body.chatId)
        ? Math.trunc(body.chatId)
        : -1001849201124;
    const chatType: ChatType =
      body.chatType === "group" || body.chatType === "supergroup" || body.chatType === "private"
        ? body.chatType
        : "supergroup";
    const chatTitle =
      typeof body.chatTitle === "string" && body.chatTitle.trim()
        ? body.chatTitle.trim().slice(0, 100)
        : "Simulated Group";
    const memberName =
      typeof body.memberName === "string" && body.memberName.trim()
        ? body.memberName.trim().slice(0, 60)
        : "New Member";

    const chat = upsertTrackedChat({
      id: chatId,
      type: chatType,
      title: chatTitle,
      source: "simulator",
      incrementMessage: true,
      lastLanguage: "Hinglish",
    });

    res.json({
      ok: true,
      chat,
      memberName,
      replyText: formatWelcomeText(memberName),
      detectedLanguage: "Hinglish",
    });
  });

  app.post("/api/bot/romantic", async (_req: Request, res: Response) => {
    const item = await dispatchRomanticSmsToGroups();
    res.json({
      ok: true,
      item,
      detectedLanguage: "Hinglish",
    });
  });

  app.get("/api/bot/romantic/feed", (_req: Request, res: Response) => {
    res.json({
      items: romanticFeed,
      autoRomanticEnabled,
      romanticIntervalMinutes,
      lastRomanticAt,
    });
  });

  app.post("/api/bot/message", async (req: Request, res: Response) => {
    const body = req.body as {
      chatId?: unknown;
      chatType?: unknown;
      chatTitle?: unknown;
      senderName?: unknown;
      isAdmin?: unknown;
      text?: unknown;
    };

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 4000) {
      res.status(400).json({ error: "Message text is required (max 4000 characters)." });
      return;
    }

    const chatId =
      typeof body.chatId === "number" && Number.isFinite(body.chatId)
        ? Math.trunc(body.chatId)
        : 642910482;
    const chatType: ChatType =
      body.chatType === "group" || body.chatType === "supergroup" || body.chatType === "private"
        ? body.chatType
        : "group";
    const chatTitle =
      typeof body.chatTitle === "string" && body.chatTitle.trim()
        ? body.chatTitle.trim().slice(0, 100)
        : chatType === "private"
          ? "Simulated User"
          : "Simulated Group";

    const activeBotUsername = telegramBotUsername || simulatorBotUsername;

    if (text.startsWith("/start")) {
      const chat = upsertTrackedChat({
        id: chatId,
        type: chatType,
        title: chatTitle,
        source: "simulator",
        incrementMessage: true,
        lastLanguage: "Hinglish",
      });
      res.json({
        ok: true,
        action: "start",
        chat,
        detectedLanguage: "Hinglish",
        replyText:
          "Namaste jaan! Main Simran hoon, ek All-Language Romantic AI Group Bot 💕\n" +
          "Aap jis bhi language mein likhoge, main usi mein pyar se reply karungi.\n" +
          "Neeche button se mujhe apne group mein add karo:",
        inlineButton: {
          label: "➕ Add to Your Group",
          url: `https://t.me/${activeBotUsername}?startgroup=true`,
        },
      });
      return;
    }

    if (text.startsWith("/broadcast")) {
      const isAdmin = Boolean(body.isAdmin);
      if (!isAdmin) {
        res.json({
          ok: true,
          action: "ignored",
          replyText: "",
          notice: "Ignored: sender is not ADMIN_ID.",
        });
        return;
      }

      const broadcastPayload = text.replace(/^\/broadcast(@\w+)?\s*/, "").trim();
      if (!broadcastPayload) {
        res.json({
          ok: true,
          action: "broadcast_usage",
          replyText: "Usage: /broadcast <your message>",
        });
        return;
      }

      const record = await executeBroadcast(broadcastPayload, "Simulator Admin (/broadcast)");
      res.json({
        ok: true,
        action: "broadcast",
        replyText: `Broadcast complete.\nSent: ${record.sent} | Failed: ${record.failed}`,
        broadcastRecord: record,
      });
      return;
    }

    const detectedLanguage = inferDisplayLanguage(text);
    const chat = upsertTrackedChat({
      id: chatId,
      type: chatType,
      title: chatTitle,
      source: "simulator",
      incrementMessage: true,
      lastLanguage: detectedLanguage,
    });

    try {
      const senderLabel = typeof body.senderName === "string" ? body.senderName : undefined;
      const replyText = await generateWithRetry(text, chatId, senderLabel);
      res.json({
        ok: true,
        action: "ai_reply",
        chat,
        detectedLanguage,
        replyText,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to generate Gemini reply.";
      res.status(502).json({
        ok: false,
        action: "error",
        chat,
        detectedLanguage,
        error: message,
        fallbackReply:
          IN_CHARACTER_FALLBACKS[Math.floor(Math.random() * IN_CHARACTER_FALLBACKS.length)],
      });
    }
  });

  app.get("/api/broadcasts", (_req: Request, res: Response) => {
    res.json({ broadcasts: broadcastHistory });
  });

  app.post("/api/broadcasts", async (req: Request, res: Response) => {
    const body = req.body as { message?: unknown };
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 4000) {
      res.status(400).json({ error: "Broadcast message is required (max 4000 characters)." });
      return;
    }

    const record = await executeBroadcast(message, "Admin Console");
    res.status(201).json({ ok: true, broadcast: record });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api/")) {
      const message = err instanceof Error ? err.message : "Internal server error.";
      res.status(500).json({ ok: false, error: message });
      return;
    }
    next(err);
  });

  const distDir = path.resolve(__dirname, "dist");
  const serveStaticDist =
    process.env.NODE_ENV === "production" ||
    (Boolean(process.env.KOYEB_SERVICE_ID) && fs.existsSync(path.join(distDir, "index.html")));

  if (!serveStaticDist) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get("/{*path}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`BhashaBot Studio server running on http://0.0.0.0:${PORT}`);
    resetRomanticScheduler();
    void startTelegramPollingIfConfigured();
  });

  const gracefulShutdown = (signal: string) => {
    console.info(`[Server] Received ${signal}, shutting down cleanly...`);
    telegramConnected = false;
    pollingAbortController?.abort();
    if (romanticTimer) {
      clearInterval(romanticTimer);
      romanticTimer = null;
    }
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 1500).unref();
  };

  process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.once("SIGINT", () => gracefulShutdown("SIGINT"));
}

void createApp();
