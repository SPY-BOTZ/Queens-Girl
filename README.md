# BhashaBot — All-Language Telegram Group AI Bot

A multilingual Telegram Group & Private AI Assistant powered by Google Gemini. It automatically replies in the exact same language and script used by the user (Hindi, Hinglish, Bengali, Tamil, English, and more), greets newly joined group members with group rules, sends scheduled 2-line romantic Hinglish messages to tracked groups every 2 hours (120 minutes), and supports admin-only `/broadcast` announcements.

---

## Bot Commands & Automatic Handlers

| Command / Event | Access | Description |
| :--- | :--- | :--- |
| `/start` | All users | Registers the user, sends the Hinglish welcome introduction, and displays an **Add to Your Group** inline button (`https://t.me/<bot_username>?startgroup=true`). |
| `/stats` | All users / Admin | In groups: shows top member adders, active members, and recent additions (or reply to a member for their exact stats). In Admin DM: shows overall stats across all groups. |
| `/mystats` | All users | Shows your personal message count, how many members you added, and who added you. |
| `/adds` (or `/invites`) | All users / Admin | Lists **who added whom to which group** (`Inviter ➡️ Added Member [Group]`). |
| `/broadcast <message>` | Admin only (`ADMIN_ID`) | Broadcasts `<message>` to all deduplicated tracked users (`users_col`) and groups (`groups_col`) with a `0.05s` rate-limit delay and returns `Sent` / `Failed` counts. |
| `NEW_CHAT_MEMBERS` | Automatic (Groups) | Registers the group in `groups_col`, records who added each new member, and welcomes them with Gate.io community rules followed by the admin's ex greeting. |
| Any text message (non-command) | Automatic (Groups & DMs) | Replies with Gemini AI in the exact same language in groups; in Private DMs sends the **Add to Your Group** prompt and button (no direct AI chat). |
| Scheduled Romantic SMS | Automatic (Every 2 hours) | Sends a clean 2-line Hinglish romantic SMS / shayari to all tracked groups every `ROMANTIC_INTERVAL_MINUTES` (default: `120` minutes). |

### BotFather Command List (Optional `/setcommands`)

Paste this into `@BotFather` under **Edit Bot -> Edit Commands**:

```text
start - Start the bot and get the Add to Group link
stats - View group member stats or reply to check a specific member
mystats - View your own message count and added member stats
adds - View who added which member to which group
broadcast - Admin only: send an announcement to all tracked users and groups
```

---

## Environment Variables

### Python Telegram Bot (`bot.py`) — Koyeb / VPS

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `BOT_TOKEN` | Yes | — | Telegram Bot API token obtained from `@BotFather`. |
| `GEMINI_API_KEY` | Yes | — | Google Gemini API key for multilingual replies and romantic SMS generation. |
| `MONGO_URI` | Yes | — | MongoDB connection string (`telegram_ai_bot` database with `users` and `groups` collections). |
| `ADMIN_ID` | Yes | `0` | Numeric Telegram User ID allowed to execute `/broadcast`. |
| `PORT` | No | `8000` | Port bound by the built-in HTTP health-check server (`0.0.0.0:$PORT`, path `/`). |
| `ROMANTIC_INTERVAL_MINUTES` | No | `120` | Interval in minutes between automatic romantic group messages (120 = 2 hours). |

### Web Studio (`server.ts`) — BhashaBot Studio

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes | — | Server-side Gemini API key used by `/api/bot/message` and `/api/bot/romantic`. |
| `BOT_TOKEN` | No | — | Optional Telegram Bot token to run live polling directly from the Express server. |
| `ADMIN_ID` | No | `0` | Numeric Telegram User ID authorized for `/broadcast` when live polling is enabled. |
| `PORT` | No | `3000` | HTTP port for the Express + Vite full-stack server. |
| `ROMANTIC_INTERVAL_MINUTES` | No | `120` | Interval in minutes between automatic romantic group messages (120 = 2 hours). |
| `APP_URL` | No | — | Hosted application URL injected at runtime. |

---

## Deploying on Koyeb

### Option 1: Full Repo (`BhashaBot Studio` — Node.js + Live Bot)

If deploying this entire GitHub repository directly:

- **Builder:** `Buildpack` (or `Dockerfile` — a `Dockerfile` is included in the root)
- **Build Command (Buildpack):** `npm install && npm run build`
- **Run Command (Buildpack):** `npm start`
- **Exposed Port:** `3000` (Health check path: `/api/health` or `/`)
- **Environment Variables:** `GEMINI_API_KEY`, `BOT_TOKEN`, `ADMIN_ID`
- **Keep Alive (Free Tier / UptimeRobot):** Add an HTTP monitor in UptimeRobot pointing to `https://<your-app>.koyeb.app/api/health` every 5 minutes so Koyeb Free instances do not auto-sleep during idle periods.

### Option 2: Standalone Python Bot (`bot.py`)

If deploying only the Python files (`bot.py`, `requirements.txt`, `Procfile`):

1. Push `bot.py`, `requirements.txt`, `Procfile`, and `README.md` to your GitHub repository.
2. Create a new **Web Service** on Koyeb with **Builder = Buildpack**.
3. Configure the service settings:
   - **Build Command:** `pip install -r requirements.txt`
   - **Run Command:** `python bot.py`
   - **Exposed Port:** `8000` (HTTP health check path: `/`)
4. Add all required environment variables (`BOT_TOKEN`, `GEMINI_API_KEY`, `MONGO_URI`, `ADMIN_ID`, `PORT=8000`, `ROMANTIC_INTERVAL_MINUTES=120`).
5. Click **Deploy**.

---

## Local Development

### Run the Web Studio (`BhashaBot Studio`)
```bash
npm install
npm run dev
```

### Run the Standalone Python Bot (`bot.py`)
```bash
pip install -r requirements.txt
cp .env.example .env
python bot.py
```
