import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import {
  useGetTutorConversation,
  useListTutorMessages,
} from "@workspace/api-client-react";
import { useChatStream } from "@/hooks/use-chat-stream";
import { Layout } from "@/components/layout";
import { Markdown } from "@/lib/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Send, Sparkles, AlertTriangle, BookOpenCheck } from "lucide-react";

export default function Chat() {
  const { id } = useParams<{ id: string }>();
  const conversationId = parseInt(id, 10);

  const { data: conversation, isLoading: isLoadingConv } =
    useGetTutorConversation(conversationId);
  const { data: messages, isLoading: isLoadingMsgs } =
    useListTutorMessages(conversationId);
  const { sendMessage, isStreaming, streamedContent, currentPhase } =
    useChatStream(conversationId);

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamedContent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    sendMessage(input.trim());
    setInput("");
  };

  const handleShowMeHow = () => {
    if (isStreaming) return;
    sendMessage("Show me how");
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

  return (
    <Layout>
      <div className="flex flex-col h-full bg-background/50">
        {/* Header */}
        <header className="px-6 py-4 border-b border-border/50 bg-background/80 backdrop-blur-sm z-10 sticky top-0 flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-lg">{conversation.title}</h2>
            <p className="text-sm text-muted-foreground">
              {conversation.subject}
            </p>
          </div>
        </header>

        {/* Chat Area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6"
        >
          <div className="max-w-3xl mx-auto space-y-6">
            {messages?.length === 0 && !isStreaming ? (
              <div className="text-center py-20 px-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-primary">
                  <Sparkles className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Let's clear that doubt!</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Type your question below, or paste a problem you're stuck on. I'll help you break it down step-by-step.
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
      </div>
    </Layout>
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

  // Phase distinct styling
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
