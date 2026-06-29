# Mater-Talk-2-Machine

A Next.js app that uses the `ai` package and the Vercel AI Gateway to run Groq-powered chat with live token metrics.

## Setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create a `.env` file in the project root if it does not already exist.

3. Add your Groq API key in `.env`:

   ```env
   GROQ_API_KEY=your_api_key_here
   ```

   The existing project now uses `GROQ_API_KEY` in `app/api/chat/route.ts` to connect directly to Groq.

## Run locally

```bash
pnpm dev
```

Open `http://localhost:3000` to use the chat app.

## Notes

- The API route is located at `app/api/chat/route.ts`.
- The chat model is configured in `lib/chat.ts` as `openai/gpt-oss-120b`.
- `.env` is ignored by Git via `.gitignore`, so your API key stays private.
