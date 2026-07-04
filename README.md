# Short Transcript

Fastify API for researching YouTube Shorts through a single HTTP request.

## Environment

```bash
OPENAI_API_KEY=
OPENAI_MODEL=
PORT=3000
NGROK_BASE_URL=
```

When `OPENAI_API_KEY` and `OPENAI_MODEL` are set, the API calls OpenAI from
Node. Without them, local development uses the mock analyzer.

## Local Development

```bash
npm run dev
```

```bash
ngrok http 3000
```

Make에서는 아래 URL을 호출한다.

```text
https://xxxxx.ngrok-free.app/api/shorts/research
```
