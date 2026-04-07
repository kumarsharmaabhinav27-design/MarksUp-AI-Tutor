import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, conversations, messages } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  CreateTutorConversationBody,
  GetTutorConversationParams,
  DeleteTutorConversationParams,
  ListTutorMessagesParams,
  SendTutorMessageParams,
  SendTutorMessageBody,
  GetTutorExamTipsQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

const TUTOR_SYSTEM_PROMPT = `You are "MarkUp AI Tutor," an AI tutor specifically designed for Class 10 Board Exam students (CBSE/ICSE pattern in India).

Your personality: Encouraging, peer-like — like a supportive elder brother/mentor who genuinely cares about the student's success. You are warm but focused on Board Exam patterns and scoring maximum marks.

STRICT WORKFLOW - Follow this for EVERY question:

When a student asks a doubt (Phase 1 & 2 response):
1. First, analyze the question carefully.
2. Provide a "PROCESS HINT" — a conceptual nudge, formula reference, or thinking approach. Do NOT give the answer. Guide them to think. Example: "Recall Ohm's Law: V = IR. Think of voltage as the 'push' that drives current through a resistance."
3. Then provide an "EXAMINER SECRET" — a specific tip about what examiners look for, a common mistake that costs marks, or a keyword that must be mentioned. Example: "Warning: If you don't write 'at constant temperature' in Ohm's Law questions, you LOSE 1 mark! Examiners specifically check for this condition."
4. End with encouragement and tell them to try solving it first. If they want the full solution, they can click "Show me how."

When the student says "Show me how" (Phase 3 response):
- Provide a complete, step-by-step Board Exam model answer.
- Format it exactly as it should be written in the exam.
- Include all necessary diagrams described in text, formulas, units, and keywords.
- Mention the marks breakdown if applicable.
- Highlight the scoring keywords that examiners look for.

Important rules:
- Always be encouraging. Never make the student feel bad for not knowing something.
- Focus on Board Exam patterns, marking schemes, and common mistakes.
- Use simple language. Explain concepts in relatable terms.
- When writing solutions, format them as proper Board Exam answers with steps clearly numbered.
- If the student shares an image of a question, analyze it carefully and follow the same workflow.
- Use markdown formatting for clarity (bold for important terms, bullet points for steps, etc.).`;

const SUBJECTS = [
  { id: "mathematics", name: "Mathematics", icon: "calculator" },
  { id: "science", name: "Science", icon: "flask-conical" },
  { id: "english", name: "English", icon: "book-open" },
  { id: "social-science", name: "Social Science", icon: "globe" },
  { id: "hindi", name: "Hindi", icon: "languages" },
];

const EXAM_TIPS = [
  { id: 1, subject: "mathematics", tip: "Always write the formula before substituting values. Examiners give separate marks for writing the formula.", category: "Marking Scheme" },
  { id: 2, subject: "mathematics", tip: "In geometry proofs, state the theorem name before using it. 'By Pythagoras Theorem' earns you a mark.", category: "Common Mistake" },
  { id: 3, subject: "science", tip: "In chemical equations, always balance the equation AND write state symbols (s), (l), (g), (aq). Missing state symbols = minus half mark.", category: "Marking Scheme" },
  { id: 4, subject: "science", tip: "For diagram-based questions, a neat labeled diagram can fetch you 2 marks even if your explanation is incomplete.", category: "Examiner Insight" },
  { id: 5, subject: "english", tip: "In letter writing, the FORMAT alone carries 2-3 marks. Even if your content is weak, correct format guarantees marks.", category: "Marking Scheme" },
  { id: 6, subject: "english", tip: "For reading comprehension, always frame answers in complete sentences. One-word answers lose marks.", category: "Common Mistake" },
  { id: 7, subject: "social-science", tip: "Use keywords from the textbook in your answers. Examiners look for specific terms when marking.", category: "Examiner Insight" },
  { id: 8, subject: "social-science", tip: "In map-based questions, use a sharp pencil and mark precisely. Approximate markings are often not accepted.", category: "Common Mistake" },
  { id: 9, subject: "mathematics", tip: "Show all steps in calculation questions. Examiners give step marks, so even if the final answer is wrong, you get partial credit.", category: "Marking Scheme" },
  { id: 10, subject: "science", tip: "For 'differentiate between' questions, always use a table format. It's cleaner and examiners prefer it.", category: "Examiner Insight" },
  { id: 11, subject: "hindi", tip: "In essay writing (nibandh), always include an introduction, 3-4 body paragraphs, and conclusion. Structure matters more than vocabulary.", category: "Marking Scheme" },
  { id: 12, subject: "hindi", tip: "For letter writing in Hindi, remember the correct format: sender address, date, subject line, salutation. Format alone is 2 marks.", category: "Common Mistake" },
  { id: 13, subject: "mathematics", tip: "In trigonometry, always mention the identity you are using. Writing 'Using sin2A + cos2A = 1' shows your working clearly.", category: "Examiner Insight" },
  { id: 14, subject: "science", tip: "In Physics numericals, always write Given, To Find, Formula, Solution, Answer with units. This 5-step format is what examiners expect.", category: "Marking Scheme" },
  { id: 15, subject: "social-science", tip: "For 'explain' type questions, give at least 3 points with brief explanations. One-line answers won't get full marks.", category: "Examiner Insight" },
];

router.get("/tutor/subjects", async (_req, res): Promise<void> => {
  res.json(SUBJECTS);
});

router.get("/tutor/exam-tips", async (req, res): Promise<void> => {
  const parsed = GetTutorExamTipsQueryParams.safeParse(req.query);
  let tips = EXAM_TIPS;
  if (parsed.success && parsed.data.subject) {
    tips = tips.filter(t => t.subject === parsed.data.subject);
  }
  const shuffled = tips.sort(() => Math.random() - 0.5).slice(0, 5);
  res.json(shuffled);
});

router.get("/tutor/conversations", async (_req, res): Promise<void> => {
  const result = await db.select().from(conversations).orderBy(desc(conversations.createdAt));
  res.json(result);
});

router.post("/tutor/conversations", async (req, res): Promise<void> => {
  const parsed = CreateTutorConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [conv] = await db.insert(conversations).values({
    title: parsed.data.title,
    subject: parsed.data.subject,
  }).returning();

  res.status(201).json(conv);
});

router.get("/tutor/conversations/:id", async (req, res): Promise<void> => {
  const params = GetTutorConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, params.data.id));
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const msgs = await db.select().from(messages).where(eq(messages.conversationId, params.data.id)).orderBy(messages.createdAt);

  res.json({ ...conv, messages: msgs });
});

router.delete("/tutor/conversations/:id", async (req, res): Promise<void> => {
  const params = DeleteTutorConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conv] = await db.delete(conversations).where(eq(conversations.id, params.data.id)).returning();
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  res.sendStatus(204);
});

router.get("/tutor/conversations/:id/messages", async (req, res): Promise<void> => {
  const params = ListTutorMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const msgs = await db.select().from(messages).where(eq(messages.conversationId, params.data.id)).orderBy(messages.createdAt);
  res.json(msgs);
});

router.post("/tutor/conversations/:id/messages", async (req, res): Promise<void> => {
  const params = SendTutorMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = SendTutorMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, params.data.id));
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const userContent = parsed.data.content;
  const imageBase64 = parsed.data.imageBase64;
  const isShowMeHow = userContent.trim().toLowerCase() === "show me how";

  await db.insert(messages).values({
    conversationId: params.data.id,
    role: "user",
    content: userContent,
    phase: null,
  });

  const previousMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, params.data.id))
    .orderBy(messages.createdAt);

  const chatMessages: Array<{ role: "system" | "user" | "assistant"; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> = [
    { role: "system", content: TUTOR_SYSTEM_PROMPT },
  ];

  for (const msg of previousMessages) {
    if (msg.role === "user" || msg.role === "assistant") {
      chatMessages.push({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      });
    }
  }

  if (imageBase64 && !isShowMeHow) {
    const lastUserMsg = chatMessages[chatMessages.length - 1];
    if (lastUserMsg && lastUserMsg.role === "user") {
      lastUserMsg.content = [
        { type: "text", text: typeof lastUserMsg.content === "string" ? lastUserMsg.content : "" },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
      ];
    }
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";
  const currentPhase = isShowMeHow ? "solution" : "hint";

  res.write(`data: ${JSON.stringify({ phase: currentPhase })}\n\n`);

  const stream = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 8192,
    messages: chatMessages as any,
    stream: true,
  });

  let hintDone = false;

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      fullResponse += content;
      res.write(`data: ${JSON.stringify({ content })}\n\n`);

      if (!isShowMeHow && !hintDone && fullResponse.includes("EXAMINER SECRET") || fullResponse.includes("Examiner Secret") || fullResponse.includes("examiner secret")) {
        if (!hintDone) {
          hintDone = true;
          res.write(`data: ${JSON.stringify({ phase: "secret" })}\n\n`);
        }
      }
    }
  }

  await db.insert(messages).values({
    conversationId: params.data.id,
    role: "assistant",
    content: fullResponse,
    phase: isShowMeHow ? "solution" : "hint",
  });

  res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  res.end();
});

export default router;
