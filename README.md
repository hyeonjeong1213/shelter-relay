# 🐾 SaveRelay — 공고 마감 카운트다운 기반 유기동물 임시보호·입양 관심 릴레이 플랫폼

> **공공데이터 기관 웹앱 개발 해커톤**  
> 공공데이터포털의 실시간 구조 동물 공고 데이터와 Firebase 실시간 데이터베이스를 결합하여, 공고 기한 만료로 인한 안락사 위기 동물을 우선 노출하고 시민들의 임시보호·입양 관심 참여를 실시간으로 연결하는 웹 애플리케이션입니다.

---

## 🔗 배포 주소 (Live Demo)
* **GitHub Pages URL:** `https://본인아이디.github.io/저장소이름/`

---

## 📡 선택한 공공데이터 Open API
* **API 명칭:** `농림축산식품부 농림축산검역본부_국가동물보호정보시스템 구조 동물 조회 서비스`
* **활용 방식:**
  * 전국 시·도 보호소의 실시간 구조 동물 데이터(`desertionNo`, `kindCd`, `sexCd`, `neuterYn`, `noticeEdt`, `careNm`, `careAddr`, `popfile` 등)를 JSON 형식으로 비동기 조회합니다.
  * 공고 종료일(`noticeEdt`)과 현재 날짜를 연산하여 **공고 마감까지 남은 일수(D-Day) 및 3일 이내 긴급 구조 대상 배지**를 자동 산출하고 마감 임박순으로 우선 정렬합니다.

---

## ✨ 주요 구현 기능

### 1. 회원 인증 및 사용자 식별 (Firebase Authentication)
* **이메일 유효성 검증:** 클라이언트 정규식 및 Firebase Auth를 통한 이메일 형식 검증, 비밀번호(6자 이상) 검증 처리.
* **사용자 표시명(`displayName`) 저장 및 반영:** 회원가입 시 입력한 이름을 `updateProfile` 및 Firestore `users` 컬렉션에 저장하고, 로그인 상태 시 상단 헤더에 **`[이름]님 환영합니다`** 형태로 즉시 반영합니다.

### 2. [자율 선택 기능] 실시간 임시보호·입양 관심 릴레이 (Cloud Firestore 연계)
단순 즐겨찾기/북마크를 넘어, 공공데이터의 **공고 기한 긴급성**과 로그인 회원의 **실시간 참여 상태**를 유기번호(`desertionNo`) 단위로 결합했습니다.
* **원클릭 관심 상태 공유:** 로그인한 사용자가 특정 구조 동물 상세 화면에서 `[임시보호 희망]`, `[입양 상담 희망]`, `[공고 홍보 응원]`을 등록하면 모든 사용자 화면의 관심 지수와 참여자 명단에 실시간 반영됩니다.
* **한 줄 릴레이 응원 및 홍보 인증:** 회원의 이름(`displayName`)이 자동 태그되는 응원·SNS 공유 인증 댓글을 통해 보호소 공고 확산을 유도합니다.
* **내 관심 릴레이 트래커:** 상단 `[내 관심 릴레이]` 탭에서 내가 참여한 동물들의 공고 종료 D-Day 상태를 한눈에 추적할 수 있습니다.

---

## 🛠 기술 스택 및 아키텍처
* **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+ Modules)
* **Backend / BaaS:** Firebase Authentication (Email/Password), Cloud Firestore
* **Open API:** 공공데이터포털 (`data.go.kr`) 국가동물보호정보시스템 구조 동물 조회 서비스
* **Deployment:** GitHub Pages (정적 웹 호스팅)

```text
shelter-relay-app/
├── index.html             # 메인 UI, 필터 바, 인증 및 상세 릴레이 모달
├── css/
│   └── style.css          # 반응형 카드 그리드 및 D-Day 긴급 배지 스타일
├── js/
│   ├── config.js          # Firebase 설정 및 공공데이터 API 키 관리
│   ├── firebase-init.js   # Firebase SDK 초기화
│   ├── auth.js            # 이메일 검증, 회원가입(displayName), 로그인/로그아웃
│   ├── api.js             # 구조 동물 Open API 호출 및 D-Day 긴급도 가공
│   ├── relay.js           # Firestore 기반 실시간 임보/입양 관심 릴레이 로직
│   └── main.js            # UI 렌더링 및 이벤트 컨트롤러
└── README.md              # 프로젝트 개요 및 아키텍처 문서