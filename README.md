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

`npm run dev`를 실행한 뒤 시작 화면에서 테스트용 이메일·비밀번호로 가입하세요. 로그아웃 후 같은 정보로 다시 로그인할 수 있습니다. 같은 브라우저에서 두 계정을 번갈아 로그인하면 팀 참여와 할 일 패스도 확인할 수 있습니다.

개인 투두, 일일 계획, 성적표와 프로필은 계정별로 브라우저에 저장됩니다. 팀과 초대 코드는 같은 브라우저의 로컬 계정 간에 공유됩니다. 이전 버전에서 가입한 프로필은 마지막에 사용한 이메일로 가입하면서 로컬 비밀번호를 만들면 기록이 이어집니다. 로컬 테스트에는 실제 서비스에서 사용하는 비밀번호를 입력하지 마세요.

### 백엔드 연결

개발 중에는 Vite가 `/somtodo/rest/*` 요청을 Tomcat으로 전달합니다. 브라우저에서 같은 출처로 요청하므로 CORS 설정 없이 세션 쿠키를 사용할 수 있습니다.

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
