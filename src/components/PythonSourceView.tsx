import { useState } from "react";
import { Copy, Check, Download } from "lucide-react";
import {
  PYTHON_BOT_CODE,
  PYTHON_ENV_TEMPLATE,
  PYTHON_PROCFILE,
  PYTHON_README,
  PYTHON_REQUIREMENTS,
} from "../data/pythonSource";

type SourceFileKey =
  | "bot.py"
  | "requirements.txt"
  | "Procfile"
  | ".env.example"
  | "README.md";

const FILES: Record<SourceFileKey, { content: string; description: string }> = {
  "bot.py": {
    content: PYTHON_BOT_CODE,
    description:
      "Koyeb-ready Python Telegram bot with built-in HTTP health check on PORT (8000), null-safe guards, and python-dotenv.",
  },
  "requirements.txt": {
    content: PYTHON_REQUIREMENTS,
    description: "Pinned minimum package versions for Telegram Bot API v21+, Google GenAI SDK, and PyMongo.",
  },
  Procfile: {
    content: PYTHON_PROCFILE,
    description: "Optional process file for Koyeb Buildpack detection (web: python bot.py).",
  },
  ".env.example": {
    content: PYTHON_ENV_TEMPLATE,
    description: "Environment template for BOT_TOKEN, GEMINI_API_KEY, MONGO_URI, ADMIN_ID, and PORT.",
  },
  "README.md": {
    content: PYTHON_README,
    description: "Complete bot commands, environment variable reference, and Koyeb deployment guide.",
  },
};

export function PythonSourceView() {
  const [activeFile, setActiveFile] = useState<SourceFileKey>("bot.py");
  const [copied, setCopied] = useState(false);

  const current = FILES[activeFile];

  async function handleCopy() {
    await navigator.clipboard.writeText(current.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload(filename: SourceFileKey) {
    const blob = new Blob([FILES[filename].content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Code Viewer */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(Object.keys(FILES) as SourceFileKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveFile(key)}
                className={`px-3 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFile === key
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {key}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleDownload(activeFile)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download {activeFile}
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
          {current.description}
        </div>

        <div className="bg-slate-950 text-slate-100 p-4 overflow-x-auto max-h-[620px] overflow-y-auto">
          <pre className="text-xs leading-6 font-mono">
            <code>{current.content}</code>
          </pre>
        </div>
      </section>

      {/* Right Column: Koyeb Deployment Settings */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Koyeb One-Shot Deploy Settings
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            <span className="font-mono">bot.py</span> now starts a background HTTP health server on <span className="font-mono">0.0.0.0:$PORT</span> so Koyeb Web Service checks pass immediately.
          </p>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4 text-xs">
          <div>
            <p className="font-semibold text-slate-900">Build Command</p>
            <pre className="mt-1 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 overflow-x-auto">
              pip install -r requirements.txt
            </pre>
          </div>

          <div>
            <p className="font-semibold text-slate-900">Run Command</p>
            <pre className="mt-1 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 overflow-x-auto">
              python bot.py
            </pre>
          </div>

          <div>
            <p className="font-semibold text-slate-900">Exposed Port & Health Check</p>
            <div className="mt-1 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums text-slate-800">
              Port: 8000 · HTTP Path: /
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-900">
            Koyeb Environment Variables
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Set <span className="font-mono">BOT_TOKEN</span>, <span className="font-mono">GEMINI_API_KEY</span>, <span className="font-mono">MONGO_URI</span>, <span className="font-mono">ADMIN_ID</span>, and <span className="font-mono">PORT=8000</span> in Koyeb Service Settings.
          </p>
        </div>
      </aside>
    </div>
  );
}
