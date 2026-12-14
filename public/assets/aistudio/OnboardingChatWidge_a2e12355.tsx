import React, { useState, useRef, useEffect, useCallback } from "react";

export type CrestFlowTab =
  | "Dashboard"
  | "Clients"
  | "Work Log"
  | "Invoices"
  | "Reviews"
  | "Portfolio"
  | "Profile & Settings"
  | "Plan & Billing";

interface OnboardingChatWidgetProps {
  activeTab?: CrestFlowTab | string;
  userEmail?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "developer" | "system";
  content: string;
  imagePreview?: string;
  ticketCreated?: boolean;
  isError?: boolean;
}

const WORKER_URL = (import.meta.env.VITE_CHATBOT_WORKER_URL || "").replace(/\/$/, "");

function detectTabFromUrl(): string {
  if (typeof window === "undefined") return "Dashboard";
  const p = window.location.pathname.toLowerCase();
  if (p.includes("invoice")) return "Invoices";
  if (p.includes("client")) return "Clients";
  if (p.includes("work")) return "Work Log";
  if (p.includes("portfolio")) return "Portfolio";
  if (p.includes("review")) return "Reviews";
  if (p.includes("profile") || p.includes("setting")) return "Profile & Settings";
  if (p.includes("billing") || p.includes("plan")) return "Plan & Billing";
  return "Dashboard";
}

// Shrinks large screenshots to <=1024px JPEG so Cloudflare Free Worker stays fast
async function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome-msg",
  role: "assistant",
  content:
    'Hi! I am CrestFlow Guide. Ask me anything in English, Hindi, or Hinglish—or upload a screenshot if you hit an error. Need human help? Just ask for a developer or support ticket!',
};

export const OnboardingChatWidget: React.FC<OnboardingChatWidgetProps> = ({
  activeTab,
  userEmail = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLiveDevMode, setIsLiveDevMode] = useState(false);
  const [lastFailedPayload, setLastFailedPayload] = useState<{
    text: string;
    img: string | null;
  } | null>(null);

  const sessionIdRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `cf-${Date.now()}`
  );
  const wsRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const currentScreen = activeTab || detectTabFromUrl();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading, isOpen]);

  // Escape shortcut to close widget
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // Clean up WebSocket on unmount
  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const connectLiveDeveloperSocket = useCallback((rawWsUrl: string) => {
    wsRef.current?.close();
    const wsUrl = rawWsUrl.startsWith("ws")
      ? rawWsUrl
      : `${WORKER_URL.replace(/^http/, "ws")}${rawWsUrl}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsLiveDevMode(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: "system",
          content: "Connected to a live CrestFlow developer. Your messages now go directly to them.",
        },
      ]);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "dev_left") {
          setIsLiveDevMode(false);
          ws.close();
          setMessages((prev) => [
            ...prev,
            {
              id: `sys-${Date.now()}`,
              role: "system",
              content: "Developer ended live chat. Switched back to CrestFlow Guide AI.",
            },
          ]);
          return;
        }
        if (data.content) {
          setMessages((prev) => [
            ...prev,
            { id: `dev-${Date.now()}`, role: "developer", content: data.content },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          { id: `dev-${Date.now()}`, role: "developer", content: String(event.data) },
        ]);
      }
    };

    ws.onclose = () => {
      setIsLiveDevMode(false);
    };
  }, []);

  const sendMessage = async (overrideText?: string, overrideImg?: string | null) => {
    const textToSend = (overrideText ?? input).trim();
    const imgToSend = overrideImg !== undefined ? overrideImg : imageBase64;
    if ((!textToSend && !imgToSend) || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: textToSend || "(Attached screenshot)",
      imagePreview: imgToSend || undefined,
    };

    setMessages((prev) => [...prev.filter((m) => !m.isError), userMsg]);
    if (overrideText === undefined) {
      setInput("");
      setImageBase64(null);
    }
    setLastFailedPayload(null);

    // If connected to Live Developer WebSocket, stream directly
    if (isLiveDevMode && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          role: "client",
          sessionId: sessionIdRef.current,
          userEmail,
          activeTab: currentScreen,
          content: textToSend,
          imageBase64: imgToSend,
        })
      );
      return;
    }

    setIsLoading(true);
    try {
      const historyForApi = [...messages.filter((m) => !m.isError && m.role !== "system"), userMsg]
        .slice(-8)
        .map((m) => ({
          role: m.role === "developer" ? "assistant" : m.role,
          content: m.content,
        }));

      const res = await fetch(`${WORKER_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyForApi,
          activeTab: currentScreen,
          imageBase64: imgToSend,
          userEmail,
          sessionId: sessionIdRef.current,
        }),
      });

      if (!res.ok) throw new Error(`Server error (${res.status})`);
      const data = await res.json();

      if (data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: "assistant",
            content: data.reply,
            ticketCreated: Boolean(data.ticketCreated),
          },
        ]);
      }

      if (data.handoff && data.wsUrl) {
        connectLiveDeveloperSocket(data.wsUrl);
      }
    } catch {
      setLastFailedPayload({ text: textToSend, img: imgToSend });
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Could not reach CrestFlow Guide right now. Click Retry to resend.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file);
      setImageBase64(compressed);
    } catch {
      alert("Could not attach image. Please try a PNG or JPG screenshot.");
    } finally {
      e.target.value = "";
    }
  };

  const handleReset = () => {
    wsRef.current?.close();
    setIsLiveDevMode(false);
    setLastFailedPayload(null);
    setImageBase64(null);
    setInput("");
    setMessages([INITIAL_MESSAGE]);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 font-sans">
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open CrestFlow Guide"
          className="flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-xl transition hover:bg-indigo-500 active:scale-95"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
          <span>CrestFlow Guide</span>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="flex h-[520px] max-h-[82vh] w-[370px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">CrestFlow Guide</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    isLiveDevMode
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-indigo-500/20 text-indigo-300"
                  }`}
                >
                  {isLiveDevMode ? "● Developer Live" : `Screen: ${currentScreen}`}
                </span>
              </div>
              <span className="text-[11px] text-slate-400">English • हिंदी • Hinglish</span>
            </div>

            <div className="flex items-center gap-
