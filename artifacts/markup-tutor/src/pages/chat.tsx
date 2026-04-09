import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import {
  useGetTutorConversation,
  useListTutorMessages,
} from "@workspace/api-client-react";
import { useChatStream, type ChatStyle } from "@/hooks/use-chat-stream";
import { Layout } from "@/components/layout";
import { Markdown } from "@/lib/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Send, Sparkles, AlertTriangle, BookOpenCheck, BriefcaseBusiness, Smile } from "lucide-react";
import { useMode } from "@/context/mode-context";

export default function Chat() {
  const { id } = useParams<{ id: string }>();
  const conversationId = parseInt(id, 10);
  const { mode } = useMode();

  const { data: conversation, isLoading: isLoadingConv } =
    useGetTutorConversation(conversationId);
  const { data: messages, isLoading: isLoadingMsgs } =
    useListTutorMessages(conversationId);
  const { sendMessage, isStreaming, streamedContent, currentPhase } =
    useChatStream(conversationId);

  const [input, setInput] = useState("");
  const [chatStyle, setChatStyle] = useState<ChatStyle | null>(() => {
    const saved = localStorage.getItem(`markup-chat-style-${conversationId}`);
    return (saved as ChatStyle) || null;
  });
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamedContent]);

  // If conversation already has messages, default to professional if no style saved
  useEffect(() => {
    if (messages && messages.length > 0 && !chatStyle) {
      setChatStyle("professional");
    }
  }, [messages, chatStyle]);

  const handleSelectStyle = (style: ChatStyle) => {
    setChatStyle(style);
    localStorage.setItem(`markup-chat-style-${conversationId}`, style);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming || !chatStyle) return;
    sendMessage(input.trim(), chatStyle);
    setInput("");
  };

  const handleShowMeHow = () => {
    if (isStreaming || !chatStyle) return;
    sendMessage("Show me how", chatStyle);
  };

  if (isLoadingConv || isLoadingMsgs) {
    return (
      <Layout>
        <div className="flex-1 p-6 flex flex-col gap-4">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-2/3" />
        </div>
      </Layout>
    );
  }

  if (!conversation) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Conversation not found.</p>
        </div>
      </Layout>
    );
  }

  const noMessages = !messages || messages.length === 0;
  const showStylePicker = noMessages && !chatStyle && !isStreaming;

  return (
    <Layout>
      <div className="flex flex-col h-full bg-background/50">
        {/* Header */}
        <header className="px-6 py-4 border-b border-border/50 bg-background/80 backdrop-blur-sm z-10 sticky top-0 flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-lg">{conversation.title}</h2>
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              {conversation.subject}
              {chatStyle && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  chatStyle === "professional"
                    ? "bg-blue-100 text-blue-700"
                    : "bg-green-100 text-green-700"
                }`}>
                  {chatStyle === "professional" ? "Professional" : "Friendly"}
                </span>
              )}
            </p>
          </div>
        </header>

        {/* Chat Area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6"
        >
          <div className="max-w-3xl mx-auto space-y-6">
            {showStylePicker ? (
              <StylePicker onSelect={handleSelectStyle} mode={mode} />
            ) : noMessages && !isStreaming ? (
              <div className="text-center py-20 px-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-primary">
                  <Sparkles className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Let's go!</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Type your question below and I'll break it down step-by-step.
                </p>
              </div>
            ) : (
              messages?.map((msg) => (
                <MessageBubble key={msg.id} msg={msg} onShowMeHow={handleShowMeHow} isStreaming={false} />
              ))
            )}

            {isStreaming && (
              <MessageBubble
                msg={{
                  id: 0,
                  conversationId,
                  role: "assistant",
                  content: streamedContent,
                  phase: currentPhase,
                  createdAt: new Date().toISOString(),
                }}
                isStreaming={true}
                onShowMeHow={() => {}}
              />
            )}
          </div>
        </div>

        {/* Input Area */}
        {!showStylePicker && (
          <div className="p-4 bg-background border-t border-border/50">
            <div className="max-w-3xl mx-auto relative">
              <form onSubmit={handleSubmit} className="relative">
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type your doubt here..."
                  className="pr-14 min-h-[80px] resize-none bg-card shadow-sm border-border focus-visible:ring-primary"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!input.trim() || isStreaming}
                  className="absolute bottom-3 right-3 rounded-full h-8 w-8 shadow-sm"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
              <p className="text-center text-xs text-muted-foreground mt-2">
                MarkUp Tutor helps you learn, not just copy answers.
              </p>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

function StylePicker({ onSelect, mode }: { onSelect: (s: ChatStyle) => void; mode: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
        <Sparkles className="w-8 h-8 text-primary" />
      </div>
      <h3 className="text-2xl font-bold mb-2">How do you want to learn today?</h3>
      <p className="text-muted-foreground mb-10 max-w-sm">
        Pick the vibe that works for you. You can always start a new session to switch.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full max-w-xl">
        {/* Professional */}
        <button
          onClick={() => onSelect("professional")}
          className="group text-left p-6 rounded-2xl border-2 border-border bg-card hover:border-blue-400 hover:shadow-lg transition-all"
        >
          <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center mb-4 group-hover:bg-blue-200 transition-colors">
            <BriefcaseBusiness className="w-6 h-6 text-blue-600" />
          </div>
          <h4 className="font-bold text-lg mb-1">Professional</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {mode === "college"
              ? "Technical depth, formal English, full derivations — like a senior who means business."
              : "Precise, structured answers in English — exam-ready format, no fluff."}
          </p>
          <div className="mt-4 text-xs font-semibold text-blue-600 uppercase tracking-wider">
            Formal · English · Technical
          </div>
        </button>

        {/* Friendly */}
        <button
          onClick={() => onSelect("friendly")}
          className="group text-left p-6 rounded-2xl border-2 border-border bg-card hover:border-primary hover:shadow-lg transition-all"
        >
          <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mb-4 group-hover:bg-green-200 transition-colors">
            <Smile className="w-6 h-6 text-green-600" />
          </div>
          <h4 className="font-bold text-lg mb-1">Friendly</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {mode === "college"
              ? "Bro-style explanations — Hinglish if you ask in Hinglish, analogies that actually stick."
              : "Chill, bro-style — Hinglish analogies, fun mnemonics, zero pressure."}
          </p>
          <div className="mt-4 text-xs font-semibold text-green-600 uppercase tracking-wider">
            Casual · Hinglish-ready · Fun
          </div>
        </button>
      </div>
    </div>
  );
}

function MessageBubble({
  msg,
  isStreaming,
  onShowMeHow,
}: {
  msg: any;
  isStreaming: boolean;
  onShowMeHow: () => void;
}) {
  const isUser = msg.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end w-full">
        <div className="bg-primary text-primary-foreground px-5 py-3.5 rounded-2xl rounded-tr-sm max-w-[85%] shadow-sm">
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {msg.content}
          </p>
        </div>
      </div>
    );
  }

  let cardStyle = "bg-card border border-border shadow-sm";
  let Icon = Sparkles;
  let title = "";
  let iconColor = "text-primary";

  if (msg.phase === "hint") {
    cardStyle = "bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900";
    Icon = Sparkles;
    title = "Process Hint";
    iconColor = "text-blue-500";
  } else if (msg.phase === "secret") {
    cardStyle = "bg-yellow-50/50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-900";
    Icon = AlertTriangle;
    title = "Examiner Secret";
    iconColor = "text-yellow-600";
  } else if (msg.phase === "solution") {
    cardStyle = "bg-card border-l-4 border-l-green-500 border-y border-r border-border shadow-sm";
    Icon = BookOpenCheck;
    title = "Full Solution";
    iconColor = "text-green-500";
  }

  const showShowMeHowButton =
    !isStreaming && msg.phase === "hint" && msg.content.length > 0;

  return (
    <div className="flex justify-start w-full">
      <Card className={`w-full max-w-[90%] overflow-hidden ${cardStyle}`}>
        {msg.phase && (
          <div className="px-4 py-2 border-b border-black/5 dark:border-white/5 flex items-center gap-2 bg-black/5 dark:bg-white/5">
            <Icon className={`w-4 h-4 ${iconColor}`} />
            <span className="text-xs font-bold uppercase tracking-wider text-foreground/80">
              {title}
            </span>
          </div>
        )}
        <div className="p-5">
          <Markdown content={msg.content} />

          {showShowMeHowButton && (
            <div className="mt-4 pt-4 border-t border-border/50">
              <Button
                variant="outline"
                size="sm"
                onClick={onShowMeHow}
                className="w-full sm:w-auto font-medium hover:bg-primary hover:text-primary-foreground"
              >
                I'm still stuck, show me how
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
