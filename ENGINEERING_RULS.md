# Engineering Rules

## 절대 원칙

- 기능 구현보다 설계를 우선한다.
- MVP를 먼저 완성한다.
- 모든 API는 테스트 가능한 구조여야 한다.
- 외부 의존성은 인터페이스로 분리한다.
- YouTube 관련 로직은 services/youtube 내부에만 존재한다.
- OpenAI 관련 로직은 services/openai 내부에만 존재한다.
- Make.com은 비즈니스 로직을 가지지 않는다.

## 코딩 스타일

- TypeScript 사용
- Fastify 사용
- zod로 Request/Response 검증
- biome로 포맷팅
- dotenv 사용
- 환경변수 외 하드코딩 금지

## 디렉토리 구조

src/
api/
routes/
services/
repositories/
domain/
types/
utils/

## 테스트

- Mock 데이터를 먼저 작성
- 실제 API는 마지막에 연결
- 각 Service는 독립적으로 실행 가능해야 함
