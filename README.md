# 솜투두: 대학생 키우기 — web

> 2026 데이터베이스프로그래밍 (01) 06팀 **솜이사** 팀 프로젝트

개인 과제와 팀 프로젝트의 할 일을 관리하고, 오늘의 수행 결과에 따라 캐릭터를 성장시키는 웹앱의 **프론트엔드** 저장소입니다.
백엔드는 [som24-dbp/server](https://github.com/som24-dbp/server)에 있습니다.

## 주요 기능

| 메뉴 | 기능 |
| --- | --- |
| 홈 | 오늘 계획 확정, 휴식일 지정, 하루 마치기, 성적표 |
| 내 투두 | 개인 할 일 등록·수정·삭제, 우선순위 점수순 목록, 검색·필터 |
| 팀플 | 팀 만들기·초대 코드 참여, 팀 작업 관리, 할 일 패스 |
| 성장 기록 | 날짜별 성적표, 미완료 이월 |

## 기술 스택

- React + TypeScript + Vite
- 서버 통신: `fetch` (JSON, `/rest/...` API)
- 디자인: Figma 와이어프레임 기준 픽셀 아트 스타일

## 시작하기

### 필요한 것

- Node.js 20.19 이상(20.x) 또는 22.12 이상
- VS Code
- API 연동을 개발할 때는 백엔드 서버 실행 (Eclipse + Tomcat, `http://localhost:8080/somtodo`)

### 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:5173` 접속

### API 없이 로컬에서 확인하기

시작 화면에서 LOGIN을 누르고 팀장 계정 `test@gmail.com` 또는 팀원 계정 `test2@gmail.com`으로 로그인하세요. 두 계정의 비밀번호는 `1234`입니다. 두 계정은 팀플의 **데베프** 팀을 공유하며, **발표하기** 과제는 팀장에게 배정됩니다.

JOIN에서 새 로컬 계정을 만들 수도 있습니다. 개인 투두, 일일 계획, 성적표와 프로필은 계정별로 브라우저에 저장됩니다. 팀과 초대 코드는 같은 브라우저의 로컬 계정 간에 공유됩니다.

### 백엔드 연결

개발 중에는 Vite가 `/somtodo/api/*`, `/somtodo/rest/*` 요청을 Tomcat으로 전달합니다. 배포 환경에서는 `vercel.json`의 rewrite가 `/somtodo/*` 요청을 Render 백엔드로 전달합니다. 브라우저에서 같은 출처로 요청하므로 CORS 설정 없이 세션 쿠키를 사용할 수 있습니다. Tomcat 기본 주소는 `http://localhost:8080`입니다. 배포된 백엔드로 테스트할 때는 `.env.local`에 `SOMTODO_BACKEND_URL=https://somtodo-backend.onrender.com`을 설정하고 Vite를 다시 실행하세요.

```js
import { listTodos } from './src/api/todo'

const todos = await listTodos()
```

API 목록과 주고받는 데이터 형식은 server 저장소 README를 확인하세요.

### 배포용 빌드

빌드 전에 TypeScript 타입 검사를 실행합니다. 타입 검사만 실행하려면 `npm run typecheck`를 사용합니다.

```bash
npm run build
```

생성된 `dist/` 안의 파일을 server 저장소의 `src/main/webapp/`에 복사한 뒤 `http://localhost:8080/somtodo/`에 접속합니다. 빌드 산출물은 상대 경로로 로드하고, 메뉴 주소는 `#/todos`처럼 해시를 사용해 Tomcat에서 별도 라우팅 설정 없이 새로고침할 수 있습니다.

## 폴더 구조

```
src/
  api/          # 공통 JSON 요청과 투두 목록 API
  components/   # 공통 UI를 추가할 위치
  layouts/      # 공통 메뉴와 콘텐츠 레이아웃
  pages/        # 화면 경로와 메뉴 정의
  assets/       # 이미지 리소스를 추가할 위치
  styles/       # 색상·폰트 CSS 변수
```

## 협업 규칙

### 브랜치

- `main`: 항상 실행되는 상태 유지. **직접 push 금지**
- 작업 브랜치: `종류/작업내용`
  - 예: `feat/todo-list`, `feat/team-pass`, `fix/plan-confirm`, `style/menu-bar`

### 작업 순서

1. 작업 전 `git pull origin main`
2. 브랜치 만들기 → 작업 → 커밋
3. PR 올리기 → 팀원 1명 확인 → merge
4. merge된 브랜치는 삭제

### 커밋 메시지

```
feat: 오늘 계획 확정 화면 추가
fix: 상태 드롭다운 선택값 반영 안 되는 문제 수정
style: 메뉴바 위치 조정
refactor: 할 일 행 컴포넌트 분리
docs: README 실행 방법 추가
```

## 팀원

| 이름 | 역할 |
| --- | --- |
| 안정현 | 프론트엔드 |
| 이예진 | 프론트엔드, DB |
| 황윤하 | 백엔드 |
| 조유진 | 백엔드 · 테스트 · 보고서 |

### Google 로그인

Google Cloud에서 웹 애플리케이션용 OAuth 클라이언트를 만들고 승인된 JavaScript 원본에 개발 주소(예: `http://localhost:5173`)와 배포 주소를 등록합니다. `.env.local`에 `VITE_GOOGLE_CLIENT_ID`를 설정한 뒤 Vite를 재시작합니다. 배포 시에도 빌드 전에 설정하세요. 값이 없으면 버튼이 표시되지 않습니다. 클라이언트 보안 비밀번호는 넣지 마세요.

브라우저에서 Google ID 토큰을 검증하고 Google 계정 ID별로 로컬 프로필을 저장합니다. 기존 이메일 계정과 자동 연결하지 않습니다. 서버 세션은 생성하지 않으며, 보호된 API에는 서버 측 인증이 필요합니다.
