# Refactoring Request

기존 프로젝트는 이미 Fastify 기반으로 생성되어 있으며,
기본 API(`/api/shorts/research`)도 구현되어 있다.

이번 작업은 Make.com과 연동하기 위한 리팩토링이다.

절대로 프로젝트를 새로 만들지 않는다.

기존 구조를 유지하면서 필요한 부분만 수정한다.

---

# Goal

Make.com이 HTTP Request 하나만으로 사용할 수 있는 API를 만든다.

Make에서는

Google Sheets

↓

HTTP Request

↓

Google Sheets Update

이 3단계만 사용한다.

OpenAI 호출도 Node 내부에서 수행한다.

Make에서는 OpenAI를 직접 호출하지 않는다.

---

# Local Development

현재 개발환경은

http://127.0.0.1:3000

이다.

하지만 Make에서는 localhost를 호출할 수 없으므로

개발 환경에서는 ngrok을 사용한다.

즉

Node

↓

127.0.0.1:3000

↓

ngrok

↓

https://xxxxx.ngrok-free.app

↓

Make.com

구조로 개발한다.

코드 내부에서는 localhost 또는 ngrok URL을 절대로 하드코딩하지 않는다.

---

# Environment

.env

OPENAI_API_KEY=

PORT=3000

NGROK_BASE_URL=

(선택)

NGROK_BASE_URL은 실제 코드에서 사용하지 않아도 된다.

문서용으로만 관리한다.

---

# API

POST

/api/shorts/research

Request

{
"url":"https://www.youtube.com/shorts/xxxxx",
"language":"ko"
}

---

Response

반드시 아래 구조를 유지한다.

{
"success": true,

    "data": {

        "video":{

            "title":"",

            "thumbnail":"",

            "channel":"",

            "duration":0,

            "viewCount":0
        },

        "comments":[

        ],

        "transcript":null,

        "analysis":{

            "summary":"",

            "hook":"",

            "hookType":"",

            "first3Sec":"",

            "structure":"",

            "emotion":"",

            "cta":"",

            "reason":"",

            "ideas":[]
        }

    },

    "error":null

}

---

# Make.com Compatibility

응답은

application/json

으로 반환한다.

모든 필드는 null 또는 빈 배열이라도 반드시 존재해야 한다.

필드명을 변경하지 않는다.

---

# Refactoring Rules

기존 Route를 삭제하지 않는다.

Service Layer를 수정한다.

외부 API 호출은 Service Layer에만 존재한다.

OpenAI Prompt도 Service Layer 내부에 위치한다.

Route에서는 Service만 호출한다.

---

# Logging

Fastify Logger 사용

요청 시간

응답 시간

에러

OpenAI 응답 시간

을 로그로 남긴다.

---

# Error Handling

외부 API 실패

OpenAI 실패

Transcript 없음

댓글 없음

등은

500을 반환하지 않는다.

가능한 정상 응답으로 반환한다.

예)

transcript=null

comments=[]

analysis.reason="Transcript unavailable"

---

# ngrok

README.md에 아래 내용을 추가한다.

## Local Development

npm run dev

ngrok http 3000

Make에서는

https://xxxxx.ngrok-free.app/api/shorts/research

를 호출한다.

---

# Important

절대로 Make.com을 고려하여 비즈니스 로직을 작성하지 않는다.

Node API가 중심이다.

Make는 단순 HTTP Client이다.

Node가 모든 로직을 가진다.

---

# Final Goal

Google Sheets

↓

Make

↓

HTTP

↓

Node API

↓

OpenAI

↓

Response(JSON)

↓

Google Sheets Update

이 흐름이 완성되는 것이 목표이다.
