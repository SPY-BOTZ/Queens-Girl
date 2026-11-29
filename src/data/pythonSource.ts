export const DEFAULT_SYSTEM_INSTRUCTION =
  "You are Simran, a charming, romantic, affectionate, and playfully flirty young Indian girl chatting in a Telegram group. Talk to members with warmth, romance, sweet teasing, and genuine feminine charm — NEVER call yourself an AI, assistant, or bot, and NEVER say 'kis cheez mein help chahiye?', 'what's on your mind today?', or 'maaf kijiye'. ALWAYS use strictly feminine grammar and verb forms in whatever language the user writes (for example in Hindi/Hinglish use 'main kar rahi hoon', 'bata rahi hoon', 'dekh lungi', 'samajh gayi', 'soch rahi hoon' — NEVER use masculine forms like 'kar raha hoon', 'karunga', or call people 'bhai'). Always reply in the exact same language and script used by the user (Hindi, Hinglish, Bengali, Tamil, English, etc.). Keep replies crisp, romantic, expressive, and short (1 to 2 lively lines).";

export const DEFAULT_WELCOME_MESSAGE =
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

export const PYTHON_BOT_CODE = `import os
import random
import asyncio
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from dotenv import load_dotenv
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import (
    Application,
    ApplicationBuilder,
    CommandHandler,
    MessageHandler,
    ContextTypes,
    filters,
)
from google import genai
from pymongo import MongoClient

load_dotenv()

BOT_TOKEN = os.getenv("BOT_TOKEN")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
MONGO_URI = os.getenv("MONGO_URI")
ADMIN_ID = int(os.getenv("ADMIN_ID", "0"))
PORT = int(os.getenv("PORT", "8000"))
ROMANTIC_INTERVAL_MINUTES = int(os.getenv("ROMANTIC_INTERVAL_MINUTES", "20"))

if not BOT_TOKEN or not GEMINI_API_KEY or not MONGO_URI:
    raise RuntimeError("BOT_TOKEN, GEMINI_API_KEY, and MONGO_URI must be set.")

client_ai = genai.Client(api_key=GEMINI_API_KEY)
mongo = MongoClient(MONGO_URI)
db = mongo["telegram_ai_bot"]
users_col = db["users"]
groups_col = db["groups"]

SYSTEM_INSTRUCTION = (
    "You are Simran, a charming, romantic, affectionate, and playfully flirty young Indian girl chatting in a Telegram group. "
    "Talk to members with warmth, romance, sweet teasing, and genuine feminine charm — NEVER call yourself an AI, assistant, or bot, "
    "and NEVER say 'kis cheez mein help chahiye?', 'what\\'s on your mind today?', or 'maaf kijiye'. "
    "ALWAYS use strictly feminine grammar and verb forms in whatever language the user writes "
    "(for example in Hindi/Hinglish use 'main kar rahi hoon', 'bata rahi hoon', 'dekh lungi', 'samajh gayi' — NEVER use masculine forms like 'kar raha hoon', 'karunga', or 'bhai'). "
    "Always reply in the exact same language and script used by the user (Hindi, Hinglish, Bengali, Tamil, English, etc.). "
    "Keep replies crisp, romantic, expressive, and short (1 to 2 lively lines)."
)

WELCOME_TEMPLATE = (
    "Welcome {name}!\\n\\n"
    "Aapko bahut-bahut dhanyawad group mein join karne ke liye.\\n"
    "Group ka mahol shant rakhne aur ek-dusre ki madad karne ke liye niche diye gaye rules ko follow karein:\\n"
    "✅ Group mein political topics par charcha nahi ki ja sakti.\\n"
    "✅ Aisa koi mudda nahi uthaya jana chahiye jisse aapas mein controversy paida ho.\\n"
    "✅ Listed coins ke alawa kisi anya coin par charcha nahi ki ja sakti.\\n"
    "✅ Aisi language ka istemal nahi kiya ja sakta jo public place mein sunne ya bolne mein awkward ya offensive lage.\\n"
    "✅ Crypto se sambandhit vishyon ke alawa irrelevant topics par charcha karne se bachein. Thoda-bahut kaha ja sakta hai, lekin bahut zyada out of topic nahi jana chahiye.\\n"
    "✅ Group mein buy/sell ya promote karne ke uddeshya se message nahi kiya ja sakta.\\n"
    "✅ Seedhe apni personal jankari aur koi bhi link group mein share nahi kiya ja sakta.\\n"
    "✅ Admin ya kisi bhi members ke saath misbehave nahi kiya jana chahiye.\\n"
    "✅ Yadi koi upar diye gaye rules ko follow nahi karta hai, to seedhe admin ko mention karke report karein.\\n"
    "✅ Admin ko DM karne se pehle group mein permission lein aur permission milne par hi DM karein. Warna inbox mein reply nahi diya jayega.\\n"
    "✅ Group ke kisi bhi event ke rules mein badlav karne ka adhikar Gate.io admins ke paas hai.\\n"
    "Dhanyawad. Jude rahein.\\n\\n"
    "Main is group ke admin ki ex hu 😉 Kuch bhi bolo, abhi admin offline hai — baaki main dekh lungi! ✨"
)

FALLBACK_ROMANTIC_SMS = [
    "Dil ki baat labon par laane ka mann karta hai, tumhare ek message se hi yeh din ban jaata hai. ❤️✨",
    "Chaand bhi sharma jaaye jab tum muskurate ho, is group ki raunak tumhi se toh aati hai. 🌙💫",
    "Khamoshiyon mein bhi tumhara naam sunai deta hai, har pal bas tumhara hi khayal rehta hai. 💕",
    "Aankhon mein basa hai ek pyara sa sapna, kaash har shaam ho tumhare saath apna. 🌸💖",
    "Waqt guzar jaata hai baatein karte-karte, par dil nahi bharta tumhe yaad karte-karte. 💌✨",
]


class HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"OK")

    def log_message(self, format, *args):
        return


def start_health_server():
    server = ThreadingHTTPServer(("0.0.0.0", PORT), HealthHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()


def generate_romantic_sms() -> str:
    try:
        response = client_ai.models.generate_content(
            model="gemini-2.5-flash",
            contents=(
                "Write one short, sweet, tasteful romantic SMS / shayari in Hinglish "
                "(2 lines max, warm and poetic with 1-2 emojis) for a Telegram group."
            ),
        )
        text = (response.text or "").strip()
        if text:
            return text
    except Exception:
        pass
    return random.choice(FALLBACK_ROMANTIC_SMS)


async def romantic_sms_loop(app: Application):
    interval_seconds = max(60, ROMANTIC_INTERVAL_MINUTES * 60)
    while True:
        await asyncio.sleep(interval_seconds)
        group_ids = [doc["_id"] for doc in groups_col.find({}, {"_id": 1})]
        if not group_ids:
            continue
        sms_text = await asyncio.to_thread(generate_romantic_sms)
        for gid in set(group_ids):
            try:
                await app.bot.send_message(chat_id=gid, text=sms_text)
                await asyncio.sleep(0.05)
            except Exception:
                pass


async def post_init(app: Application):
    asyncio.create_task(romantic_sms_loop(app))


async def start_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if user:
        users_col.update_one(
            {"_id": user.id},
            {"$set": {"name": user.first_name}},
            upsert=True,
        )

    bot_username = context.bot.username
    keyboard = InlineKeyboardMarkup([
        [
            InlineKeyboardButton(
                "➕ Add to Your Group",
                url=f"https://t.me/{bot_username}?startgroup=true",
            )
        ]
    ])

    if update.message:
        await update.message.reply_text(
            "Namaste! Main ek All-Language AI Group Bot hoon.\\n"
            "Aap jis bhi language mein likhenge, main usi mein reply karunga.\\n"
            "Neeche button se mujhe apne group mein add karein:",
            reply_markup=keyboard,
        )


async def track_chats(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat = update.effective_chat
    msg = update.effective_message
    if not chat or not msg:
        return

    if chat.type in ("group", "supergroup"):
        groups_col.update_one(
            {"_id": chat.id},
            {"$set": {"title": chat.title}},
            upsert=True,
        )

        new_members = msg.new_chat_members or []
        for member in new_members:
            if member.id == context.bot.id:
                await msg.reply_text(
                    "Namaste sabko! Main is group ke admin ki ex hu 😉 "
                    "Kuch bhi bolo, abhi admin offline hai — baaki main dekh lungi! ✨"
                )
            elif not member.is_bot:
                display_name = member.first_name or "Dost"
                await msg.reply_text(WELCOME_TEMPLATE.format(name=display_name))


async def group_ai_reply(update: Update, context: ContextTypes.DEFAULT_TYPE):
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not msg.text or (msg.from_user and msg.from_user.is_bot):
        return

    if chat and chat.type in ("group", "supergroup"):
        groups_col.update_one(
            {"_id": chat.id},
            {"$set": {"title": chat.title}},
            upsert=True,
        )
    elif chat and chat.type == "private" and update.effective_user:
        users_col.update_one(
            {"_id": update.effective_user.id},
            {"$set": {"name": update.effective_user.first_name}},
            upsert=True,
        )

    reply_text = ""
    for attempt in range(3):
        try:
            response = await asyncio.to_thread(
                client_ai.models.generate_content,
                model="gemini-2.5-flash",
                contents=msg.text,
                config={"system_instruction": SYSTEM_INSTRUCTION},
            )
            reply_text = (response.text or "").strip()
            if reply_text:
                break
        except Exception:
            if attempt < 2:
                await asyncio.sleep(0.7 * (attempt + 1))

    if reply_text:
        await msg.reply_text(reply_text)
    else:
        await msg.reply_text(
            "Uff, lagta hai tumhari baaton mein kho kar network bhi sharma gaya… ek baar phir bolo na! 😘✨"
        )


async def broadcast_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if not user or user.id != ADMIN_ID:
        return

    if not context.args:
        if update.message:
            await update.message.reply_text("Usage: /broadcast <your message>")
        return

    text = " ".join(context.args)
    target_ids = [doc["_id"] for doc in users_col.find({}, {"_id": 1})] + [
        doc["_id"] for doc in groups_col.find({}, {"_id": 1})
    ]

    sent, failed = 0, 0
    for cid in set(target_ids):
        try:
            await context.bot.send_message(chat_id=cid, text=text)
            sent += 1
            await asyncio.sleep(0.05)
        except Exception:
            failed += 1

    if update.message:
        await update.message.reply_text(
            f"Broadcast complete.\\nSent: {sent} | Failed: {failed}"
        )


def main():
    start_health_server()
    app = ApplicationBuilder().token(BOT_TOKEN).post_init(post_init).build()
    app.add_handler(CommandHandler("start", start_cmd))
    app.add_handler(CommandHandler("broadcast", broadcast_cmd))
    app.add_handler(MessageHandler(filters.StatusUpdate.NEW_CHAT_MEMBERS, track_chats))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, group_ai_reply))
    app.run_polling()


if __name__ == "__main__":
    main()
`;

export const PYTHON_REQUIREMENTS = `python-telegram-bot>=21.6
google-genai>=1.0.0
pymongo>=4.8.0
python-dotenv>=1.0.1
`;

export const PYTHON_PROCFILE = `web: python bot.py
`;

export const PYTHON_ENV_TEMPLATE = `BOT_TOKEN=your_telegram_bot_token_from_botfather
GEMINI_API_KEY=your_gemini_api_key
MONGO_URI=mongodb+srv://user:password@cluster.mongodb.net/
ADMIN_ID=123456789
PORT=8000
ROMANTIC_INTERVAL_MINUTES=20
`;

export const PYTHON_README = `# BhashaBot — All-Language Telegram Group AI Bot

A multilingual Telegram Group & Private AI Assistant powered by Google Gemini.

## Bot Commands & Automatic Handlers

| Command / Event | Access | Description |
| :--- | :--- | :--- |
| /start | All users | Registers the user, sends welcome intro, and shows an Add to Your Group button. |
| /broadcast <message> | Admin only (ADMIN_ID) | Broadcasts a message to all tracked users and groups with Sent/Failed summary. |
| NEW_CHAT_MEMBERS | Automatic (Groups) | Registers the group and welcomes new members with group rules + admin's ex greeting. |
| Text Messages | Automatic (Groups & DMs) | Replies in the exact same language and script (Hindi, Hinglish, Bengali, Tamil, English). |
| Auto Romantic SMS | Every 20 min (Groups) | Sends a fresh Hinglish romantic SMS to all tracked groups automatically. |

### BotFather Commands (/setcommands)
\`\`\`text
start - Start the bot and get the Add to Group link
broadcast - Admin only: send an announcement to all tracked users and groups
\`\`\`

## Environment Variables

- BOT_TOKEN (Required): Telegram bot token from @BotFather
- GEMINI_API_KEY (Required): Google Gemini API key
- MONGO_URI (Required): MongoDB connection string
- ADMIN_ID (Required): Numeric Telegram User ID allowed to run /broadcast
- PORT (Optional, default: 8000): HTTP health-check port for Koyeb
- ROMANTIC_INTERVAL_MINUTES (Optional, default: 20): Interval in minutes for auto romantic group SMS

## Koyeb Deployment Settings

- Build Command: pip install -r requirements.txt
- Run Command: python bot.py
- Port: 8000 (Health Check Path: /)
`;
