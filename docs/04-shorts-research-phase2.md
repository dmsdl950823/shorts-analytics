# Phase 2 Refactor Request: Notion DB + Reliable Hook Extraction

## Context

현재 프로젝트는 `/api/shorts/research` API를 통해 YouTube Shorts URL을 분석하고 있다.

현재 흐름:

Make.com
→ Node API
→ YouTube metadata/comments/transcript 수집
→ OpenAI 분석
→ JSON response
→ Google Sheets 업데이트

Phase 2에서는 Google Sheets 중심 구조를 버리고, Notion Database 중심으로 이전한다.

---

# Phase 2 Goals

## 1. Notion Database로 저장소 이전

Google Sheets는 더 이상 메인 저장소로 사용하지 않는다.

앞으로는 Notion Database에 URL이 추가되면, Node API가 해당 Notion DB의 신규 항목을 읽고 분석한 뒤 같은 Notion 페이지에 결과를 업데이트한다.

Make.com은 가능하면 단순 트리거 역할만 한다.

---

## 2. 실제 스크립트 기반 Hook 추출

현재 문제:

OpenAI가 실제 영상에 존재하지 않는 문장을 hook으로 만들어내고 있다.

이 문제를 해결하기 위해 hook 관련 필드를 분리한다.

- actualHook: 실제 transcript 첫 구간에서 추출한 문장
- hookFormula: actualHook을 추상화한 공식
- hookType: 후킹 유형
- recommendedHooks: 같은 공식을 활용한 추천 후킹 문구

중요:

actualHook은 절대 창작하지 않는다.

actualHook은 반드시 transcript에서 실제 존재하는 문장이어야 한다.

transcript가 없으면 actualHook은 null이어야 한다.

---

# Notion Database Schema

Notion DB에는 아래 필드를 사용한다.

## Input Fields

- URL
  - type: url
  - required

- Status
  - type: select
  - values:
    - NEW
    - PROCESSING
    - DONE
    - FAILED
    - SKIPPED

- Category
  - type: select

- Sub Category
  - type: rich_text

---

## Video Metadata Fields

- Title
  - type: title or rich_text

- Channel
  - type: rich_text

- Thumbnail
  - type: url

- Duration
  - type: number

- View Count
  - type: number

---

## Transcript Fields

- Has Transcript
  - type: checkbox

- Transcript Source
  - type: select
  - values:
    - youtube-caption
    - generated
    - unavailable

- Transcript Full Text
  - type: rich_text

- First 3 Sec Script
  - type: rich_text

- First 5 Sec Script
  - type: rich_text

---

## Analysis Fields

- Summary
  - type: rich_text

- Actual Hook
  - type: rich_text

- Hook Formula
  - type: rich_text

- Hook Type
  - type: select
  - values:
    - 질문형
    - 충격형
    - 공감형
    - 비교형
    - 실험형
    - 문제제기형
    - 반전형
    - 정보형
    - 없음

- First 3 Sec Analysis
  - type: rich_text

- Structure
  - type: rich_text

- Emotion
  - type: rich_text

- CTA
  - type: rich_text

- Reason
  - type: rich_text

- Recommended Hooks
  - type: rich_text

- Ideas
  - type: rich_text

---

## Management Fields

- Source URL Hash
  - type: rich_text

- Analyzed At
  - type: date

- Error
  - type: rich_text

---

# Environment Variables

Add these environment variables.

```env
NOTION_API_KEY=
NOTION_SHORTS_DATABASE_ID=
OPENAI_API_KEY=
PORT=3000
```

---

# Required Node Changes

## 1. Add Notion SDK

Install:

```bash
npm install @notionhq/client
```

---

## 2. Add Notion Service

Create:

```txt
src/services/notion/notion.service.ts
```

Responsibilities:

- query pending pages
- check duplicate URL
- update page status
- update page with analysis result
- mark failed with error message

Required methods:

```ts
queryPendingShorts(limit: number): Promise<NotionShortsPage[]>

markProcessing(pageId: string): Promise<void>

markDone(pageId: string, result: ShortsResearchResult): Promise<void>

markFailed(pageId: string, error: string): Promise<void>

findByUrlHash(urlHash: string): Promise<NotionShortsPage | null>
```

---

## 3. Add Pending Processor API

Create endpoint:

```http
POST /api/shorts/process-pending
```

Request:

```json
{
  "limit": 5
}
```

Behavior:

1. Query Notion DB where Status = NEW
2. Sort by created time desc
3. Limit by request.limit
4. For each page:
   - mark Status = PROCESSING
   - read URL
   - normalize URL
   - generate URL hash
   - check duplicate
   - run shorts research
   - update Notion page
   - mark Status = DONE
5. On failure:
   - mark Status = FAILED
   - write Error

Response:

```json
{
  "success": true,
  "processed": 3,
  "failed": 1,
  "skipped": 1,
  "results": []
}
```

---

# Duplicate URL Rule

Duplicate detection must use normalized URL hash.

Implement utility:

```txt
src/utils/url-normalizer.ts
src/utils/hash.ts
```

Rules:

- YouTube Shorts URL and watch URL pointing to same video must be treated as same.
- Extract videoId from:
  - youtube.com/shorts/{id}
  - youtube.com/watch?v={id}
  - youtu.be/{id}
- urlHash should be generated from videoId.

If a DONE page already exists with same hash:

- mark current page as SKIPPED
- write Error: "Duplicate URL"
- do not call OpenAI

---

# Transcript Structure Update

Current transcript handling is not strict enough.

Update transcript shape:

```ts
type ShortsTranscript = {
  available: boolean;
  source: "youtube-caption" | "generated" | "unavailable";
  fullText: string | null;
  segments: {
    startSeconds: number;
    endSeconds: number;
    text: string;
  }[];
  first3SecText: string | null;
  first5SecText: string | null;
};
```

Rules:

- first3SecText must be generated from transcript segments with startSeconds <= 3
- first5SecText must be generated from transcript segments with startSeconds <= 5
- If transcript is unavailable:
  - available=false
  - fullText=null
  - first3SecText=null
  - first5SecText=null
  - segments=[]

---

# OpenAI Analysis Update

Update analysis output schema.

```ts
type ShortsAnalysis = {
  summary: string;
  category: string;
  subCategory: string;
  actualHook: string | null;
  hookFormula: string | null;
  hookType:
    | "질문형"
    | "충격형"
    | "공감형"
    | "비교형"
    | "실험형"
    | "문제제기형"
    | "반전형"
    | "정보형"
    | "없음";
  first3Sec: string;
  structure: string;
  emotion: string;
  cta: string;
  reason: string;
  recommendedHooks: string[];
  ideas: string[];
};
```

---

# Critical OpenAI Prompt Rules

The prompt must strongly distinguish actual extracted text from generated suggestions.

Rules:

- actualHook must be copied only from transcript.first3SecText or transcript.first5SecText.
- Do not invent actualHook.
- If there is no transcript, actualHook must be null.
- If actualHook is null, hookFormula must also be null.
- recommendedHooks may be generated.
- recommendedHooks must be clearly based on the inferred topic/category.
- hookFormula must abstract the actualHook, not the video title.
- If transcript is unavailable, explain the limitation in reason.

---

# Prompt Direction

The model should behave as a Korean Shorts planner.

Avoid translation tone.

Use natural Korean.

Do not say things like:

- "결과를 먼저 보여주고"
- "가능한 교훈"
  unless it is actually in the script.

Use concrete Korean creator language.

---

# Example

If transcript.first3SecText is:

```txt
"여기 아직도 모르는 사람 많더라구요"
```

Then:

```json
{
  "actualHook": "여기 아직도 모르는 사람 많더라구요",
  "hookFormula": "아직도 모르는 사람이 많은 장소/정보",
  "hookType": "정보형",
  "recommendedHooks": [
    "여기 아직도 안 가본 사람 많더라구요",
    "이 집 모르면 진짜 손해예요",
    "동네 사람만 아는 곳인 줄 알았는데요"
  ]
}
```

If transcript is unavailable:

```json
{
  "actualHook": null,
  "hookFormula": null,
  "hookType": "없음",
  "reason": "Transcript가 없어 실제 첫 문장은 확인할 수 없고, 제목과 메타데이터만 기반으로 분석했습니다."
}
```

---

# Keep Existing API

Keep existing endpoint:

```http
POST /api/shorts/research
```

This endpoint should still work for direct testing.

It should return:

```json
{
  "success": true,
  "video": {},
  "comments": [],
  "transcript": {},
  "analysis": {},
  "error": null
}
```

---

# Add New API

Add:

```http
POST /api/shorts/process-pending
```

This is the main API for Phase 2.

Make.com or manual curl can call this endpoint.

Example:

```bash
curl -X POST http://127.0.0.1:3000/api/shorts/process-pending \
  -H "content-type: application/json" \
  -d '{"limit":5}'
```

---

# Make.com Phase 2 Flow

Make.com should become very simple.

Possible flow:

```txt
Scheduler or manual trigger
↓
HTTP POST /api/shorts/process-pending
```

No Google Sheets.

No OpenAI module.

No JSON parsing in Make.

Node handles everything.

---

# Error Handling

Do not crash the whole batch if one page fails.

Each page should be processed independently.

If one fails:

- mark only that page FAILED
- continue next page

The API response should include failure details.

---

# Logging

Log these:

- pending page count
- processing page URL
- duplicate detected
- transcript available/unavailable
- OpenAI start/end
- Notion update success/failure
- total duration

---

# Acceptance Criteria

Phase 2 is complete when:

- A new page can be added to Notion DB with only URL and Status=NEW.
- Calling `/api/shorts/process-pending` with limit=5 processes recent NEW pages.
- Node updates Notion fields with video metadata.
- Node updates Notion fields with transcript status.
- Node updates Notion fields with actualHook only when transcript exists.
- Node does not invent actualHook.
- Node extracts hookFormula only from actualHook.
- Node creates recommendedHooks separately.
- Duplicate URLs are skipped.
- Status changes correctly:
  - NEW → PROCESSING → DONE
  - NEW → PROCESSING → FAILED
  - NEW → SKIPPED
- Existing `/api/shorts/research` still works.
