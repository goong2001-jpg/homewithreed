# 인수인계 — 우리집 하루수입 가계부 (couple-budget)

> 마지막 정리: **2026-12-13 · v26** · 이 문서는 다음 작업자(사람이든 다른 AI 모델이든)가
> 이 앱을 처음 보고도 안전하게 이어서 고칠 수 있게 쓴 것이다. 작업 전에 끝까지 읽는다.

---

## 0. 새 채팅 시작 문구 (그대로 복사해서 붙여넣기)

```
homewithreed 저장소의 couple-budget(우리집 하루수입 가계부) 작업을 이어서 해줘.

1. 먼저 couple-budget/HANDOFF.md 를 끝까지 읽고, couple-budget/CHANGELOG.md 맨 위 항목으로 현재 버전을 확인해줘.
2. HANDOFF.md 의 "꼭 지킬 규칙"을 그대로 따라줘. 특히
   - 사용자 데이터(localStorage 키·Firestore 경로·id 형식)는 절대 바꾸거나 지우지 말 것
   - 커밋 첫 줄은 "vNN: 무엇을 바꿨는지", 본문은 "- " 목록
   - CHANGELOG.md 는 손대지 말 것 (배포 후 자동 기록됨), 푸시 전에 git pull --rebase
   - 기본 브랜치 claude/intelligent-cannon-txjx76 로 PR → squash 병합 → 배포 성공까지 확인
3. 읽은 뒤에 ① 현재 버전 ② 마지막 배포 성공 여부 ③ 남은 일 을 3줄로 알려주고 내 지시를 기다려줘.

답은 한국어 반말로, 폰에서 읽기 좋게 짧게. 결론 먼저.
```

---

## 1. 한눈에

| 항목 | 값 |
|---|---|
| 무엇 | 부부(+자녀) 가계부. 월 수입을 **그 달의 실제 일수로 나눠 "하루 수입"**으로 보여주고, 돼지저금통이 비어가는 모양으로 형편을 보여준다 |
| 저장소 · 폴더 | `goong2001-jpg/homewithreed` · `couple-budget/` (한 저장소에 앱 ~20개가 폴더별로 들어 있다) |
| 기본 브랜치 (= 배포 브랜치) | `claude/intelligent-cannon-txjx76` — 이름이 이상해 보여도 **이게 main 이다** |
| 작업 브랜치 | 세션이 정해주는 이름을 쓴다. 지금까지는 `claude/couple-income-budget-app-9bvca4` |
| 배포 주소 | https://goong2001-jpg.github.io/homewithreed/couple-budget/ |
| 버전 확인 주소 | https://goong2001-jpg.github.io/homewithreed/couple-budget/version.json (배포 때 자동 생성, v16부터) |
| 배포 방식 | 기본 브랜치에 들어오면 GitHub Actions `deploy.yml` 이 자동 실행: 전체 앱 테스트(`ci.yml`) → 전체 앱 빌드 → GitHub Pages 배포 → 이 앱 CHANGELOG 자동 기록 |
| 현재 버전 확인 | ① `couple-budget/CHANGELOG.md` 맨 위 ② 위 version.json 의 `version` ③ `git log --first-parent -1 -- couple-budget` |
| 기술 | CRA(react-scripts 5) · React 19 · TypeScript 4.9 · Node 22(CI) · firebase 11 · xlsx · 서버 없음 |
| 외부 서비스 | **GitHub Pages**(호스팅) · **GitHub Actions**(테스트·배포·이력) · **Firebase Firestore**(선택, *사용자 본인 프로젝트*, 실시간 동기화) · 브라우저 Web Share(카톡 공유). 구글 시트·외부 API·결제 없음 |
| 비밀값 | 저장소·Actions 에 **이 앱 전용 비밀값은 없다**. Actions 는 기본 `GITHUB_TOKEN` 만 쓴다. Firebase 설정과 *우리집 코드*는 사용자가 **앱 안에서** 입력하고 그 폰 localStorage(`couple_budget_settings`)에만 있다 |
| 사용자 | 저장소 주인 부부. 둘 다 **폰 브라우저(홈 화면에 추가)**로 쓴다. 코딩은 안 한다 |

---

## 2. 꼭 지킬 규칙

### 2-1. 지우면 안 되는 데이터 (사용자 기록이 날아간다)

데이터는 서버가 아니라 **각 폰의 localStorage** 와 (동기화 켠 경우) **사용자 본인의 Firestore** 에 있다.
코드에서 이름 하나만 바꿔도 이미 쌓인 기록이 "안 보이게" 된다. 복구도 어렵다.

- **localStorage 키** (`src/utils/storage.ts` 의 `KEYS`) — 이름 변경·삭제 금지
  `couple_budget_persons` · `couple_budget_incomes` · `couple_budget_fixed` · `couple_budget_expenses` · `couple_budget_gifts` · `couple_budget_budgets` · `couple_budget_settings` · `couple_budget_seeded_room`
  그리고 **이 폰 전용** `couple_budget_device` (`src/utils/device.ts`, v17) — 이 폰 주인·'아니에요'라고 한 반복 지출. **동기화·백업에 넣지 않는다** (기기의 성질이라 넘기면 두 폰이 서로 덮어쓴다)
- **이 폰 전용 캐시 `couple-budget-remind`** (v24, '기록 없을 때 알림') — localStorage 가 아니라 **Cache Storage** 에 둔다(서비스워커는 localStorage 를 못 읽는다). 주소 `…/couple-budget/__remind/state`(앱이 씀: `enabled`·`lastActivityAt`)·`__remind/notified`(서비스워커가 씀: `lastNotifiedAt`). 캐시 이름·주소·태그 `couple-budget-remind` 는 `src/utils/remind.ts`·`public/sw.js`·`public/remind-rule.js` 세 곳이 **같아야** 한다. 동기화·백업 금지. 이름이 `couple-budget-shell-` 로 시작하면 sw.js 의 옛 캐시 정리에 지워지니 바꾸지 말 것
- **Firestore 경로** — `rooms/{우리집코드}/{persons|incomes|fixedExpenses|expenses|gifts|budgets}/{id}` 컬렉션 이름 변경 금지
- **id 형식** — 기본 사람 `p1`·`p2`, **'가족 공통' `shared`**(v26 — 두 폰이 각자 만들어도 하나로 합쳐지게 정해 둔 id. `ensureSharedPerson` 은 지운 툼스톤이 있으면 되살리지 않는다), 카테고리 예산 `budget-식비` (카테고리에서 정해지는 id 라 두 폰이 같은 문서로 합쳐진다). 바꾸면 중복이 생긴다
- **삭제는 툼스톤** — `deleted: true` + `updatedAt` 갱신으로만 지운다. 배열에서 빼거나 Firestore 문서를 진짜로 지우면 **상대 폰에서 되살아난다**
- **`updatedAt` 은 `Date.now()`** — `serverTimestamp()` 로 바꾸지 말 것 (오프라인에서 null 이라 병합이 깨진다, `merge.ts` 주석)
- **'안 쓴 날' 표시는 지출 기록이다** — `amount: 0` + `noSpend: true` + 내용 `안 쓴 날` (v17). 새 컬렉션을 만들지 않았다(규칙·백업 형식 그대로). 지출을 세는 곳은 `monthExpenses()`·`isNoSpend()` 로 걸러야 건수에 섞이지 않는다
- **필드 추가는 OK, 이름 변경·타입 변경은 금지** — 옛 기록은 새 필드가 없으므로 항상 없을 때의 기본값을 처리한다
- **백업 파일 형식** — `format: 'couple-budget-backup'`. 지금 `BACKUP_VERSION = 2`. 올릴 때는 **옛 버전 파일 읽기를 반드시 유지**
- `이 기기의 기록 모두 지우기` 같은 파괴적 기능을 새로 만들 땐 두 번 누르기 확인을 둔다 (기존 관례)

### 2-2. 바꾸면 안 되는 주소·구조

- `package.json` 의 `"homepage": "/homewithreed/couple-budget/"` — 바꾸면 배포 페이지가 하얗게 뜬다. 사용자 폰 홈 화면 아이콘도 이 주소다
- 기본 브랜치 이름 `claude/intelligent-cannon-txjx76` — `deploy.yml`·`ci.yml` 이 이 이름으로 걸려 있다
- `.github/workflows/deploy.yml` 은 **저장소의 모든 앱이 같이 쓴다.** 이 앱 때문에 고칠 때 다른 앱 빌드 단계를 건드리지 않는다. 테스트(`ci.yml`)가 하나라도 깨지면 **모든 앱 배포가 멈춘다**
- `src/sync/types.ts` 에 firebase import 금지 — firebase 는 `syncClient.ts` 에서만 **동적 import** (메인 번들에 들어가면 동기화 안 쓰는 사람도 수백 KB 를 받는다. `dev/check.sh` 가 검사한다)
- 경조사(`gifts`) 중 **낸 돈(out)은 쓴 돈**이다 — 저금통에서 빠진다(v19, 사용자 결정). **받은 돈(in)** 과 카테고리 예산(`budgets`)은 저금통 계산에 넣지 않는다 (3-3 참고)
- 낸 경조사비를 **지출로 따로 저장하지 않는다** — `giftsAsExpenses()` 가 볼 때마다 지출 줄을 만든다(id `gift:…`, `giftId`). 저장하면 두 번 빠지거나 한쪽만 고쳐져 어긋난다. 저장·백업·반복 지출 찾기에는 `ledger.expenses`, 계산·내역에는 `App.tsx` 의 `spendRows`
- `public/sw.js` (v17, 오프라인 열기) — **화면(index.html)은 항상 네트워크 먼저**라는 규칙을 바꾸지 않는다. 저장본을 먼저 쓰게 바꾸면 "새로고침해도 옛 버전"이 된다. 범위는 이 앱 폴더뿐
- `public/sw.js` 의 `importScripts('remind-rule.js')` 는 **try 로 감싼 채** 둔다 (v24) — 규칙 파일을 못 읽어도 서비스워커 설치가 실패하면 안 된다(오프라인 열기까지 같이 죽는다). `dev/remind-e2e.mjs` 가 '오프라인용 저장이 그대로 된다'로 지킨다
- 앱 안의 Firebase 설정 안내 문구는 사용자가 실제로 4번 막혔던 끝에 맞춘 것이다(3-4). 콘솔 화면을 확인하지 않고 추측으로 바꾸지 않는다

### 2-3. 버전 올리는 법 · 커밋 메시지 규칙

- **PR(또는 기본 브랜치에 들어가는 변경) 하나 = 버전 하나.** 다음 번호 = `CHANGELOG.md` 맨 위 버전 + 1 (지금 v23 → 다음 **v24**)
- 기본 브랜치에 들어가는 커밋(= squash 병합 커밋)의 메시지:

  ```
  v24: 무엇을 바꿨는지 한 줄 (#PR번호)

  - 바뀐 점 하나
  - 바뀐 점 둘
  - (왜 그렇게 했는지가 중요하면 한 줄 덧붙인다)
  ```

  - 첫 줄은 반드시 `vNN:` 으로 시작 — 자동 기록과 version.json 이 이걸 읽는다. 없으면 "버전 없음"으로 기록된다
  - 본문은 `- ` 목록. 사용자가 CHANGELOG 를 폰으로 읽으니 **사용자 말로** 쓴다 (함수 이름보다 "무엇이 달라졌나")
  - `## 제목` 은 써도 되지만 기록할 때 굵은 글씨로 바뀐다. `Co-Authored-By` 같은 꼬리표는 자동으로 빠진다
- `package.json` 의 `"version": "0.1.0"` 은 **쓰지 않는다** (CRA 기본값 그대로 둔다). 버전의 기준은 커밋 메시지다
- 앱 **설정 탭 맨 아래**에 버전이 한 줄로 보인다 (v17, version.json 을 읽는다). 개발 서버에는 version.json 이 없어서 안 보인다

### 2-4. 브랜치 · PR 방식 (이 앱이 써 온 방식 그대로)

1. **작업 시작할 때마다 기본 브랜치 최신에서 작업 브랜치를 새로 만든다**
   ```bash
   git fetch origin claude/intelligent-cannon-txjx76
   git checkout -B <작업브랜치> origin/claude/intelligent-cannon-txjx76
   ```
   → squash 병합이라 예전 작업 커밋이 브랜치에 남아 있으면 다음 PR 이 **충돌(405)** 난다. 실제로 3번 겪었다
2. 작업 → `bash couple-budget/dev/check.sh` 전부 ✅
3. 커밋 (메시지 규칙 2-3) → **푸시 전에** `git pull --rebase origin claude/intelligent-cannon-txjx76`
   (배포 뒤 Actions 봇이 CHANGELOG 커밋을 기본 브랜치에 넣기 때문에, 오래 작업했으면 뒤처져 있다)
4. `git push -u origin <작업브랜치>` — 원격 작업 브랜치에 **이미 병합된 옛 커밋만** 남아 있어서 거절되면 `--force-with-lease` (병합 안 된 커밋이 있으면 절대 강제 푸시하지 말 것)
5. GitHub MCP 로 PR 생성: base = `claude/intelligent-cannon-txjx76`, 제목 = `v24: …`
6. **squash 병합**: `merge_pull_request(merge_method="squash", commit_title="v24: … (#PR번호)", commit_message="- …\n- …")`
   → `commit_title`·`commit_message` 를 **꼭 직접 넣는다.** 안 넣으면 GitHub 기본 제목이 들어가 버전이 빠진다
7. 배포 성공까지 확인 (4장). 끝나면 사용자에게 "폰에서 새로고침" 안내

> 참고: v14·v15 는 다른 세션이 병합 커밋(PR #46)으로 넣었다. 자동 기록은 병합 커밋도 PR 제목으로 한 줄 기록하지만, **이 앱은 squash 병합이 기본**이다.
> 다른 앱 작업이 기본 브랜치에 직접 푸시되는 일도 잦다. 그래서 1번(최신에서 새로 시작)이 중요하다.

### 2-5. CHANGELOG.md — 손대지 않는다

- 배포가 성공하면 `deploy.yml` 의 `couple-budget-changelog` 작업이 그 배포에 포함된 **이 앱 폴더를 바꾼 커밋**을 `CHANGELOG.md` 자동 영역 맨 위에 붙이고, `[skip ci]` 커밋으로 기본 브랜치에 푸시한다
- 사람(AI 포함)은 `CHANGELOG.md` 를 **수정하지 않는다.** 이력은 커밋 메시지로 남긴다
- 각 항목의 `<!-- sha:… -->` 와 `<!-- AUTO-CHANGELOG:START/END -->` 표시는 지우지 않는다 (중복 방지·삽입 위치)
- 기록이 실패해도 배포는 성공으로 남고, 빠진 커밋은 **다음 배포 때 따라잡는다**

### 2-6. 비밀값 취급

- 저장소는 **공개**다. 사용자의 Firebase `projectId`·`apiKey`·**우리집 코드**를 코드·문서·커밋·PR·테스트에 절대 쓰지 않는다
  - 예시가 필요하면 `wooricip-a1b2c` 같은 가짜 값을 쓴다 (실제로 사용자 projectId 를 README 예시에 넣었다가 지운 적이 있다)
- Firebase 웹 설정(`apiKey` 포함)은 원래 공개값이라 사용자끼리 카톡으로 보내도 되지만, **우리집 코드는 비밀번호**다 (README "꼭 알아둘 점")
- 새 외부 서비스·API 키가 필요해지면 저장소 Secrets 에 넣고 **이름만** 이 문서에 적는다 (지금은 없음)
- 사용자 이메일·실명·아이 이름을 문서·커밋에 넣지 않는다

### 2-7. 답변 스타일

- **한국어, 반말** (지금까지 그렇게 대화했다). 사용자는 **폰으로** 읽는다
- **결론 먼저, 짧게.** 표·목록 위주. 긴 코드 설명은 하지 않는다 — 사용자는 개발자가 아니다
- 끝에 "폰에서 새로고침하면 보여" 같은 **사용자가 할 일**을 분명히
- 사용자가 "만들지는 말고"라고 하면 코드를 건드리지 않고 제안만 한다
- 틀린 안내를 했으면 짧게 바로잡고 넘어간다. Firebase 콘솔처럼 화면이 바뀌는 안내는 **사용자 스크린샷 기준**으로

---

## 3. 구조

### 3-1. 파일별 역할

| 파일 | 역할 |
|---|---|
| **진입·상태** | |
| `src/App.tsx` | 화면 전환(탭 5개 + 내역 탭 안의 TOP5), 수정 중인 항목, 모든 돈 계산을 **한 번만** 해서 아래로 내려준다. 지출 저장 후 '저장했어요'·상한 넘김 토스트. 입력이 빠진 날·반복 지출 후보도 여기서 계산 |
| `src/hooks/useLedger.ts` | ★ **단일 진실 공급원.** 모든 기록의 state·localStorage 저장·클라우드 push·병합·백업 가져오기·자동 1회 올리기 |
| `src/hooks/useSync.ts` | Firebase 연결 수명. 작은 컬렉션은 전부, 지출은 **보고 있는 달만** 구독 |
| `src/hooks/useAppSettings.ts` | 동기화 설정(Firebase 설정 원문·우리집 코드). **절대 클라우드로 안 올림** |
| `src/hooks/useMonthNav.ts` | 보고 있는 달 이동 |
| `src/hooks/useDevice.ts` · `src/utils/device.ts` | **이 폰에만** 두는 설정(이 폰 주인, 거절한 반복 지출). 동기화 금지 |
| **계산 (순수 함수, 테스트 있음)** | |
| `src/utils/budget.ts` | ★ 하루 수입·여유돈·저금통 비율·사람별·카테고리별·TOP·상한 상태·자주 쓰는 지출·**입력이 빠진 날(`missingDays`)·반복 지출 후보(`recurringCandidates`)**. `todayKey` 는 로컬 날짜 |
| `src/utils/gifts.ts` | 경조사 거르기·합계·상대별·사람별 집계 |
| `src/utils/weekly.ts` | 주간 리포트(월~일) 계산 |
| `src/utils/merge.ts` | id 기준 last-write-wins 병합, 로컬 승자 되밀기, Firestore undefined 제거 |
| `src/utils/backup.ts` | 파일로 주고받기 형식(v2) 만들기·읽기·요약 |
| `src/utils/roomCode.ts` | Firebase 설정 붙여넣기 파싱, 우리집 코드 생성·검사 |
| `src/utils/insights.ts` | 저금통 화면 '살펴볼 점' 계산 (v23) — ① 이 속도면 월말에 ② 지난 석 달 **같은 날짜까지** 평균보다 많이 쓴 카테고리 ③ 자잘하게 자주 쓴 것 ④ 고정지출 비중. 기준값(20%·2만원·5번 등)은 파일 위쪽 상수. 남들 평균과는 비교하지 않는다(사용자와 합의) |
| `src/utils/remind.ts` · `public/remind-rule.js` · `RemindCard` | **기록 없을 때 알림** (v24). `remind.ts` = 앱 쪽(마지막 기록 시각 적기 `markActivity`·켜기/끄기·이 폰에서 되는지), `remind-rule.js` = 보낼지 말지 순수 함수(서비스워커가 읽고 node 로 시험), `RemindCard` = 설정 카드('이 폰은 누구 폰' 아래). 기준 시각은 `useLedger` 의 `commit`(이 폰에서 직접 저장한 지출·수입·경조사)에서만 갱신 |
| `src/utils/persons.ts` | '가족 공통' 사람 붙이기(`ensureSharedPerson` — `useLedger` 의 `loadPersons` 에서 한 번)·'이 폰은 누구 폰' 후보에서 빼기(`ownerCandidates`) (v26) |
| `src/utils/smsParse.ts` | 카드 문자·알림에서 금액·가게·날짜를 뽑고 카테고리를 짐작 (v21). **외부로 보내지 않고 저장도 안 한다.** 새 카드 형식은 여기 규칙 + 테스트에 추가. v25: 여러 건 나누기(`splitMessages` — 빈 줄로, 빈 줄이 없어도 '금액 N원'·'N원 결제 \| 가게' 줄마다. 그 줄 바로 위의 머리글(`[승인취소]`·`[토스뱅크] …`)은 **새 문자 쪽으로** 옮긴다 — 앞 문자에 남으면 앞 결제가 취소로, 진짜 취소가 결제로 잡힌다). v26: `learnFromHistory` — 같은 이름 → **같은 가게 다른 지점**(`similarShop`: 앞글자 4자 이상·짧은 이름의 절반 이상 같음) → 가게 이름 글자 순으로 **카테고리와 쓴 사람**을 지난 기록에서 가져온다. `guessCategory` 도 이걸 쓴다, `parseMany`(같은 문자 두 번·같은 붙여넣기 안의 취소 문자 표시), `alreadyRecorded`(같은 날·금액·가게면 이미 적은 것 — 시각을 저장하지 않아 진짜 두 번 산 것도 걸리므로 **막지 않고 체크만 끈다**) |
| `src/utils/format.ts` | 원 표시, 날짜 라벨, 금액 입력 콤마 |
| `src/utils/storage.ts` | localStorage 키 목록 + 안전한 load/save |
| `src/utils/excelExport.ts` | Excel 내보내기 (xlsx 동적 import) |
| `src/utils/weeklyShare.ts` | 주간 리포트를 canvas PNG 로 그려 Web Share |
| `src/utils/id.ts` | `randomUUID` + 비보안 컨텍스트 대체 |
| **동기화** | |
| `src/sync/types.ts` | `SyncClient` 계약 (firebase import 금지) |
| `src/sync/syncClient.ts` | firebase 를 만지는 **유일한** 파일. 연결 테스트·오류를 "마법사 몇 단계 탓"으로 번역 |
| **화면 (탭 순서)** | |
| `HomeView` · `PiggyGauge` · `piggyShapes` · `StatRow` · `PersonBars` · `BudgetLimits` · `WeeklyReportCard` · `MissingDaysCard` · `RecurringCard` · `InsightsCard` | 🐷 저금통 탭 (순서: 저금통 → 하루 쓸 돈 → 입력 버튼 → 빠진 날 알림 → 나머지) |
| `AddView` · `ExpenseForm` · `IncomeForm` · `FrequentChips` · `PasteBox`(한 건이면 칸 채우기, 여러 건이면 체크 목록 → 한 번에 저장 v25. v26: 줄마다 날짜·카테고리·쓴 사람, 체크 안 한 줄이 있으면 '저장하지 않고 넘어갈까요?', '다시 붙여넣기'는 두 번 눌러야) | ➕ 입력 탭 (지출/수입 전환, 수정 겸용). 지출은 오늘·어제·그제 칩, '저장 후 하나 더'. **세 번째 칸 '경조사'**(v18)는 `GiftForm` 을 끼워 넣은 것 — 경조사 장부에 쌓인다 |
| `HistoryView` · `ExpenseItem` · `CategoryBreakdown` · `HistoryTabs` | 📋 내역 탭. '안 쓴 날' 표시도 여기서 보이고 지운다 |
| `TopSpendView` | 🏆 TOP5 — 탭이 아니라 **내역 탭 안의 전환**(`HistoryTabs`). `View` 값 `'top'` 은 그대로 |
| `GiftsView` · `GiftForm` | 🧧 경조사 탭 |
| `SettingsView` · `IncomeCard` · `FixedExpenseCard` · `CategoryBudgetCard` · `PersonsCard` · `SyncCard` · `ExchangeCard` · `VersionLine` | ⚙️ 설정 탭 ('이 폰은 누구 폰?' 은 `PersonsCard` 안) |
| `TabBar` · `MonthHeader` · `SyncBadge` · `Toast` | 공용 |
| **문서·도구 (앱 기능과 무관)** | |
| `HANDOFF.md` · `CLAUDE.md` · `CHANGELOG.md` · `README.md` | 인수인계 · AI 작업 규칙 · 자동 이력 · 사용자용 설명(Firebase 설정법 포함) |
| `public/sw.js` | 오프라인에서도 앱이 열리게 하는 서비스워커 (2-2 의 규칙) + v24 `periodicsync` 를 받아 알림, 알림 누르면 앱 열기 |
| `dev/check.sh` | 한 줄 점검 (4-2) |
| `dev/smoke.mjs` | 실제 빌드를 배포 경로로 띄워 브라우저로 클릭해 보는 점검 |
| `dev/remind-rule.test.mjs` · `dev/remind-e2e.mjs` | 알림 규칙 단위 테스트(12건) · 화면 있는 크롬(xvfb)에서 서비스워커를 깨워 알림이 뜨는지 끝까지 확인(15항목) |
| `dev/history.mjs` · `changelog.mjs` · `record-changelog.sh` · `version-json.mjs` · `history.test.mjs` | 자동 이력·버전 표시 도구와 그 테스트 |

### 3-2. 데이터 구조 (`src/types/index.ts`)

모든 동기화 레코드는 `Syncable { id, updatedAt, deleted? }` 를 가진다.

| 종류 | 주요 필드 | 비고 |
|---|---|---|
| `Person` | name, color, order, createdAt | 부부 + 자녀. 기본 `p1`(나)·`p2`(와이프), `updatedAt: 0` = 손 안 댄 기본값 |
| `IncomeEntry` | month, personId, amount, memo | **건별** (급여 1건 + 부업 일당 여러 건) |
| `FixedExpense` | name, amount, startMonth, endMonth\|null, personId\|null | 매달 반복, 하루 수입 계산 **전에** 뺀다 |
| `Expense` | date, **month**(비정규화), amount, category, content, personId, createdAt, noSpend? | 카테고리 8종 고정. `noSpend: true` = '안 쓴 날' 표시(0원) |
| `GiftEntry` | date, month, direction(in/out), amount, kind, counterparty, personId, memo | 경조사·용돈. 낸 돈(out)은 저금통에서 빠지고 받은 돈(in)은 장부에만 |
| `CategoryBudget` | category, monthlyLimit | id = `budget-{카테고리}` |
| `AppSettings.sync` | enabled, roomCode, firebaseConfigText | 로컬 전용, 클라우드 금지 |

계산 결과 `MonthBudget`(budget.ts `computeMonthBudget`)이 화면 전체의 숫자를 담는다.

### 3-3. 핵심 개념

- **하루 수입** = (월 총수입 − 월 고정지출) ÷ **그 달의 실제 일수** (6월 30, 7월 31, 윤년 2월 29). 320만원이면 7월 103,225원 — 사용자가 처음 말한 "106,000원"은 30일 기준
- **누적 방식 여유돈** = 경과일수 × 하루 수입 − 이달 누적 지출. 오늘 아끼면 내일 쓸 돈이 늘어난다
- **저금통 채움** = 이달 남은 예산 ÷ 쓸 수 있는 돈 (1일 가득 → 말일 0), **점선** = 오늘까지 목표선, **색** = 여유/주의(하루치 미만)/초과
- **로컬 우선** — 모든 변경은 localStorage 먼저, 네트워크는 기다리지 않고 던지기만. Firebase 없어도 완전히 동작
- **병합** — id 기준 `updatedAt` 큰 쪽이 이긴다(동점은 원격). 오프라인에서 묵은 수정이 서버 최신을 덮으면 `localWinners` 로 되밀기 + 규칙의 `updatedAt` 가드
- **동기화 범위** — 사람·수입·고정지출·경조사·예산은 **전부**, 지출은 **보고 있는 달만** 구독. 새 폰은 내역 탭 "지난 데이터 모두 불러오기"
- **자동 1회 올리기** — 연결되면 이 기기 기존 기록을 방에 한 번 올린다(2.5초 뒤, 먼저 받은 스냅샷과 병합 후). 방 코드별로 한 번(`couple_budget_seeded_room`)
- **둘이 쓰는 세 단계** — ① 혼자(설정 0) ② 파일로 주고받기(서버 0) ③ 본인 Firebase(실시간). **저장소 주인이 남의 데이터를 갖지 않는 구조**가 사용자 요구였다 — 공용 Firebase 를 만들어 주지 말 것
- **낸 경조사비는 쓴 돈, 받은 돈은 장부에만** (v19) — 처음엔 "축의금 때문에 저금통이 빨개지면 신호가 틀려진다"고 전부 분리했지만, 사용자가 **경조사비를 따로 떼어 두지 않고 생활비에서 낸다**고 해서 낸 돈만 지출로 넣었다. 이미 적어둔 과거 경조사도 그 달 지출에 들어간다. 받은 돈(아이 용돈 등)은 우리가 쓸 돈이 아니라 계속 뺀다. 카테고리 상한은 스스로의 약속일 뿐 저금통과 무관
- **안 적은 날 = 안 쓴 날로 계산된다** — 그래서 홈이 "N일째 기록이 없어요"라고 묻는다(v17). 어제부터 거꾸로 **연달아** 빈 날만, 이번 달 안에서만, 첫 기록 이후만 센다. 계산 자체는 그대로다(표시는 0원)
- **기록 없을 때 알림** (v24, 서버 없음) — 크롬은 **설치된 앱**의 서비스워커를 대략 하루 한두 번 깨운다(Periodic Background Sync, 안드로이드 크롬). 깨면 `remind-rule.js` 규칙: 켜져 있고 · **이 폰에서** 마지막 기록 뒤 24시간 넘고 · 낮 9~21시 · 하루 한 번 · 7일 넘게 비면 그만. '기록' = 이 폰에서 직접 저장한 지출·수입·경조사·'안 썼어요'. 상대 폰에서 넘어온 기록은 안 센다(그래서 폰마다 따로 켠다). **언제 깨울지는 크롬이 정한다** — 몇 시간 늦거나 배터리 절약 중엔 안 올 수 있다. 사용자에게 그대로 말했다. 아이폰·설치 안 한 크롬은 안 됨 → 설정 카드가 이유와 방법을 보여준다
- **가족 공통** (v26) — 아이 둘이 같이 쓰는 돈처럼 한 사람 몫이 아닌 지출용 '사람'. 보통 사람과 똑같이 입력·내역·홈 막대에 나오고 이름을 바꿀 수 있다(예: 육아). '이 폰은 누구 폰'과 '이 폰은 늘 ~로 시작하기'에는 나오지 않는다
- **지난 기록에서 배우기** (v26) — 문자 붙여넣기(한 건·여러 건) 때 같은 가게(다른 지점 포함)의 **가장 최근** 기록에서 카테고리·쓴 사람을 가져온다. 고쳐서 저장하면 그게 가장 최근이 되어 다음부터 그렇게 나온다. 학습 모델이 아니라 '지난번 그대로'다
- **반복 지출 제안** — 같은 내용·금액이 석 달 연속 달마다 딱 한 번이면 고정지출로 옮기자고 권한다. 옮기면 **마지막으로 적은 달의 다음 달부터** 시작(두 번 빠지지 않게)

### 3-3b. 화면 디자인 규칙 (v20 — 사용자가 시안 두 개 중 고른 것)

스타일은 컴포넌트마다 인라인 `style` 로 들어 있다(공용 테마 파일 없음). 새 화면을 만들 때 아래 값을 그대로 쓴다.

| 쓰임 | 값 |
|---|---|
| 바탕 / 흰 면 | `#F2F4F6` / `#fff` — 카드는 **그림자 없이** 흰 면, 모서리 20 (버튼 14, 입력칸 12) |
| 글자 | 제목·숫자 `#191F28` · 본문 `#4E5968` · 보조 `#8B95A1` · 흐림 `#B0B8C1` |
| 선 | `#E5E8EB` (입력칸 테두리) · `#F2F4F6` (구분선) |
| 브랜드 초록 | `#12B76A` (버튼·막대) · 진한 `#0E9F5B` (글자) · 옅은 `#E8F8F0` |
| 경고 | 빨강 `#F04452` · 주황 `#F59F00` — **경고·초과·삭제에만** 쓴다. 보통 지출 금액은 먹색이다 |
| 숫자 | 단위(원·일)는 숫자보다 작게. `font-feature-settings: 'tnum'` (index.css) |
| 아이콘 | 아래 탭은 채운 SVG (`TabBar.tsx` 의 `ICONS`). 꾸밈 이모지는 쓰지 않는다. 카테고리·경조사 종류 이모지는 **기록을 구분하는 표시**라 남겼다 |
| 홈 맨 위 | 여유돈 숫자가 주인공, 저금통은 오른쪽 위에 작게, 예산 막대(검은 선 = 오늘까지 목표)가 저금통 물높이와 같은 값을 보여준다 |

사람 색(`PERSON_COLORS`)·카테고리 색(`CATEGORY_COLOR`)은 **저장된 값/구분용**이라 바꾸지 않았다. 금지: 보라·파랑 그라디언트, 이모지 남발, 똑같은 둥근 카드 반복.

### 3-4. 지금까지 겪은 함정·버그와 해결법

| 증상 | 원인 | 해결 / 교훈 |
|---|---|---|
| 한국 새벽에 날짜가 어제로 | `toISOString()` 은 UTC | `todayKey()` 로컬 날짜만 쓴다 |
| CI 빌드만 실패 | `CI=true` 면 lint **경고도 실패** | 중복 style 키·exhaustive-deps 정리. `dev/check.sh` 가 같은 조건으로 빌드 |
| 연결 테스트가 "확인 중…"에서 영원히 | 틀린 projectId 에 Firestore 가 오류 없이 무한 재시도 | `withTimeout(15초)` → "4번 단계" 안내 |
| 파일 가져오기가 "0건"·클라우드에 안 올라감 | 병합을 `setState` 업데이터 안에서 해서 나중에 실행됨 | 현재 state 로 먼저 계산하고 결과를 통째로 set |
| 와이프 폰에서 추가한 자녀가 남편 폰에 안 보임 (v7) | 사람 목록이 설정 안에 있어 동기화 대상이 아니었음 | `persons` 컬렉션 + `loadPersons()` 이사(`updatedAt: 0`) |
| "기록 올리기 버튼이 없어" (v8) | 연결 테스트 직후에만 보였음 | 연결 중엔 상시 노출 + 자동 1회 올리기 |
| "카테고리 눌러도 안 보여" (v10) | 동작은 했는데 고정지출 15줄 아래로 결과가 밀림 | 고정지출을 맨 아래로. **"안 된다" = 화면 밖일 수 있다** |
| "23,500원을 넣었는데 24,000원으로 올려 저장된다" (v22) | 저장은 맞았다. `shortWon()` 이 소수 한 자리로 **반올림**해서 저장 버튼·저장 알림·자주 쓰는 지출 칩에 "2.4만원"으로 보였다 (v17 에서 저장 버튼에 `shortWon` 을 쓰면서 눈에 띔) | `shortWon` 은 값이 그대로일 때만 줄이고 아니면 원 단위까지 다 쓴다. **돈 표시는 반올림 금지** — `format.test.ts` 가 지킨다 |
| 금액만 고쳐도 순서가 튐 (v11) | 수정 때 `createdAt` 을 지금으로 덮음 | `existing?.createdAt ?? now` (수입·고정지출도) |
| 지난달 복사로 급여가 두 번 (v12) | 수입이 건별이 된 뒤 사람별 덮어쓰기 전제가 깨짐 | 이 달 수입이 하나라도 있으면 복사 안 함·버튼 숨김 |
| Firebase 안내대로 했는데 막힘 (4번) | 닉네임 칸 설명 부족 / 개편된 콘솔 메뉴 경로 / 규칙 자리에 설정 붙여넣기(`Unexpected '{'`) / "웹 API 키" 항목이 콘솔에 없음 | 앱 마법사·README 를 실제 화면 기준으로 고침. **콘솔 안내는 추측 금지** |
| README 에 사용자 실제 projectId 노출 | 예시로 실제 값을 씀 | 가짜 값 `wooricip-a1b2c`. 공개 저장소다 |
| PR 병합 405 (충돌) | squash 병합 뒤 같은 브랜치에 새 커밋을 얹음 | 매번 `checkout -B <브랜치> origin/<기본>` (+필요 시 cherry-pick) 후 `--force-with-lease` |
| `git rebase … \| tail` 후 충돌 상태로 진행 | 파이프의 종료 코드는 `tail` 것 | 리베이스 결과는 파이프로 거르지 않는다 |
| dev 서버 끄다가 셸이 죽음 | `pkill -f "react-scripts start"` 가 자기 명령줄도 매치 | `pgrep -f "[n]ode.*react-scripts" \| xargs -r kill` |
| `git log` 이력이 중간에 끊김 | 세션 저장소가 얕은 클론(shallow) | `git fetch --unshallow origin claude/intelligent-cannon-txjx76` |
| 테스트 돌리려니 `react-scripts` 없음 | 세션 사이에 `node_modules` 가 사라짐 | `npm ci` (check.sh 가 알아서) |
| Playwright 점검에서 홈 숫자가 안 맞음 | 실제 날짜와 시드 데이터의 달이 다름 | 테스트에서 `Date` 를 고정 |
| 전체 스크린샷에서 버튼이 안 보임 | 고정 탭바가 겹쳐 보임 | 실제 클릭으로 확인. 스크린샷만 믿지 않는다 |
| 클라우드 세션에서 배포 사이트가 안 열림 | 세션 프록시가 `github.io`·Actions 아티팩트를 막음, `gh` 미로그인 | 배포 확인은 GitHub MCP(Actions 실행·로그)로. version.json 은 Actions 로그에 찍힌다 |
| 백업 파일 버전 | v13 때는 "옛 앱 호환"을 이유로 v1 유지 → v15 에서 v2 로 올림 | 지금 v2. 옛 폰이 새 파일을 받으면 "상대방 앱이 더 최신"→ 새로고침 안내. v1 파일은 계속 읽는다 |
| firebase 12 설치 실패 | 12 는 Node 20+ (당시 CI Node 18) | `firebase@^11` 유지. CI 는 지금 Node 22 지만 올릴 이유가 생기기 전엔 그대로 |
| 입력 탭에 들어가면 금액칸 위로 지난 금액 목록(50,000·4,000…)이 떠서 화면을 덮음 (v26, 삼성 인터넷) | 입력칸에 `autoComplete` 를 안 줘서 브라우저가 예전에 친 값을 제안했다 (금액칸은 `autoFocus` 라 들어가자마자 뜸) | 글자 입력칸 전부 `autoComplete="off"`. 새 입력칸을 만들 때도 꼭 넣는다. 스모크가 `#amount`·`#content` 속성을 확인한다. headless 크롬에선 이 목록이 안 떠서 눈으로는 재현 못 했다 |
| 알림 테스트가 headless 크롬에서 안 됨 (v24) | headless 는 알림 권한을 주지 않고(`No notification permission`), `periodicSync.register` 도 실패한다. CDP `Browser.grantPermissions` 는 `browserContextId` 를 안 넣으면 **다른 프로필**에 들어간다 | 화면 있는 크롬을 `xvfb-run -a` 로 띄운다. 권한은 컨텍스트 id 와 함께, 깨우기는 `ServiceWorker.dispatchPeriodicSyncEvent`. `dev/remind-e2e.mjs` 참고 |
| 테스트가 엉뚱한 이유로 통과 (v24) | 시험용 도우미가 두 번째 인자를 버려서 '30시간 전으로 바꾸기'가 실제로 안 됐다 — 그런데 '기록하면 시각이 지금으로'는 원래 지금이라 통과했다 | 상태를 바꾸는 단계는 **바뀐 값을 한 번 찍어 보고** 넘어간다. 실패한 한 줄만 보지 말고 같이 통과한 줄도 의심 |
| "푸시 서버가 이미 있다"고 잘못 안내 (v24 직전) | 저장소의 `habit-push`(Cloudflare Worker)는 코드만 있고 **한 번도 배포된 적 없다** — KV id 가 자리표시자, 배포 1번 실패, `habit-talk` 의 서버 주소가 비어 있음 | 서버를 쓰는 기능을 제안하기 전에 실제로 돌고 있는지(Actions 실행·설정값) 먼저 본다. 켜려면 사용자가 Cloudflare 가입·키·KV 를 해야 한다 |
| **모든 앱 배포가 `test` 에서 실패** (2026-11 발견) | GitHub `ubuntu-latest` 가 26.04 로 바뀌어 `ci.yml` 의 정적 앱 스모크가 playwright 1.56.1 설치를 못 함. 이 작업이 배포 관문이라 저장소 전체가 막혔다 (10-24 이후 배포 0건) | v16 에서 `static` 작업만 `runs-on: ubuntu-24.04` 로 고정. 24.04 가 내려가기 전에 playwright 를 올리고 고정을 풀어야 한다. **`test` 실패는 이 앱 탓이 아닐 수 있다** — 실패한 작업 이름부터 본다 |

---

## 4. 작업 → 테스트 → 배포 → 확인

### 4-1. 시작

```bash
cd <저장소 루트>                      # 보통 /home/user/homewithreed
git fetch origin claude/intelligent-cannon-txjx76
git checkout -B <작업브랜치> origin/claude/intelligent-cannon-txjx76
git rev-parse --is-shallow-repository   # true 면 → git fetch --unshallow origin claude/intelligent-cannon-txjx76
head -30 couple-budget/CHANGELOG.md     # 현재 버전
cd couple-budget && npm ci
```

### 4-2. 테스트 — 명령 한 줄

```bash
bash couple-budget/dev/check.sh          # 전부 (약 40초~2분)
bash couple-budget/dev/check.sh --quick  # 단위 테스트만 (빌드·브라우저 생략)
```

| 단계 | 내용 |
|---|---|
| Node 버전 | 22 권장 (CI 와 같음), 18 이상 필수 |
| 의존성 | `node_modules` 없으면 `npm ci` |
| 단위 테스트 | `src/**/*.test.ts` — 계산·병합·백업·주간 리포트·경조사 (v23 기준 **252건**) |
| Node 테스트 | `dev/history.test.mjs` — 임시 git 저장소로 기록·중복 방지·따라잡기 (18건) · `dev/remind-rule.test.mjs` — 알림 규칙 (12건). CI(`couple-budget-dev`)도 둘 다 돌린다 |
| 문서 | HANDOFF·CLAUDE·CHANGELOG·README 있음, CHANGELOG 자동 표시 있음 |
| 배포 빌드 | `CI=true` (경고 = 실패, CI 와 같은 조건) |
| 빌드 결과 | firebase·xlsx 가 메인 번들 밖, 메인 번들 gzip 200KB 미만(지금 ~100KB), 배포 경로 `/homewithreed/couple-budget/` |
| 브라우저 스모크 | 실제 빌드를 배포 경로로 띄워 탭 5개 순회 → 내역 안 TOP5 → 수입 입력 → 하루 금액 → 지출 입력·저장 알림 → 저장 후 하나 더·어제 날짜 → 이 폰 주인 기억 → 새로고침 유지 → **오프라인으로 다시 열기** → 경조사 탭 → 카드 문자 한 건 채우기 → **여러 건 목록·한 번에 저장·다시 붙이면 이미 적은 것으로 꺼짐**(v25) → 390px 가로 스크롤 없음 → 콘솔 오류 0. playwright 가 없으면 건너뜀 (`npm i --no-save playwright && npx playwright install chromium`) |
| 기록 없을 때 알림 | `dev/remind-e2e.mjs` — **화면 있는 크롬**(없으면 `xvfb-run` 으로 자동)에서: 설치 전엔 안내만 → 켜기·등록 → 켜자마자 조용 → 30시간 비면 알림 → 같은 날 한 번 → 기록하면 멈춤 → 미리 보기 → 끄기 → 오프라인 저장 회귀. 화면도 xvfb 도 없으면 건너뜀. 브라우저 시간대를 '지금이 오후 1시'인 곳으로 잡는다(규칙이 낮에만 보내서) |

화면을 바꿨다면 **폰 폭(390px)으로 직접 눌러 보는 것**까지가 테스트다. 날짜에 따라 숫자가 바뀌는 화면은 `Date` 를 고정해서 본다.
개발 서버: `cd couple-budget && BROWSER=none PORT=3111 npx react-scripts start` → http://localhost:3111/homewithreed/couple-budget/

### 4-3. 커밋 · PR · 병합

```bash
cd <저장소 루트>
git add -A couple-budget                    # 다른 앱 폴더를 섞지 않는다
git commit -F - <<'EOF'
v24: 무엇을 바꿨는지

- 바뀐 점
- 바뀐 점
EOF
git pull --rebase origin claude/intelligent-cannon-txjx76
git push -u origin <작업브랜치>              # 거절되면 2-4 의 4번
```

그다음 GitHub MCP:
- `create_pull_request(owner="goong2001-jpg", repo="homewithreed", base="claude/intelligent-cannon-txjx76", head="<작업브랜치>", title="v24: …", body=…)`
- `merge_pull_request(…, pullNumber=N, merge_method="squash", commit_title="v24: … (#N)", commit_message="- …\n- …")`
- 405(충돌)가 나면: 2-4 의 1번처럼 브랜치를 최신에서 다시 만들고 내 커밋만 `cherry-pick` → `--force-with-lease` → 다시 병합

### 4-4. 배포 성공 확인

병합하면 `Deploy to GitHub Pages` 가 자동으로 돈다 (전체 앱 테스트 → 빌드 → 배포 → 이력 기록, **보통 5~10분**). `sleep` 으로 폴링하지 말고 몇 분 뒤 확인한다.

GitHub MCP 로:
1. `actions_list(method="list_workflow_runs", resource_id="deploy.yml", workflow_runs_filter={"branch":"claude/intelligent-cannon-txjx76"}, perPage=1)`
   → `head_sha` 가 방금 병합 커밋인지, `status: completed`, `conclusion: success` 인지
2. `actions_list(method="list_workflow_jobs", resource_id="<run id>")`
   → `test` · `build` · `deploy` · `couple-budget-changelog` 네 개가 모두 success
3. `get_job_logs(job_id=<couple-budget-changelog 의 id>, return_content=true, tail_lines=40)`
   → `CHANGELOG: 기록해서 푸시했습니다` 와 `배포 확인됨` + version.json 내용 (`"version": "v24"`)
4. 이력 반영 확인
   ```bash
   git fetch origin claude/intelligent-cannon-txjx76
   git show origin/claude/intelligent-cannon-txjx76:couple-budget/CHANGELOG.md | sed -n '/AUTO-CHANGELOG:START/,/^<!-- sha/p'
   ```

`gh` 가 로그인돼 있는 환경이면: `gh run list --workflow deploy.yml --branch claude/intelligent-cannon-txjx76 --limit 3` · `gh run view <id> --log | grep CHANGELOG`
브라우저가 되는 곳(사용자 폰 등)이면: 위 version.json 주소를 열어 `version` 확인.

실패하면: `get_job_logs(run_id=<id>, failed_only=true, return_content=true)`. `test` 단계는 **다른 앱 테스트**가 깨져도 실패하니, 이 앱 탓인지 먼저 본다.
`couple-budget-changelog` 만 실패한 거면 배포는 된 것이고(작업에 continue-on-error), 다음 배포 때 기록이 따라잡는다.

### 4-5. 사용자에게 알리기

"배포 끝났어. 폰에서 앱 열고 새로고침하면 보여 (와이프 폰도)." — 서비스워커(v17)는 화면을 **네트워크 먼저** 받으므로 온라인이면 새로고침 한 번에 새 버전이 뜬다. 설정 탭 맨 아래 버전 줄로 확인할 수 있다.

---

## 5. 변경 이력 요약

자세한 내용은 `CHANGELOG.md`. v16 부터는 배포 때 자동으로 쌓인다.

| 버전 | 날짜(KST) | PR | 내용 |
|---|---|---|---|
| v26 | 2026-12-13 | — | 여러 건 저장 때 줄마다 날짜·카테고리·쓴 사람, 체크 안 한 건 '넘어갈까요?' 확인, 지난 기록에서 카테고리·사람 배우기(같은 가게 다른 지점 포함), '가족 공통' 사람, 금액칸 위 지난 입력 목록 없앰 |
| v25 | 2026-12-13 | — | 카드 문자 여러 건을 한 번에 붙여넣어 저장 — 목록으로 확인, 이미 적은 것·두 번 붙여넣은 것·취소된 결제는 체크를 꺼 둠 |
| v24 | 2026-12-04 | — | 기록 없을 때 알림 — 이 폰에서 하루 넘게 기록이 없으면 낮에 한 번 폰 알림 (서버 없음, 크롬 설치 앱만) |
| v23 | 2026-11-14 | — | 저금통 화면 '살펴볼 점' — 월말 예상, 평소보다 많이 쓴 카테고리, 자잘한 지출, 고정지출 비중 (이 폰 안에서만 계산) |
| v22 | 2026-11-14 | #66 | 금액이 올림돼 보이던 것 고침 (23,500원이 "2.4만원"으로 보였음 — 저장값은 원래 맞았다) |
| v21 | 2026-11-13 | #65 | 카드 문자·알림 붙여넣기로 지출 칸 채우기 (이 폰 안에서만 해석, 외부 API 없음). 직접 입력은 그대로 |
| v20 | 2026-11-13 | #64 | 화면 디자인 전체 새로 입힘 (사용자가 고른 '시안 2' — 금융앱 느낌). 기능·계산·데이터는 그대로 |
| v19 | 2026-11-13 | #63 | 낸 경조사비를 쓴 돈으로 계산 (저금통·내역·TOP5·주간 리포트·Excel). 받은 돈은 그대로 장부에만 |
| v18 | 2026-11-12 | #62 | 입력 탭에서 경조사·용돈 적기 (경조사 장부에 저절로 쌓임, 저금통과는 계속 분리) |
| v17 | 2026-11-12 | #61 | 입력 편하게(이 폰 주인·저장 후 하나 더·날짜 칩·저장 알림·입력 버튼 위로), 입력이 빠진 날 알림·'안 썼어요', 반복 지출→고정지출 제안, 버전 표시, 탭 5개(TOP5 는 내역 안), 오프라인 열기 |
| v16 | 2026-11-12 | #60 | 인수인계 문서(HANDOFF·CLAUDE·CHANGELOG), `dev/` 점검 도구, 배포 후 이력 자동 기록, version.json |
| v15 | 2026-10-23 | #46 | 카테고리 월 상한·경고, 자주 쓰는 지출 칩, 주간 리포트·카톡 공유, 백업 v2 *(다른 세션)* |
| v14 | 2026-10-23 | #46 | 오프라인 낡은 수정 되밀기, 규칙 `updatedAt` 가드, CI 테스트 게이트·Node 22 *(다른 세션)* |
| v13 | 2026-09-19 | #32 | 경조사·용돈 장부 탭 |
| v12 | 2026-09-04 | #28 | 수입 건별 입력, 입력 탭 지출/수입 전환, TOP5 탭 |
| v11 | 2026-08-16 | #22 | 지출 금액·메모 수정 |
| v10 | 2026-08-06 | #15 | 고정지출 위치, 카테고리 선택 표시 |
| v9 | 2026-08-06 | #14 | 사람별 상세, 카테고리별 분석 |
| v8 | 2026-08-03 | #13 | 자동 1회 올리기, 올리기 버튼 상시 |
| v7 | 2026-08-03 | #12 | 사람 목록 동기화 |
| v6 | 2026-08-02 | #11 | 파일로 주고받기 |
| v2~v5 | 2026-07-30 | #7~#10 | Firebase 설정 마법사와 안내 문구 바로잡기 |
| v1 | 2026-07-30 | #6 | 첫 버전 — 하루 수입, 누적 여유돈, 돼지저금통, 동기화 |

---

## 6. 남은 일 · 아이디어 (우선순위 순)

입력이 힘들다는 사용자 피드백(2026-11-06)에 대한 제안은 **v17 에서 대부분 끝냈다**
(이 폰 주인 기억 · 안 적은 날 드러내기 · 저장하고 계속 적기 · 반복 지출→고정지출 제안 · 오프라인 열기 · 버전 표시 · 자주 쓰는 지출 v15).

아직 안 한 것:

1. **카드 문자 붙여넣기 넓히기** — v21 에서 붙여넣기는 됐다(사용자가 쓰는 두 형식: 항목이 한 줄씩 오는 카드 문자, 토스뱅크 한 줄형). 다른 카드 문자가 안 맞으면 `smsParse.ts` 에 규칙 추가. 사람은 못 알아낸다(이름이 가려져 옴) → 이 폰 주인으로 채운다. 여러 건 한 번에 붙여넣기는 **v25 에서 됨**(빈 줄로 구분하거나 '금액' 줄이 여러 번이면 나눈다. 저장은 `App.tsx` `saveManyExpenses` — 묶음 전체로 상한을 한 번 비교하고 알림 하나). 공유 메뉴로 바로 받기(`share_target`)는 안드로이드만 돼서 보류
   → **(2026-12-04) 두 사람 다 안드로이드, 결제 알림은 문자·카드사 앱 알림 둘 다 온다.** 사용자가 "결제 알림 오면 바로 입력하라고 알려주기"를 물었고, 어려우면 **보류**하기로 했다. 웹앱은 문자·다른 앱 알림을 직접 못 읽는다. 할 수 있는 길: ① `share_target`(문자 꾹 → 공유 → 가계부, 반자동) ② MacroDroid 같은 자동화 앱이 카드 알림을 읽어 `…/couple-budget/#sms=<내용>` 으로 앱을 열고, 앱은 `#` 뒤를 `smsParse` 에 넘겨 칸만 채우기 (`#` 뒤는 서버로 안 간다 — 읽은 뒤 주소에서 지울 것). 앱 쪽 작업은 작지만 사용자가 자동화 앱을 설정해야 한다
1-1. **기록 없을 때 알림 반응 보기** (v24) — 실제 폰에서 오는지는 아직 모른다(크롬이 깨우는 주기가 사이트 사용 빈도에 따라 달라짐). 너무 안 오면: 진짜 푸시 서버(`habit-push` 를 켜는 것, Cloudflare 설정 필요)로 바꾸는 안. 너무 잦거나 시간대가 불편하면 `remind-rule.js` 의 상수만 고친다
2. **중간에 빈 날** — 지금 알림은 어제부터 거꾸로 *연달아* 빈 날만 본다. 어제는 적고 그제를 빼먹은 경우는 안 알려준다 (일부러 단순하게 시작. 사용자 반응 보고 넓힐지 결정)
3. **수입·경조사에도 '저장 후 하나 더'** — 지출에만 넣었다
4. v17 반응 확인 — 탭 5개·홈 순서가 불편하다고 하면 되돌리기 쉽다 (`TabBar.tsx` 의 `TABS`, `HomeView.tsx` 순서)
5. **카테고리·경조사 이모지를 선 아이콘으로** — v20 에서 탭·상태 이모지만 뺐다. 목록의 이모지는 남아 있다 (아이콘 14종을 그려야 함)
6. **(저장소 공용) 헌터 마을 스모크의 "절전 중에도 사냥 진행"이 가끔 실패**해서 v19 배포가 한 번 막혔다. 다시 돌리면 통과한다 (`actions_run_trigger` `rerun_failed_jobs`). 다른 앱이라 손대지 않았다

그 밖에:
- **주소에서 `goong2001` 숨기기** — 사용자가 아이디 노출을 꺼렸다. Cloudflare Pages 로 옮기는 안을 여러 번 제안했고 **사용자 결정 대기 중**. 옮기면 홈 화면 아이콘 주소가 바뀌니 두 폰 다시 추가해야 함
- Firebase 익명 인증으로 방 잠그기 (README 끝 참고) — 초대 절차가 생겨서 보류
- **(저장소 공용) `ci.yml` 의 `static` 작업 `ubuntu-24.04` 고정 풀기** — playwright 를 26.04 지원 버전으로 올린 뒤. 24.04 러너가 없어지면 다시 모든 배포가 막힌다 (3-4)

## 7. 사용자가 직접 해야 하는 일

- [ ] **Firestore 보안 규칙 다시 게시** — v14 에서 README 의 규칙이 바뀌었다(`updatedAt` 가드·방 코드 형식). 옛 규칙도 동작은 하지만 새 규칙이 더 안전하다. Firebase 콘솔 → Firestore → 규칙 → README 의 규칙 전체 붙여넣기 → **게시**. *했는지 확인 안 됨*
- [ ] 새 버전이 배포되면 **두 폰 모두 새로고침** (설정 탭 맨 아래 버전 줄이 같은지 보면 된다)
- [ ] **설정 → 우리 부부 → "이 폰은 누구 폰인가요?"** 를 각자 폰에서 한 번씩 고르기 (v17)
- [ ] 두 폰 모두 **홈 화면에 추가**해서 쓰기 (매번 주소 치는 게 입력을 막는 가장 큰 벽)
- [ ] '가족 공통' 이름이 마음에 안 들면 설정 → 우리 부부에서 바꾸기 (예: 육아). 안 쓸 거면 지워도 다시 생기지 않는다 (v26)
- [ ] **각자 폰에서** 설정 → '기록 없을 때 알림' 켜기 (v24). 크롬 ⋮ → '앱 설치'로 설치한 **그 아이콘으로 열어야** 켜진다. 켠 뒤 '알림 미리 보기'로 확인. *켰는지·실제로 오는지 확인 안 됨*
- [ ] **우리집 코드**를 안전한 곳에 적어두기 — 잃어버리면 새 폰을 같은 방에 못 붙인다
- [ ] 가끔 **설정 → Excel 내보내기** 백업 (동기화 안 쓰면 폰 브라우저 데이터가 유일한 사본)
- [ ] `goong2001` 주소 숨길지 결정 (6장)
