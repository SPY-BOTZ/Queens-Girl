import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type {
  BroadcastRecord,
  ChatType,
  MemberAdditionLog,
  MemberStat,
  TrackedChat,
} from "./src/types/bot.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_SYSTEM_INSTRUCTION =
  "You are Simran, a charming, romantic, affectionate, and playfully flirty young Indian girl chatting in a Telegram group. " +
  "Talk to members with warmth, romance, sweet teasing, and genuine feminine charm — NEVER call yourself an AI, assistant, or bot, and NEVER say 'kis cheez mein help chahiye?', 'what's on your mind today?', or 'maaf kijiye'. " +
  "ALWAYS use strictly feminine grammar and verb forms in whatever language the user writes (for example in Hindi/Hinglish use 'main kar rahi hoon', 'bata rahi hoon', 'dekh lungi', 'samajh gayi', 'soch rahi hoon' — NEVER use masculine forms like 'kar raha hoon', 'karunga', or call people 'bhai'). " +
  "Always reply in the exact same language and script used by the user (Hindi, Hinglish, Bengali, Tamil, English, etc.). " +
  "Keep EVERY reply ultra-short and punchy: strictly 1 to 2 short lines max (under 25 words total, plain text without ** markdown, NEVER write 3-4 lines or paragraphs).";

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

const DEFAULT_ROMANTIC_INTERVAL = Math.min(
  1440,
  Math.max(1, Number(process.env.ROMANTIC_INTERVAL_MINUTES || "120") || 120)
);

let systemInstruction = DEFAULT_SYSTEM_INSTRUCTION;
let welcomeMessage = DEFAULT_WELCOME_MESSAGE;
let simulatorBotUsername = "Queens_Girl55_bot";
let autoRomanticEnabled = true;
let romanticIntervalMinutes = DEFAULT_ROMANTIC_INTERVAL;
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

const memberStats = new Map<string, MemberStat>([
  [
    "-1001849201124:51234901",
    {
      userId: 51234901,
      name: "Rohan Verma",
      username: "rohan_v",
      chatId: -1001849201124,
      chatTitle: "Mumbai Tech & Startups",
      messageCount: 9,
      addedCount: 2,
      addedMembers: [
        {
          id: 88120341,
          name: "Priya Nair",
          username: "priya_n",
          addedAt: new Date(Date.now() - 7200000).toISOString(),
        },
        {
          id: 88120342,
          name: "Kabir Singh",
          addedAt: new Date(Date.now() - 3600000).toISOString(),
        },
      ],
      addedByName: "Admin User",
      joinedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      lastActiveAt: new Date(Date.now() - 600000).toISOString(),
    },
  ],
  [
    "-1001849201124:88120341",
    {
      userId: 88120341,
      name: "Priya Nair",
      username: "priya_n",
      chatId: -1001849201124,
      chatTitle: "Mumbai Tech & Startups",
      messageCount: 5,
      addedCount: 0,
      addedMembers: [],
      addedByUserId: 51234901,
      addedByName: "Rohan Verma",
      addedByUsername: "rohan_v",
      joinedAt: new Date(Date.now() - 7200000).toISOString(),
      lastActiveAt: new Date(Date.now() - 1800000).toISOString(),
    },
  ],
]);

const memberAdditions: MemberAdditionLog[] = [
  {
    id: "add-seed-2",
    chatId: -1001849201124,
    chatTitle: "Mumbai Tech & Startups",
    addedByUserId: 51234901,
    addedByName: "Rohan Verma",
    addedByUsername: "rohan_v",
    memberUserId: 88120342,
    memberName: "Kabir Singh",
    addedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: "add-seed-1",
    chatId: -1001849201124,
    chatTitle: "Mumbai Tech & Startups",
    addedByUserId: 51234901,
    addedByName: "Rohan Verma",
    addedByUsername: "rohan_v",
    memberUserId: 88120341,
    memberName: "Priya Nair",
    memberUsername: "priya_n",
    addedAt: new Date(Date.now() - 7200000).toISOString(),
  },
];

function memberKey(chatId: number, userId: number): string {
  return `${chatId}:${userId}`;
}

function formatUserLabel(name: string, username?: string): string {
  return username ? `${name} (@${username})` : name;
}

function upsertMemberActivity(params: {
  chatId: number;
  chatTitle: string;
  userId: number;
  name: string;
  username?: string;
  incrementMessage?: boolean;
}): MemberStat {
  const key = memberKey(params.chatId, params.userId);
  const existing = memberStats.get(key);
  const ts = nowIso();
  const updated: MemberStat = {
    userId: params.userId,
    name: params.name.trim() || existing?.name || `User ${params.userId}`,
    username: params.username ?? existing?.username,
    chatId: params.chatId,
    chatTitle: params.chatTitle.trim() || existing?.chatTitle || `Group ${params.chatId}`,
    messageCount: (existing?.messageCount ?? 0) + (params.incrementMessage ? 1 : 0),
    addedCount: existing?.addedCount ?? 0,
    addedMembers: existing?.addedMembers ?? [],
    addedByUserId: existing?.addedByUserId,
    addedByName: existing?.addedByName,
    addedByUsername: existing?.addedByUsername,
    joinedAt: existing?.joinedAt ?? ts,
    lastActiveAt: ts,
  };
  memberStats.set(key, updated);
  return updated;
}

function recordMemberJoin(params: {
  chatId: number;
  chatTitle: string;
  inviter?: { id: number; is_bot?: boolean; first_name?: string; username?: string };
  member: { id: number; is_bot?: boolean; first_name?: string; username?: string };
  isBotSelf?: boolean;
}) {
  const { chatId, chatTitle, inviter, member, isBotSelf } = params;
  const ts = nowIso();
  const memberName = member.first_name?.trim() || `User ${member.id}`;
  const isAddedBySomeoneElse = Boolean(inviter && !inviter.is_bot && inviter.id !== member.id);

  if (isAddedBySomeoneElse && inviter) {
    const inviterName = inviter.first_name?.trim() || `User ${inviter.id}`;
    const inviterStat = upsertMemberActivity({
      chatId,
      chatTitle,
      userId: inviter.id,
      name: inviterName,
      username: inviter.username,
      incrementMessage: false,
    });

    if (!isBotSelf) {
      const alreadyRecorded = inviterStat.addedMembers.some((m) => m.id === member.id);
      if (!alreadyRecorded) {
        inviterStat.addedCount += 1;
        inviterStat.addedMembers.unshift({
          id: member.id,
          name: memberName,
          username: member.username,
          addedAt: ts,
        });
        if (inviterStat.addedMembers.length > 50) {
          inviterStat.addedMembers.length = 50;
        }
      }
      memberStats.set(memberKey(chatId, inviter.id), inviterStat);
    }

    if (!isBotSelf && !member.is_bot) {
      const existingMember = memberStats.get(memberKey(chatId, member.id));
      memberStats.set(memberKey(chatId, member.id), {
        userId: member.id,
        name: memberName,
        username: member.username ?? existingMember?.username,
        chatId,
        chatTitle,
        messageCount: existingMember?.messageCount ?? 0,
        addedCount: existingMember?.addedCount ?? 0,
        addedMembers: existingMember?.addedMembers ?? [],
        addedByUserId: inviter.id,
        addedByName: inviterName,
        addedByUsername: inviter.username,
        joinedAt: existingMember?.joinedAt ?? ts,
        lastActiveAt: ts,
      });
    }

    memberAdditions.unshift({
      id: `add-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chatId,
      chatTitle,
      addedByUserId: inviter.id,
      addedByName: inviterName,
      addedByUsername: inviter.username,
      memberUserId: member.id,
      memberName: isBotSelf ? `${memberName} (Bot)` : memberName,
      memberUsername: member.username,
      isBotSelf,
      addedAt: ts,
    });
    if (memberAdditions.length > 200) {
      memberAdditions.length = 200;
    }
  } else if (!isBotSelf && !member.is_bot) {
    const existingMember = memberStats.get(memberKey(chatId, member.id));
    memberStats.set(memberKey(chatId, member.id), {
      userId: member.id,
      name: memberName,
      username: member.username ?? existingMember?.username,
      chatId,
      chatTitle,
      messageCount: existingMember?.messageCount ?? 0,
      addedCount: existingMember?.addedCount ?? 0,
      addedMembers: existingMember?.addedMembers ?? [],
      addedByUserId: existingMember?.addedByUserId,
      addedByName: existingMember?.addedByName ?? "Invite Link / Self Join",
      addedByUsername: existingMember?.addedByUsername,
      joinedAt: existingMember?.joinedAt ?? ts,
      lastActiveAt: ts,
    });
  }
}

function formatSingleMemberStatsText(stat: MemberStat): string {
  const lines = [
    `📊 Member Stats — ${formatUserLabel(stat.name, stat.username)}`,
    `🏷️ Group: ${stat.chatTitle}`,
    `💬 Messages: ${stat.messageCount}`,
    `👥 Members Added: ${stat.addedCount}`,
    `🙋 Kisne Add Kiya: ${
      stat.addedByName
        ? formatUserLabel(stat.addedByName, stat.addedByUsername)
        : "Record not available yet"
    }`,
  ];
  if (stat.addedMembers.length > 0) {
    const names = stat.addedMembers
      .slice(0, 10)
      .map((m) => formatUserLabel(m.name, m.username))
      .join(", ");
    lines.push(`✨ Kisko Add Kiya: ${names}${stat.addedMembers.length > 10 ? " ..." : ""}`);
  } else {
    lines.push("✨ Kisko Add Kiya: Abhi kisi ko add nahi kiya");
  }
  return lines.join("\n");
}

function formatGroupStatsText(
  chatId: number,
  chatTitle: string,
  lookupQuery?: string,
  repliedUser?: { id: number; first_name?: string; username?: string }
): string {
  const groupMembers = Array.from(memberStats.values()).filter((m) => m.chatId === chatId);

  if (repliedUser) {
    const existing = memberStats.get(memberKey(chatId, repliedUser.id));
    if (existing) return formatSingleMemberStatsText(existing);
    return `📊 ${formatUserLabel(repliedUser.first_name || "Member", repliedUser.username)} ka abhi koi activity ya member-add record nahi hai.`;
  }

  if (lookupQuery) {
    const clean = lookupQuery.trim().replace(/^@/, "").toLowerCase();
    const matched = groupMembers.find(
      (m) =>
        (m.username && m.username.toLowerCase() === clean) ||
        String(m.userId) === clean ||
        m.name.toLowerCase().includes(clean)
    );
    if (matched) return formatSingleMemberStatsText(matched);
    return `🔍 "${lookupQuery}" ka koi stats is group mein nahi mila.`;
  }

  const totalMsgs = groupMembers.reduce((sum, m) => sum + m.messageCount, 0);
  const totalAdds = groupMembers.reduce((sum, m) => sum + m.addedCount, 0);

  const topChatters = [...groupMembers]
    .sort((a, b) => b.messageCount - a.messageCount)
    .slice(0, 5);
  const topAdders = [...groupMembers]
    .filter((m) => m.addedCount > 0)
    .sort((a, b) => b.addedCount - a.addedCount)
    .slice(0, 5);
  const recentGroupAdds = memberAdditions.filter((a) => a.chatId === chatId).slice(0, 5);

  const lines = [
    `📊 Group Member Stats — ${chatTitle}`,
    `👥 Tracked Members: ${groupMembers.length} | 💬 Messages: ${totalMsgs} | ➕ Added: ${totalAdds}`,
  ];

  if (topAdders.length > 0) {
    lines.push("", "🏆 Top Member Adders (Kisne Kitne Add Kiye):");
    topAdders.forEach((m, idx) => {
      const addedList = m.addedMembers
        .slice(0, 3)
        .map((x) => x.name)
        .join(", ");
      lines.push(
        `${idx + 1}. ${formatUserLabel(m.name, m.username)} — ${m.addedCount} added${
          addedList ? ` (${addedList}${m.addedCount > 3 ? ", ..." : ""})` : ""
        }`
      );
    });
  } else {
    lines.push("", "🏆 Top Member Adders: Abhi koi naya member add nahi hua hai.");
  }

  if (topChatters.length > 0) {
    lines.push("", "💬 Top Active Members:");
    topChatters.forEach((m, idx) => {
      lines.push(`${idx + 1}. ${formatUserLabel(m.name, m.username)} — ${m.messageCount} msgs`);
    });
  }

  if (recentGroupAdds.length > 0) {
    lines.push("", "🔗 Recent Additions (Kaun Kisko Add Kiya):");
    recentGroupAdds.forEach((a) => {
      lines.push(
        `• ${formatUserLabel(a.addedByName, a.addedByUsername)} ➡️ ${formatUserLabel(
          a.memberName,
          a.memberUsername
        )}`
      );
    });
  }

  lines.push("", "💡 Tip: Kisi ke message par reply karke /stats likho ya /adds aur /mystats check karo.");
  return lines.join("\n");
}

function formatMyStatsText(userId: number, fallbackName: string, currentChatId?: number): string {
  const userRecords = Array.from(memberStats.values()).filter((m) => m.userId === userId);
  if (userRecords.length === 0) {
    return `📊 ${fallbackName}, abhi aapka kisi group mein stats record nahi hua hai. Group mein message karo ya members add karo! 💕`;
  }

  if (currentChatId !== undefined) {
    const current = userRecords.find((r) => r.chatId === currentChatId);
    if (current) {
      return formatSingleMemberStatsText(current);
    }
  }

  const totalMsgs = userRecords.reduce((s, r) => s + r.messageCount, 0);
  const totalAdds = userRecords.reduce((s, r) => s + r.addedCount, 0);
  const lines = [
    `📊 Aapke Stats — ${userRecords[0].name}`,
    `🏷️ Active Groups: ${userRecords.length} | 💬 Total Messages: ${totalMsgs} | 👥 Total Added: ${totalAdds}`,
  ];
  userRecords.slice(0, 6).forEach((r) => {
    const addedBy = r.addedByName ? ` | Added by: ${r.addedByName}` : "";
    const addedWho =
      r.addedMembers.length > 0
        ? ` | Added: ${r.addedMembers
            .slice(0, 3)
            .map((m) => m.name)
            .join(", ")}`
        : "";
    lines.push(`• ${r.chatTitle}: ${r.messageCount} msgs, ${r.addedCount} added${addedBy}${addedWho}`);
  });
  return lines.join("\n");
}

function formatAddsHistoryText(chatId?: number, chatTitle?: string, filterUserId?: number): string {
  let list = memberAdditions;
  if (chatId !== undefined) {
    list = list.filter((a) => a.chatId === chatId);
  }
  if (filterUserId !== undefined) {
    list = list.filter(
      (a) => a.addedByUserId === filterUserId || a.memberUserId === filterUserId
    );
  }
  const heading = chatTitle
    ? `🔗 Group Additions — ${chatTitle}`
    : "🔗 Group Additions (Kaun Kisko Kis Group Pe Add Kiya)";
  if (list.length === 0) {
    return `${heading}\nAbhi tak koi member addition record nahi hua hai.`;
  }
  const lines = [heading];
  list.slice(0, 15).forEach((a, idx) => {
    const groupPart = chatId !== undefined ? "" : ` [${a.chatTitle}]`;
    lines.push(
      `${idx + 1}. ${formatUserLabel(a.addedByName, a.addedByUsername)} ➡️ ${formatUserLabel(
        a.memberName,
        a.memberUsername
      )}${groupPart}`
    );
  });
  return lines.join("\n");
}

function formatAdminAllStatsText(): string {
  const chats = Array.from(trackedChats.values());
  const groups = chats.filter((c) => c.type !== "private");
  const privates = chats.filter((c) => c.type === "private");
  const allMembers = Array.from(memberStats.values());
  const topAdders = [...allMembers]
    .filter((m) => m.addedCount > 0)
    .sort((a, b) => b.addedCount - a.addedCount)
    .slice(0, 8);

  const lines = [
    "📊 Overall Bot & Member Stats (Admin)",
    `👥 Tracked Groups: ${groups.length} | 👤 Private Users: ${privates.length}`,
    `🧑‍🤝‍🧑 Tracked Group Members: ${allMembers.length} | 🔗 Recorded Additions: ${memberAdditions.length}`,
  ];

  if (topAdders.length > 0) {
    lines.push("", "🏆 Top Member Adders Across Groups:");
    topAdders.forEach((m, idx) => {
      lines.push(
        `${idx + 1}. ${formatUserLabel(m.name, m.username)} — ${m.addedCount} added in "${m.chatTitle}"`
      );
    });
  }

  if (memberAdditions.length > 0) {
    lines.push("", "🔗 Latest Additions (Kaun Kisko Kis Group Pe Add Kiya):");
    memberAdditions.slice(0, 8).forEach((a) => {
      lines.push(
        `• ${formatUserLabel(a.addedByName, a.addedByUsername)} ➡️ ${formatUserLabel(
          a.memberName,
          a.memberUsername
        )} (${a.chatTitle})`
      );
    });
  }

  lines.push("", "💡 /adds likh kar poori list dekh sakte ho.");
  return lines.join("\n");
}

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
  "Aww, itni pyari baatein kar rahe ho aur signal thoda nakhre dikha raha hai… phir se likho na jaan! 💫❤️",
  "Ek pal ke liye dhyan bhatak gaya tha tumhari smile mein, phir se bolo kya keh rahe the? 😉✨",
  "Chalo ek kaam karo, thodi der mein phir ping karo — main yahin tumhara intezaar kar rahi hoon! 💖",
];

let lastFallbackIndex = -1;
function pickTelegramFallback(): string {
  let idx = Math.floor(Math.random() * IN_CHARACTER_FALLBACKS.length);
  if (idx === lastFallbackIndex && IN_CHARACTER_FALLBACKS.length > 1) {
    idx = (idx + 1) % IN_CHARACTER_FALLBACKS.length;
  }
  lastFallbackIndex = idx;
  return IN_CHARACTER_FALLBACKS[idx];
}

let hydrogenQuotaExhaustedUntil = 0;

function cleanShortBotText(raw: string, maxLines = 2): string {
  const withoutPreamble = raw
    .replace(/^(here\s+is|here's|sure,?\s*here|okay,?\s*here|try\s+this|option\s*\d*)[^\n]*?:\s*\n*/i, "")
    .replace(/\*\*/g, "")
    .trim();

  const lines = withoutPreamble
    .split(/\r?\n/)
    .map((line) => line.replace(/^["'`]+|["'`]+$/g, "").trim())
    .filter(Boolean);

  if (lines.length === 0) return "";
  if (lines.length === 1 && lines[0].length > 170) {
    const sentences = lines[0].split(/(?<=[.!?।])\s+/).filter(Boolean);
    if (sentences.length > 2) {
      return sentences.slice(0, 2).join(" ");
    }
  }
  if (lines.length <= maxLines) {
    return lines.join("\n");
  }
  return lines.slice(0, maxLines).join("\n");
}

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
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayBeforeMs: 500 },
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayBeforeMs: 1100 },
  ];

  if (Date.now() > hydrogenQuotaExhaustedUntil) {
    attempts.push({
      model: "gemini-4-hydrogen",
      thinkingLevel: ThinkingLevel.LOW,
      delayBeforeMs: 300,
    });
  }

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
        text = cleanShortBotText(response.text || "", 2);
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
      return pickTelegramFallback();
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      const shortMsg = errMsg.length > 220 ? `${errMsg.slice(0, 220)}...` : errMsg;
      console.warn(`[Gemini] Attempt ${i + 1} (${model}) failed: ${shortMsg}`);
      if (/API_KEY|401|403|FAILED_PRECONDITION|location is not supported/i.test(errMsg)) {
        break;
      }
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(errMsg)) {
        if (model === "gemini-4-hydrogen") {
          hydrogenQuotaExhaustedUntil = Date.now() + 30 * 60 * 1000;
          break;
        }
        // Skip remaining retries on the same model if it is rate-limited
        while (i + 1 < attempts.length && attempts[i + 1].model === model) {
          i += 1;
        }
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
        "Output ONLY 2 short poetic romantic Hinglish lines (maximum 2 lines total, 1-2 emojis) for a Telegram group. " +
        "Do NOT include any intro like 'Here is...', do NOT use quotes, and do NOT use ** markdown.",
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.MINIMAL,
        },
      },
    });
    const text = cleanShortBotText(response.text || "", 2);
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

async function safeTelegramSendMessage(payload: Record<string, unknown>) {
  try {
    return await telegramApi("sendMessage", payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      payload.reply_to_message_id &&
      /message to (be replied|reply) not found|MESSAGE_ID_INVALID/i.test(msg)
    ) {
      const withoutReply = { ...payload };
      delete withoutReply.reply_to_message_id;
      return await telegramApi("sendMessage", withoutReply).catch((retryErr) => {
        console.warn(
          "[Telegram] Send skipped after target message deleted:",
          retryErr instanceof Error ? retryErr.message : retryErr
        );
        return null;
      });
    }
    throw err;
  }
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
    date?: number;
    text?: string;
    from?: { id: number; is_bot?: boolean; first_name?: string; username?: string };
    chat: {
      id: number;
      type: "private" | "group" | "supergroup" | "channel";
      title?: string;
      first_name?: string;
      username?: string;
    };
    reply_to_message?: {
      from?: { id: number; is_bot?: boolean; first_name?: string; username?: string };
    };
    new_chat_members?: Array<{
      id: number;
      is_bot?: boolean;
      first_name?: string;
      username?: string;
    }>;
  };
}

let pollingOffset = 0;
let telegramBotId: number | null = null;
let isPollingLoopActive = false;
let isStartingPolling = false;
let pollingStartedAtSec = Math.floor(Date.now() / 1000);
let pollingAbortController: AbortController | null = null;
const processedUpdateIds = new Set<number>();
const processedMessageKeys = new Set<string>();
const inFlightGroupUserReplies = new Set<string>();
const recentGroupUserReplyAt = new Map<string, number>();

function markMessageProcessed(updateId: number, chatId: number, messageId: number): boolean {
  const key = `${chatId}:${messageId}`;
  if (processedUpdateIds.has(updateId) || processedMessageKeys.has(key)) {
    return false;
  }
  processedUpdateIds.add(updateId);
  processedMessageKeys.add(key);
  if (processedUpdateIds.size > 1500) {
    const oldestUpd = processedUpdateIds.values().next().value;
    if (oldestUpd !== undefined) processedUpdateIds.delete(oldestUpd);
  }
  if (processedMessageKeys.size > 1500) {
    const oldest = processedMessageKeys.values().next().value;
    if (oldest) processedMessageKeys.delete(oldest);
  }
  return true;
}

function getPrivateAddToGroupPayload(botUsername: string) {
  return {
    text:
      "Namaste jaan! Main Simran hoon, ek All-Language Romantic Group Bot 💕\n" +
      "Main sirf groups mein baat karti hoon — neeche button se mujhe apne group mein add karo, phir wahan baatein karte hain! ✨",
    inlineButton: {
      label: "➕ Add to Your Group",
      url: `https://t.me/${botUsername}?startgroup=true`,
    },
  };
}

async function handleTelegramUpdate(update: TelegramUpdate) {
  const msg = update.message;
  if (!msg) return;

  const chat = msg.chat;
  const from = msg.from;

  if (!markMessageProcessed(update.update_id, chat.id, msg.message_id)) {
    return;
  }

  // Skip stale backlog messages from before this container booted (>15s old) so restarts never double-reply
  if (msg.date && msg.date < pollingStartedAtSec - 15) {
    return;
  }

  if (msg.new_chat_members && (chat.type === "group" || chat.type === "supergroup")) {
    const groupTitle = chat.title || `Group ${chat.id}`;
    upsertTrackedChat({
      id: chat.id,
      type: chat.type,
      title: groupTitle,
      source: "telegram",
    });

    for (const member of msg.new_chat_members) {
      const isBotSelf = Boolean(telegramBotId && member.id === telegramBotId);
      recordMemberJoin({
        chatId: chat.id,
        chatTitle: groupTitle,
        inviter: from,
        member,
        isBotSelf,
      });

      if (isBotSelf) {
        await safeTelegramSendMessage({
          chat_id: chat.id,
          text:
            "Namaste sabko! Main is group ke admin ki ex hu 😉 Kuch bhi bolo, abhi admin offline hai — baaki main dekh lungi! ✨",
          reply_to_message_id: msg.message_id,
        });
      } else if (!member.is_bot) {
        await safeTelegramSendMessage({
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
    const promptPayload = getPrivateAddToGroupPayload(uname);
    await telegramApi("sendMessage", {
      chat_id: chat.id,
      text: promptPayload.text,
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: promptPayload.inlineButton.label,
              url: promptPayload.inlineButton.url,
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

  if (/^\/stats(@\w+)?(\s|$)/i.test(text)) {
    const queryArg = text.replace(/^\/stats(@\w+)?\s*/i, "").trim();
    if (chat.type === "group" || chat.type === "supergroup") {
      const groupTitle = chat.title || `Group ${chat.id}`;
      upsertTrackedChat({
        id: chat.id,
        type: chat.type,
        title: groupTitle,
        source: "telegram",
      });
      const statsText = formatGroupStatsText(
        chat.id,
        groupTitle,
        queryArg || undefined,
        msg.reply_to_message?.from
      );
      await safeTelegramSendMessage({
        chat_id: chat.id,
        text: statsText,
        reply_to_message_id: msg.message_id,
      });
      return;
    }

    if (chat.type === "private") {
      if (from && ADMIN_ID && from.id === ADMIN_ID) {
        await safeTelegramSendMessage({
          chat_id: chat.id,
          text: formatAdminAllStatsText(),
        });
      } else {
        const myText = formatMyStatsText(from?.id ?? chat.id, from?.first_name || "Dost");
        const uname = telegramBotUsername || simulatorBotUsername;
        const promptPayload = getPrivateAddToGroupPayload(uname);
        await safeTelegramSendMessage({
          chat_id: chat.id,
          text: myText,
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: promptPayload.inlineButton.label,
                  url: promptPayload.inlineButton.url,
                },
              ],
            ],
          },
        });
      }
      return;
    }
  }

  if (/^\/mystats(@\w+)?(\s|$)/i.test(text)) {
    if (from) {
      const myText = formatMyStatsText(
        from.id,
        from.first_name || "Dost",
        chat.type === "group" || chat.type === "supergroup" ? chat.id : undefined
      );
      await safeTelegramSendMessage({
        chat_id: chat.id,
        text: myText,
        reply_to_message_id: msg.message_id,
      });
    }
    return;
  }

  if (/^\/(adds|invites)(@\w+)?(\s|$)/i.test(text)) {
    if (chat.type === "group" || chat.type === "supergroup") {
      const addsText = formatAddsHistoryText(chat.id, chat.title || `Group ${chat.id}`);
      await safeTelegramSendMessage({
        chat_id: chat.id,
        text: addsText,
        reply_to_message_id: msg.message_id,
      });
    } else if (chat.type === "private") {
      const isAdminUser = Boolean(from && ADMIN_ID && from.id === ADMIN_ID);
      const addsText = formatAddsHistoryText(
        undefined,
        undefined,
        isAdminUser ? undefined : from?.id
      );
      await safeTelegramSendMessage({
        chat_id: chat.id,
        text: addsText,
      });
    }
    return;
  }

  if (text.startsWith("/") || from?.is_bot) {
    return;
  }

  if (chat.type === "private") {
    if (from) {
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
    const uname = telegramBotUsername || simulatorBotUsername;
    const promptPayload = getPrivateAddToGroupPayload(uname);
    await safeTelegramSendMessage({
      chat_id: chat.id,
      text: promptPayload.text,
      reply_to_message_id: msg.message_id,
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: promptPayload.inlineButton.label,
              url: promptPayload.inlineButton.url,
            },
          ],
        ],
      },
    });
    return;
  }

  if (chat.type === "group" || chat.type === "supergroup") {
    const groupTitle = chat.title || `Group ${chat.id}`;
    upsertTrackedChat({
      id: chat.id,
      type: chat.type,
      title: groupTitle,
      source: "telegram",
      incrementMessage: true,
      lastLanguage: inferDisplayLanguage(text),
    });
    if (from) {
      upsertMemberActivity({
        chatId: chat.id,
        chatTitle: groupTitle,
        userId: from.id,
        name: from.first_name || `User ${from.id}`,
        username: from.username,
        incrementMessage: true,
      });
    }
  } else {
    return;
  }

  const userReplyKey = from ? `${chat.id}:${from.id}` : `${chat.id}:anon`;
  const lastReplyAt = recentGroupUserReplyAt.get(userReplyKey) ?? 0;
  if (inFlightGroupUserReplies.has(userReplyKey) || Date.now() - lastReplyAt < 2000) {
    return;
  }
  inFlightGroupUserReplies.add(userReplyKey);

  try {
    void telegramApi("sendChatAction", {
      chat_id: chat.id,
      action: "typing",
    }).catch(() => {});

    let replyText = "";
    try {
      replyText = await generateWithRetry(text, chat.id, from?.first_name);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(
        "[Telegram] Reply fallback used:",
        errMsg.length > 220 ? `${errMsg.slice(0, 220)}...` : errMsg
      );
      replyText = pickTelegramFallback();
    }

    if (replyText) {
      await safeTelegramSendMessage({
        chat_id: chat.id,
        text: replyText,
        reply_to_message_id: msg.message_id,
      });
      recentGroupUserReplyAt.set(userReplyKey, Date.now());
    }
  } finally {
    inFlightGroupUserReplies.delete(userReplyKey);
  }
}

async function startTelegramPollingIfConfigured(manualStart = false) {
  if (!BOT_TOKEN || isPollingLoopActive || isStartingPolling) return;
  isStartingPolling = true;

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

    pollingStartedAtSec = Math.floor(Date.now() / 1000);
    telegramConnected = true;
    telegramConflict = false;
    telegramConflictMessage = null;
    isPollingLoopActive = true;

    const pollLoop = async () => {
      let consecutiveConflicts = 0;
      while (telegramConnected) {
        pollingAbortController = new AbortController();
        const requestSignal =
          typeof AbortSignal.any === "function"
            ? AbortSignal.any([pollingAbortController.signal, AbortSignal.timeout(30000)])
            : pollingAbortController.signal;
        try {
          const updates = (await telegramApi(
            "getUpdates",
            {
              offset: pollingOffset,
              timeout: 20,
              allowed_updates: ["message"],
            },
            requestSignal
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
            if (!telegramConnected) {
              break;
            }
            continue;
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
          await new Promise((r) => setTimeout(r, 1500));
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
  } finally {
    isStartingPolling = false;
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
      romanticIntervalMinutes = Math.min(1440, Math.max(1, Math.trunc(body.romanticIntervalMinutes)));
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
    romanticIntervalMinutes = 120;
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

  app.get("/api/stats/members", (req: Request, res: Response) => {
    const rawChatId = req.query.chatId;
    const filterChatId =
      typeof rawChatId === "string" && rawChatId.trim() !== "" ? Number(rawChatId) : undefined;

    let members = Array.from(memberStats.values());
    let additions = memberAdditions;

    if (filterChatId !== undefined && Number.isFinite(filterChatId)) {
      members = members.filter((m) => m.chatId === filterChatId);
      additions = additions.filter((a) => a.chatId === filterChatId);
    }

    members.sort((a, b) => {
      if (b.addedCount !== a.addedCount) return b.addedCount - a.addedCount;
      return b.messageCount - a.messageCount;
    });

    res.json({ members, additions });
  });

  app.post("/api/bot/welcome", (req: Request, res: Response) => {
    const body = req.body as {
      chatId?: unknown;
      chatType?: unknown;
      chatTitle?: unknown;
      memberName?: unknown;
      addedByName?: unknown;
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
    const addedByName =
      typeof body.addedByName === "string" && body.addedByName.trim()
        ? body.addedByName.trim().slice(0, 60)
        : "Rohan Verma";

    const chat = upsertTrackedChat({
      id: chatId,
      type: chatType,
      title: chatTitle,
      source: "simulator",
      incrementMessage: true,
      lastLanguage: "Hinglish",
    });

    if (chatType !== "private") {
      const inviterId = addedByName === "Rohan Verma" ? 51234901 : 999001;
      const memberId = Math.floor(80000000 + Math.random() * 19000000);
      recordMemberJoin({
        chatId,
        chatTitle,
        inviter: { id: inviterId, first_name: addedByName },
        member: { id: memberId, first_name: memberName },
      });
    }

    res.json({
      ok: true,
      chat,
      memberName,
      addedByName,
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
      const promptPayload = getPrivateAddToGroupPayload(activeBotUsername);
      res.json({
        ok: true,
        action: "start",
        chat,
        detectedLanguage: "Hinglish",
        replyText: promptPayload.text,
        inlineButton: promptPayload.inlineButton,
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

    if (/^\/stats(@\w+)?(\s|$)/i.test(text)) {
      const queryArg = text.replace(/^\/stats(@\w+)?\s*/i, "").trim();
      const replyText =
        chatType === "private"
          ? Boolean(body.isAdmin)
            ? formatAdminAllStatsText()
            : formatMyStatsText(chatId, chatTitle)
          : formatGroupStatsText(chatId, chatTitle, queryArg || undefined);
      res.json({
        ok: true,
        action: "stats",
        detectedLanguage: "Member Stats",
        replyText,
      });
      return;
    }

    if (/^\/mystats(@\w+)?(\s|$)/i.test(text)) {
      const senderId = chatType === "private" ? chatId : Boolean(body.isAdmin) ? 999001 : 51234901;
      const senderLabel =
        typeof body.senderName === "string" && body.senderName.trim()
          ? body.senderName.trim()
          : Boolean(body.isAdmin)
            ? "Admin User"
            : "Rohan Verma";
      res.json({
        ok: true,
        action: "mystats",
        detectedLanguage: "Member Stats",
        replyText: formatMyStatsText(
          senderId,
          senderLabel,
          chatType === "private" ? undefined : chatId
        ),
      });
      return;
    }

    if (/^\/(adds|invites)(@\w+)?(\s|$)/i.test(text)) {
      const replyText =
        chatType === "private"
          ? formatAddsHistoryText(undefined, undefined, Boolean(body.isAdmin) ? undefined : chatId)
          : formatAddsHistoryText(chatId, chatTitle);
      res.json({
        ok: true,
        action: "adds",
        detectedLanguage: "Group Additions",
        replyText,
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

    if (chatType === "private") {
      const promptPayload = getPrivateAddToGroupPayload(activeBotUsername);
      res.json({
        ok: true,
        action: "private_add_group",
        chat,
        detectedLanguage: "Hinglish · Add to Group Prompt",
        replyText: promptPayload.text,
        inlineButton: promptPayload.inlineButton,
      });
      return;
    }

    const simSenderId = Boolean(body.isAdmin) ? 999001 : 51234901;
    const simSenderName =
      typeof body.senderName === "string" && body.senderName.trim()
        ? body.senderName.trim()
        : Boolean(body.isAdmin)
          ? "Admin User"
          : "Group Member";
    upsertMemberActivity({
      chatId,
      chatTitle,
      userId: simSenderId,
      name: simSenderName,
      incrementMessage: true,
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
        fallbackReply: pickTelegramFallback(),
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
    if (BOT_TOKEN && pollingOffset > 0) {
      void telegramApi("getUpdates", { offset: pollingOffset, timeout: 0 }).catch(() => {});
    }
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
