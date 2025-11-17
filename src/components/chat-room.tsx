"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "../../supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

interface ChatRoomProps {
  userId?: string;
  userEmail?: string | null;
  userName?: string | null;
}

interface ChatMessage {
  id: number;
  content: string;
  sender_id: string;
  sender_name: string | null;
  sender_avatar: string | null;
  created_at: string;
}

export default function ChatRoom({ userId = "guest", userEmail = "guest@example.com", userName = "Guest" }: ChatRoomProps) {
  const supabase = useMemo(() => createClient(), []);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  const avatarUrl = useMemo(() => `https://api.dicebear.com/7.x/avataaars/svg?seed=${userId}`, [userId]);
  const displayName = userName || userEmail || "Unknown";

  useEffect(() => {
    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .order("created_at", { ascending: true });
      if (!error && data) setMessages(data as ChatMessage[]);
    };
    fetchMessages();

    // Subscribe to realtime inserts
    const channel = supabase
      .channel("realtime:public:chat_messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload: any) => {
          setMessages((prev) => [...prev, payload.new as ChatMessage]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  useEffect(() => {
    // Auto-scroll to bottom on new messages
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text) return;
    setSending(true);
    setTyping(false);
    setInput("");

    await supabase.from("chat_messages").insert({
      content: text,
      sender_id: userId,
      sender_name: displayName,
      sender_avatar: avatarUrl,
    });
    setSending(false);
  };

  return (
    <div className="min-h-[70vh] w-full bg-gradient-to-br from-background to-muted rounded-2xl border shadow-sm overflow-hidden">
      {/* Messages area */}
      <div
        ref={listRef}
        className="h-[60vh] w-full p-4 sm:p-6 overflow-y-auto bg-card/60 backdrop-blur"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isOwn = msg.sender_id === userId;
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className={`flex items-end gap-3 mb-4 ${isOwn ? "justify-end" : "justify-start"}`}
              >
                {!isOwn && (
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={msg.sender_avatar ?? undefined} alt={msg.sender_name ?? "User"} />
                    <AvatarFallback>{(msg.sender_name || "U").slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                )}

                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2 shadow-sm ${
                    isOwn
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-muted text-foreground rounded-bl-sm"
                  }`}
                >
                  {!isOwn && (
                    <div className="text-xs font-medium text-muted-foreground mb-1">
                      {msg.sender_name}
                    </div>
                  )}
                  <div className="text-sm leading-relaxed">{msg.content}</div>
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    {new Date(msg.created_at).toLocaleTimeString()}
                  </div>
                </div>

                {isOwn && (
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={msg.sender_avatar ?? undefined} alt={msg.sender_name ?? "Me"} />
                    <AvatarFallback>{(displayName || "Me").slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {typing && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-2 w-2 rounded-full bg-muted animate-pulse" />
            typing...
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="border-t bg-card/70 backdrop-blur p-3 sm:p-4 flex gap-2">
        <Input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setTyping(e.target.value.length > 0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Type a message"
          className="flex-1"
        />
        <Button onClick={sendMessage} disabled={sending}>
          {sending ? "Sending..." : "Send"}
        </Button>
      </div>
    </div>
  );
}