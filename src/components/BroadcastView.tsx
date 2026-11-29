import { useState } from "react";
import { Send, CheckCircle2, AlertCircle } from "lucide-react";
import type { BroadcastRecord, TrackedChat } from "../types/bot";

interface BroadcastViewProps {
  chats: TrackedChat[];
  broadcasts: BroadcastRecord[];
  onRefreshData: () => Promise<void>;
}

export function BroadcastView({
  chats,
  broadcasts,
  onRefreshData,
}: BroadcastViewProps) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<BroadcastRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const groupCount = chats.filter((c) => c.type !== "private").length;
  const userCount = chats.filter((c) => c.type === "private").length;
  const liveTelegramCount = chats.filter((c) => c.source === "telegram").length;

  async function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setErrorMsg(null);
    setLastResult(null);

    try {
      const res = await fetch("/api/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to execute broadcast.");
      } else {
        setLastResult(data.broadcast);
        setMessage("");
        await onRefreshData();
      }
    } catch {
      setErrorMsg("Network error while executing broadcast.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Compose Broadcast */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Admin Broadcast Composer
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Mirrors the <span className="font-mono text-slate-700">/broadcast</span> admin command by deduplicating all tracked user and group IDs with a 50ms throttle.
          </p>
        </div>

        <div className="py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs text-slate-600">
          <span>Target recipients</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">
            {groupCount} groups · {userCount} users ({chats.length} total)
          </span>
        </div>

        <form onSubmit={handleSendBroadcast} className="space-y-3">
          <div>
            <label
              htmlFor="broadcast-message"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Announcement Message
            </label>
            <textarea
              id="broadcast-message"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your announcement in any language or script..."
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
            />
          </div>

          <p className="text-xs text-slate-500">
            {liveTelegramCount > 0
              ? `${liveTelegramCount} live Telegram chat(s) will receive real API messages; simulator chats update locally.`
              : "All current targets are simulated chats. Configure BOT_TOKEN in secrets to deliver to live Telegram chats."}
          </p>

          <button
            type="submit"
            disabled={sending || !message.trim() || chats.length === 0}
            className="w-full py-2.5 px-4 rounded-lg text-sm font-medium bg-sky-600 text-white hover:bg-sky-700 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sending ? "Sending Broadcast..." : "Send Broadcast"}
          </button>
        </form>

        {lastResult && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Broadcast complete</p>
              <p className="mt-0.5 font-mono tabular-nums">
                Sent: {lastResult.sent} | Failed: {lastResult.failed}
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-900">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Right: Broadcast History Table */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Delivery History
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {broadcasts.length} run(s)
          </span>
        </div>

        {broadcasts.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm font-medium text-slate-900">No broadcasts sent yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Use the composer on the left or type <span className="font-mono">/broadcast</span> as Admin in the Simulator.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Message</th>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4 text-right">Sent</th>
                  <th className="py-2.5 px-4 text-right">Failed</th>
                  <th className="py-2.5 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {broadcasts.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-xs">
                      <p className="text-slate-900 line-clamp-2 text-xs leading-relaxed">
                        {item.message}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {item.triggeredBy}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-emerald-700 font-medium">
                      {item.sent}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                      {item.failed}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
