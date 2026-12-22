# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, Codex 등) when working with code in this repository.

프롬프트를 입력하면 AI(Anthropic Claude / Google Gemini)가 React 컴포넌트 코드를 생성하고, `react-live`로 즉시 미리보기를 보여주는 앱. UI 텍스트와 커밋 메시지는 한국어다.

## 명령어

패키지 매니저와 서버 런타임은 **bun**이다.

```bash
bun install
bun run dev          # API 서버(bun, :3002) + vite(:5173) 동시 실행
bun run server       # API 서버만 (bun --watch)
bun run build        # tsc -b && vite build
bun run lint
bun run test         # vitest run (전체)
bun run test:watch
bunx vitest run server/fallback.test.ts            # 단일 파일
bunx vitest run -t "첫 모델이 실패하면"              # 테스트 이름으로 필터
```

API 키는 `.env`의 `ANTHROPIC_API_KEY` / `GOOGLE_API_KEY`로 주거나 UI에서 직접 입력한다. (README가 언급하는 `.env.example`은 저장소에 없다.)

## 아키텍처

두 프로세스로 구성된다. 브라우저의 `/api/*` 요청은 `vite.config.ts`의 proxy가 `localhost:3002`의 Bun 서버로 넘긴다.

- **`server/index.ts`**: `Bun.serve` 단일 파일. `GET /api/config`(서버 env 키 보유 여부만 노출), `POST /api/generate`(프롬프트 → 코드). 키 우선순위는 클라이언트가 보낸 키 > 서버 env 키. provider 기본값은 `anthropic`.
- **`server/generator.ts`, `server/fallback.ts`**: `Bun.serve` 같은 부수효과가 없는 순수 함수 모듈. 단위 테스트가 가능하도록 일부러 `index.ts`에서 분리했으니, 새 로직도 순수 함수는 이쪽에 두고 테스트를 붙인다. `fallback.ts`의 `withModelFallback`은 Google 모델 목록(`GOOGLE_MODELS`)을 앞에서부터 시도한다.
- **프런트엔드**: `useComponentGenerator` 훅이 `/api/generate` 호출과 결과 목록 상태(`components`, 최신순)를 관리한다. `App.tsx`가 provider/API 키 상태를 갖고 `PromptInput`, `ComponentCard`(→ `LivePreview` / `CodeView`)를 조합한다.

### 생성 코드 계약 (수정 시 함께 맞춰야 함)

`SYSTEM_PROMPT`(`server/index.ts`), `ensureRenderCall`(`server/generator.ts`), `LivePreview`의 `<LiveProvider noInline>`는 하나의 계약으로 묶여 있다.

- 생성 코드는 `import` 없이 전역 `React`를 쓰고, 순수 JS(TS 문법 금지)이며, 끝에 `render(<Component />)`를 호출해야 한다. `noInline` 모드의 react-live는 `render(...)`가 있어야만 그린다.
- 모델이 `render` 호출을 빼먹으면 `ensureRenderCall`이 첫 컴포넌트 선언을 찾아 자동 주입하고, `stripCodeFences`가 마크다운 코드펜스를 제거한다.
- 서버 에러 매핑: 에러 메시지에 `503`/`429`가 포함되면 한국어 안내와 해당 상태 코드로 변환한다(문자열 매칭 방식).

### 스타일

`src/App.css`가 모든 스타일을 담고 `src/index.css`는 전역 리셋과 배경만 담는다(CSS 모듈/라이브러리 없음). 디자인은 클래식 데스크톱(Mac OS 풍) 레트로 테마이며 폰트는 `index.html`에서 jsDelivr CDN의 Galmuri를 불러온다. 색상·그림자 토큰은 `App.css`의 `:root`에 있다. 창 모양 UI는 공통 `.window` / `.window-title` / `.window-body` 클래스를 재사용한다.

## 테스트

`vitest`는 `vite.config.ts`에서 설정하며 `src/**/*.test.{ts,tsx}`와 `server/**/*.test.ts`를 모두 jsdom 환경으로 실행한다. 컴포넌트 테스트는 Testing Library를 쓰고 버튼 이름(`컴포넌트 생성`, `생성 중...`)으로 조회하므로 해당 UI 문구를 바꾸면 테스트도 고쳐야 한다.

## 저장소 규칙

- 커밋은 `.claude/skills/commit` 스킬을 따른다: 한국어 `feat/fix/refactor/chore: 요약` 형식, 목적별로 분리, `git add -A` 금지.
- `.agents/*`는 gitignore 대상이며 `.agents/skills/`만 공유된다.
