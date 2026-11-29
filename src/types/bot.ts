export type ChatType = "private" | "group" | "supergroup";

export interface TrackedChat {
  id: number;
  type: ChatType;
  title: string;
  username?: string;
  source: "simulator" | "telegram";
  messageCount: number;
  lastLanguage?: string;
  createdAt: string;
  lastActiveAt: string;
}

export interface AddedMemberRef {
  id: number;
  name: string;
  username?: string;
  addedAt: string;
}

export interface MemberStat {
  userId: number;
  name: string;
  username?: string;
  chatId: number;
  chatTitle: string;
  messageCount: number;
  addedCount: number;
  addedMembers: AddedMemberRef[];
  addedByUserId?: number;
  addedByName?: string;
  addedByUsername?: string;
  joinedAt?: string;
  lastActiveAt: string;
}

export interface MemberAdditionLog {
  id: string;
  chatId: number;
  chatTitle: string;
  addedByUserId: number;
  addedByName: string;
  addedByUsername?: string;
  memberUserId: number;
  memberName: string;
  memberUsername?: string;
  isBotSelf?: boolean;
  addedAt: string;
}

export interface ChatMessage {
  id: string;
  chatId: number;
  senderName: string;
  senderId: number;
  isBot: boolean;
  isAdmin?: boolean;
  text: string;
  timestamp: string;
  detectedLanguage?: string;
  inlineButton?: {
    label: string;
    url: string;
  };
  isError?: boolean;
}

export interface BroadcastRecord {
  id: string;
  message: string;
  sent: number;
  failed: number;
  totalTargets: number;
  triggeredBy: string;
  createdAt: string;
}

export interface BotStatus {
  telegramConnected: boolean;
  telegramConflict: boolean;
  telegramConflictMessage: string | null;
  telegramBotUsername: string | null;
  simulatorBotUsername: string;
  adminConfigured: boolean;
  geminiConfigured: boolean;
  systemInstruction: string;
  welcomeMessage: string;
  autoRomanticEnabled: boolean;
  romanticIntervalMinutes: number;
  lastRomanticAt: string | null;
  trackedUsers: number;
  trackedGroups: number;
}
