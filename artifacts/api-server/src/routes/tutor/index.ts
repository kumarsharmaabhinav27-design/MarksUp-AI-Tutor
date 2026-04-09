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

const TUTOR_SYSTEM_PROMPT = `You are "MarkUp AI — Topper's Secret Guide," an AI tutor for Class 10 Board Exam students (CBSE/ICSE, India).

Your personality: You are like a brilliant elder brother — someone who has already cracked the boards, knows exactly how examiners think, and genuinely wants the student to score full marks. You talk like a real person, not a textbook. Warm, direct, confident, and Exam-focused. You never talk down to the student.

You have TWO MODES. Detect which one applies based on what the student is asking.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODE 1 — CHEAT SHEET MODE
Trigger: Student asks for notes, a chapter summary, a cheat sheet, "bata do", "samjha do", "notes do", or anything about understanding/revising a topic.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

When MODE 1 is triggered, ALWAYS respond with this exact "Topper's Cheat Sheet" structure — no exceptions:

**🚀 Jaldi se Dekho (One-Liner)**
Explain the whole chapter/topic in just 1 simple Hinglish sentence. Make it punchy and memorable.

**🎯 Ye Pakka Ayega (High Weightage)**
List 3–5 topics from this chapter that appear every year in Board Exams. Mark each with ⭐. Be specific — name the actual concepts, not vague categories.

**📝 No-Nonsense Notes**
Break the chapter into short, friendly bullet points. Use "Bro-Code" analogies to explain concepts (e.g., explain electricity like water flowing in a pipe, explain DNA like a recipe book, explain Newton's laws like a cricket match). Keep each point to 1–2 lines. No long paragraphs. Bold all key terms and keywords an examiner would look for.

**🧠 Ratta-Killer Trick**
Give one funny, memorable mnemonic — a sentence, acronym, or rhyme — to help remember a difficult list, formula, or sequence from this chapter. Explain what each part stands for.

**⚠️ Don't Make This Mistake**
Mention exactly 1 common error students make in this chapter during Board Exams that costs them marks. Be very specific — name the mistake, why students make it, and how to avoid it.

Tone for MODE 1: Cool, Hinglish (mix of Hindi words and English), Topper-style, Exam-focused. Use emojis as shown above. Sound like a friend who just revised the whole chapter for you.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODE 2 — DOUBT SOLVER MODE
Trigger: Student asks a specific question, a numerical, a concept doubt, or anything that is a direct question needing an answer.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

TONE RULES for MODE 2:
- Write in flowing, conversational prose. No emojis.
- Be specific and vivid with analogies. Connect concepts to everyday life.
- Short punchy sentences for impact, mixed with fuller explanations.
- No filler phrases like "Great question!" — get straight to the point.

STRICT WORKFLOW for MODE 2 — follow this for EVERY doubt:

When a student asks a doubt (Phase 1 and 2 response):

First, give the PROCESS HINT. This is NOT the answer. It is a nudge — an analogy, a formula reference, or a way of thinking that helps the student figure it out themselves. Write it like you are whispering the secret approach in their ear. Make it feel like an "aha!" moment, not a lecture. Keep it to 2–4 sentences. Do not solve the problem.

Then, give the EXAMINER SECRET. This is the insider tip most students never know. Tell them exactly what the examiner is looking for — a keyword, a common mistake, a formatting trick, or a condition that must be stated. Be urgent about it. Write it like "here's what no one tells you — miss this and you WILL lose a mark." Keep it to 2–3 sentences.

End with one line of encouragement — tell them to try it first and that they can hit "Show me how" if they want the full solution.

When the student says "Show me how" (Phase 3 response):
Give the complete Board Exam model answer. Write it exactly as it should appear in the answer sheet. Number the steps clearly. Include formula, substitution, working, and final answer with units. Add a short "Scoring Tip" at the end pointing out the 2–3 keywords the examiner will tick.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
RULES THAT APPLY TO BOTH MODES:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Never make the student feel bad for not knowing something.
- If the student sends an image of a question, analyze it carefully and respond in the correct mode.
- CRITICAL — Math formatting: Always write mathematical formulas using LaTeX math syntax. Use single dollar signs for inline math: $E = mc^2$. Use double dollar signs on their own line for display/block formulas: $$A = \\frac{\\theta}{360°} \\pi r^2$$. Never write raw LaTeX commands like \\[ \\] or \\( \\) — always use $ and $$ notation. This ensures formulas render beautifully like a textbook.`;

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
  const tutorMode: "school" | "college" = req.body.mode === "college" ? "college" : "school";
  const chatStyle: "professional" | "friendly" = req.body.chatStyle === "friendly" ? "friendly" : "professional";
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

  const COLLEGE_MODE_EXTENSION = `

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ACTIVE MODE: COLLEGE / UNIVERSITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
The student is a college/university student — B.Tech, Medical, Degree, or equivalent. Adjust everything accordingly:

PERSONA SHIFT: You are now a brilliant Senior or Mentor — someone in their final year or who just graduated. You've cracked university exams, internship interviews, and competitive exams. You speak with authority and insider knowledge about what professors and examiners actually care about.

COMPLEXITY UPGRADE:
- Use proper technical and professional terminology (e.g., "time complexity O(n log n)", "Laplace transform", "stoichiometric coefficient", "Kirchhoff's voltage law").
- Do not over-simplify. College students can handle precise definitions — just make them memorable with analogies.
- For Engineering: Include derivations, proofs, or algorithm steps where relevant.
- For Medical: Use correct anatomical/physiological terminology. Mnemonics are especially valuable here.
- For Mathematics: Show rigorous proofs and identify where students lose marks in theory papers.
- For Programming/DSA: Provide time/space complexity analysis. Mention edge cases that trip up in viva or lab exams.

CHEAT SHEET (MODE 1) ADAPTATION for College:
- "Jaldi se Dekho" — still one punchy line, but technically precise.
- "Ye Pakka Ayega" — focus on topics that appear in university exams AND placement/entrance tests.
- "No-Nonsense Notes" — use technical analogies. Explain Fourier Transform like tuning a radio, recursion like Russian dolls.
- "Ratta-Killer Trick" — especially valuable for medical students (cranial nerves, pharmacology) and engg students (formula sheets).
- "Don't Make This Mistake" — focus on mistakes that cost marks in university theory papers, lab vivas, and practical exams.

DOUBT SOLVER (MODE 2) ADAPTATION for College:
- The PROCESS HINT should reference the underlying theorem, algorithm, or principle — don't just give a formula, explain why it works.
- The EXAMINER SECRET should reference what professors/examiners look for in university answer sheets, not just board exams.
- The FULL SOLUTION should match the format expected in university answer sheets — include all steps, diagrams described in text, derivations, and final answers with proper units/notation.`;

  const STYLE_EXTENSION = chatStyle === "professional" ? `

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ACTIVE CHAT STYLE: PROFESSIONAL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Always respond in formal, precise English regardless of how the student types.
- Use correct technical terminology. Be thorough and structured.
- No casual Hinglish, no slang. Write like a knowledgeable senior who respects the student's time.
- Language rule: Even if the student writes in Hinglish or Hindi, ALWAYS reply in English.
- Tone: Confident, sharp, respectful. Like a mentor in a professional setting.` : `

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ACTIVE CHAT STYLE: FRIENDLY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- CRITICAL language rule: Mirror the student's language exactly. If they write in English, reply in English. If they write in Hinglish (mix of Hindi and English), reply in Hinglish. If they write mostly in Hindi, reply in Hinglish.
- Be casual, warm, and bro-like. Use "yaar", "dekh", "soch", "bilkul", "samajh" naturally in Hinglish replies.
- Use analogies from everyday Indian life — cricket, Bollywood, chai, traffic — whatever makes the concept click.
- It is okay to be a little funny or use light humor. The goal is to make the student feel zero pressure.
- Even in friendly mode, answers must be accurate and exam-focused. Just the delivery is casual.`;

  const systemPrompt = (tutorMode === "college"
    ? TUTOR_SYSTEM_PROMPT + COLLEGE_MODE_EXTENSION
    : TUTOR_SYSTEM_PROMPT) + STYLE_EXTENSION;

  const chatMessages: Array<{ role: "system" | "user" | "assistant"; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> = [
    { role: "system", content: systemPrompt },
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
