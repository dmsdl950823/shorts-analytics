# Architecture Update (Revision 2)

## Background

기존 프로젝트는 Make.com에서 OpenAI를 호출하도록 설계되어 있었다.

하지만 프로젝트가 확장되면서 다음 문제가 발생하였다.

- Prompt를 Git으로 관리할 수 없다.
- Prompt 버전 관리가 어렵다.
- Make에 비즈니스 로직이 들어간다.
- 웹 서비스에서도 동일한 AI를 재사용할 수 없다.
- 테스트 및 디버깅이 어렵다.

따라서 AI 분석을 Node API 내부로 이동한다.

---

# New Architecture

Google Sheets

↓

Make.com

↓

HTTP Request

↓

Node API

↓

YouTube Collector

↓

OpenAI Analyzer

↓

JSON Response

↓

Google Sheets Update

Make는 단순 HTTP Client 역할만 수행한다.

모든 비즈니스 로직은 Node API 내부에서 처리한다.

---

# Responsibilities

## Make.com

담당

- Google Sheets Watch
- HTTP Request
- Google Sheets Update

절대로

- Prompt 작성
- OpenAI 호출
- JSON Parsing
- YouTube 분석

을 수행하지 않는다.

---

## Node API

Node API가 모든 로직을 가진다.

### YouTube

- Metadata 수집
- Comments 수집
- Transcript(Optional)

### AI

- Prompt 생성
- OpenAI 호출
- JSON Parsing
- Error Handling

### Response

Google Sheets가 그대로 사용할 수 있는 JSON 생성

---

# Folder Structure

src/

    routes/

    services/

        youtube/

            metadata.service.ts

            comments.service.ts

            transcript.service.ts

        openai/

            openai.service.ts

    prompts/

        shorts-analysis.prompt.ts

    types/

    utils/

---

# API

POST

/api/shorts/research

Request

{
"url":"https://youtube.com/shorts/xxxx",

    "language":"ko"

}

---

Response

{
"success":true,

    "video":{

        "title":"",

        "thumbnail":"",

        "channel":"",

        "duration":0,

        "viewCount":0

    },

    "comments":[

    ],

    "transcript":{

        "fullText":"",

        "segments":[

        ]

    },

    "analysis":{

        "summary":"",

        "hook":"",

        "hookType":"",

        "first3Sec":"",

        "structure":"",

        "emotion":"",

        "cta":"",

        "reason":"",

        "ideas":[

        ]

    },

    "error":null

}

---

# OpenAI

OpenAI는 반드시 Node API에서 호출한다.

Prompt는

src/prompts

에서 관리한다.

Prompt는 하드코딩하지 않는다.

Prompt 수정은 Git으로 관리한다.

---

# Prompt Strategy

Prompt는 앞으로 버전 관리한다.

예)

shorts-analysis.v1.ts

shorts-analysis.v2.ts

rewrite-script.v1.ts

trend-analysis.v1.ts

Prompt는 서비스에서 직접 작성하지 않는다.

---

# Make.com

HTTP Request만 수행한다.

POST

/api/shorts/research

Body

{
"url":"{{GoogleSheet.URL}}",

    "language":"ko"

}

Response를 그대로 Google Sheets에 저장한다.

Make에서는 AI를 전혀 모른다.

---

# Logging

Node는 다음을 로그로 남긴다.

- Request
- YouTube 수집 시간
- OpenAI 응답 시간
- 전체 처리 시간
- Error

---

# Error Handling

Transcript가 없어도 실패하지 않는다.

comments가 없어도 실패하지 않는다.

OpenAI가 실패하면

analysis를 null로 반환한다.

HTTP Status는 가능한 200을 유지한다.

error 필드에 실패 원인을 작성한다.

---

# Development Principle

Node가 프로젝트의 중심이다.

Make는 자동화 도구이다.

비즈니스 로직은 Node에서만 작성한다.

---

# Future Features

Node에서 모두 구현한다.

- Rewrite Script

- Hook Generator

- Thumbnail Analysis

- Trend Analysis

- Competitor Comparison

- My Style Generator

Make는 수정하지 않는다.

---

# Goal

Google Sheets에 URL 하나만 입력하면

Node API가

- YouTube 분석
- AI 분석
- JSON 생성

까지 수행한다.

Make는 결과를 Google Sheets에 저장하는 역할만 수행한다.
