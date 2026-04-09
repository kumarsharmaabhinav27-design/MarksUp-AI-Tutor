import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getListTutorMessagesQueryKey } from "@workspace/api-client-react";
import type { TutorMessage } from "@workspace/api-client-react";
import { useMode } from "@/context/mode-context";

export type ChatStyle = "professional" | "friendly";

export function useChatStream(conversationId: number) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedContent, setStreamedContent] = useState("");
  const [currentPhase, setCurrentPhase] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { mode } = useMode();

  const sendMessage = useCallback(
    async (content: string, chatStyle: ChatStyle, imageBase64?: string) => {
      setIsStreaming(true);
      setStreamedContent("");
      setCurrentPhase(null);

      const queryKey = getListTutorMessagesQueryKey(conversationId);

      const tempUserMessage: TutorMessage = {
        id: Date.now(),
        conversationId,
        role: "user",
        content,
        phase: null,
        createdAt: new Date().toISOString(),
      };

      queryClient.setQueryData(queryKey, (old: TutorMessage[] = []) => [
        ...old,
        tempUserMessage,
      ]);

      try {
        const res = await fetch(
          `${import.meta.env.BASE_URL}api/tutor/conversations/${conversationId}/messages`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content, imageBase64, mode, chatStyle }),
          }
        );

        if (!res.ok) throw new Error("Failed to send message");

        const reader = res.body?.getReader();
        const decoder = new TextDecoder();
        let done = false;
        let accumulatedContent = "";
        let finalPhase: string | null = null;

        while (reader && !done) {
          const { value, done: readerDone } = await reader.read();
          if (readerDone) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.content) {
                  accumulatedContent += data.content;
                  setStreamedContent(accumulatedContent);
                }
                if (data.phase) {
                  setCurrentPhase(data.phase);
                  finalPhase = data.phase;
                }
                if (data.done) {
                  done = true;
                }
              } catch (e) {
                // Ignore parse errors for incomplete chunks
              }
            }
          }
        }

        const finalAssistantMessage: TutorMessage = {
          id: Date.now() + 1,
          conversationId,
          role: "assistant",
          content: accumulatedContent,
          phase: finalPhase,
          createdAt: new Date().toISOString(),
        };

        queryClient.setQueryData(queryKey, (old: TutorMessage[] = []) => [
          ...old,
          finalAssistantMessage,
        ]);
      } catch (error) {
        console.error(error);
      } finally {
        setIsStreaming(false);
        setStreamedContent("");
        setCurrentPhase(null);
      }
    },
    [conversationId, queryClient, mode]
  );

  return { sendMessage, isStreaming, streamedContent, currentPhase };
}
