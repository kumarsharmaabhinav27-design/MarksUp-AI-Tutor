# MarkUp AI Tutor

## Overview

An AI-powered tutoring web app designed for Class 10 Board Exam students (CBSE/ICSE). It guides students through a 3-phase learning workflow: Process Hint, Examiner Secret, and Full Solution — instead of giving answers directly.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/markup-tutor)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Styling**: Tailwind CSS v4 + shadcn/ui components

## Architecture

- **Frontend** (artifacts/markup-tutor): React + Vite app with warm amber/golden theme. Uses wouter for routing, TanStack React Query for data fetching, SSE for streaming AI responses.
- **Backend** (artifacts/api-server): Express 5 API server with tutor routes. Uses OpenAI for AI tutoring responses with a carefully crafted system prompt.
- **Database**: PostgreSQL with conversations and messages tables. Messages have a `phase` field to track hint/secret/solution phases.
- **AI Integration**: OpenAI via Replit AI Integrations proxy (no API key needed). Uses gpt-5.2 with streaming for real-time responses.

## Key Features

- 3-phase tutoring workflow (Hint → Examiner Secret → Full Solution)
- Subject-based organization (Math, Science, English, Social Science, Hindi)
- Board Exam tips and examiner insights
- Streaming AI responses with markdown rendering
- Image upload support for question photos
- Conversation history with sidebar navigation

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Database Schema

- **conversations**: id, title, subject, created_at
- **messages**: id, conversation_id, role, content, phase, created_at

## API Endpoints

- `GET /api/tutor/subjects` — list available Class 10 subjects
- `GET /api/tutor/exam-tips` — get random exam tips (optional ?subject= filter)
- `GET /api/tutor/conversations` — list all conversations
- `POST /api/tutor/conversations` — create new conversation
- `GET /api/tutor/conversations/:id` — get conversation with messages
- `DELETE /api/tutor/conversations/:id` — delete conversation
- `GET /api/tutor/conversations/:id/messages` — list messages
- `POST /api/tutor/conversations/:id/messages` — send message (SSE streaming response)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
