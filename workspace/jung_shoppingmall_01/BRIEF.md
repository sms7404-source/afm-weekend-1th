# Brief: JUNG (정) - 일본 생활용품 직수입 쇼핑몰

> 수익 목적의 2030 여성 타겟 MUJI 감성 일본 생활용품 직수입 웹 쇼핑몰

## Goal
- **목적**: 수익 창출 (일본 생활용품 직수입 판매)
- **플랫폼**: 웹
- **마케팅**: 일본 현지 SNS(LINE 등) 활용 마케팅

## Requirements
- [x] 1. 회원가입/로그인 (JWT 인증) + 비회원 주문 지원
- [x] 2. 상품 목록 (카테고리별 필터: 주방, 욕실/세탁, 문구, 인테리어)
- [x] 3. 상품 검색 (상품명 키워드 검색)
- [x] 4. 상품 상세페이지 (이미지, 설명, 가격, 원산지 표시)
- [x] 5. 장바구니 (추가/수량변경/삭제, 회원/비회원 분리 — 비회원: localStorage, 회원: 서버 DB 동기화, 로그인 시 게스트 cart 병합)
- [x] 6. 주문/결제 (토스페이먼츠 테스트 키 연동)
- [x] 7. 주문내역 조회 (회원: 마이페이지, 비회원: 주문번호 조회)
- [x] 8. 관리자 페이지 (대시보드, 상품 CRUD + 재고 알림, 주문 관리 + 상세/검색/필터, 회원 관리)
- [x] 9. 배송지 입력 (주문 시 수집)
- [x] 10. 전환율 최적화 UI (프로모션 배너, 한정수량 표시, 구매 유도 CTA)
- [x] 11. SNS 공유 버튼 (LINE/Twitter/카카오톡 - 상품 상세페이지)
- [x] 12. OG 메타태그 (SNS 공유 시 썸네일+설명 표시)
- [x] 13. LINE 문의 플로팅 버튼

## Constraints
- Express + Supabase PostgreSQL + React CDN + Tailwind CSS
- 단일 index.html + server.js 구조 (기존 프로젝트 패턴)
- 토스페이먼츠 테스트 키 사용
- 관리자 계정 1개 (하드코딩)
- 상품 이미지는 placeholder 사용

## Non-goals
- 배송 추적 기능
- 소셜 로그인 (카카오, 네이버 등)
- 리뷰/평점 시스템
- 쿠폰/포인트 시스템
- 실결제 연동

## Style
- MUJI 감성 미니멀 디자인
- 화이트 배경, 세리프 폰트
- 깔끔한 그리드 레이아웃
- 일본어 감성 요소 (카테고리명 등에 일본어 병기)

## Marketing Strategy
- **채널**: 일본 현지 SNS (LINE, Twitter) + 한국 SNS (카카오톡)
- **전술**: LINE 공식 계정 운영, 상품 공유를 통한 바이럴, LINE 1:1 문의 지원
- **기술 지원**: OG 메타태그로 공유 최적화, SNS 공유 버튼, LINE 플로팅 문의 버튼

## Changelog

### 2026-03-02: 회원/비회원 장바구니 분리 — 서버 동기화
- **변경 파일**: `index.html` (AppProvider 내 장바구니 로직)
- **배경**: 장바구니가 100% localStorage 기반이라 로그인/비로그인 구분 없이 동일한 cart 사용. 서버 `/api/cart` CRUD가 존재하지만 클라이언트에서 미사용 상태였음.
- **변경 내용**:
  1. `serverCartToClient` 헬퍼 추가 — 서버 응답(row.id → cartId)을 클라이언트 cart item 형태로 변환
  2. localStorage 저장 조건부 — 비로그인(`!token`) 시에만 localStorage에 cart 저장
  3. 마운트 시 서버 cart 로드 — 페이지 새로고침 시 로그인 상태면 `GET /api/cart`로 cart 복원
  4. `addToCart` 서버 동기화 — optimistic update 유지 + `POST /api/cart` → 재조회
  5. `removeFromCart` 서버 DELETE — `DELETE /api/cart/:cartId` 호출
  6. `updateCartQuantity` 서버 PUT — `PUT /api/cart/:cartId` 호출
  7. `login` 게스트 cart 병합 — 게스트 localStorage cart를 서버에 POST 후 병합 결과 로드, localStorage cart 정리
  8. `logout` cart 초기화 — cart 비우고 localStorage(cart/user/token) 전체 정리
- **동작 원리**: 비회원은 localStorage, 회원은 서버 DB가 source of truth. 로그인 시 자동 병합, 로그아웃 시 초기화.

### 2026-03-05: 관리자 페이지 필수 기능 확장
- **변경 파일**: `server.js` (API 3개 추가), `index.html` (AdminPage 전면 개편)
- **배경**: 관리자 페이지에 상품 CRUD와 주문 상태 변경만 있어 실제 운영 불가. 대시보드, 주문 상세, 검색/필터, 재고 관리, 회원 관리가 모두 부재.
- **변경 내용**:
  - **server.js**: `GET /api/admin/stats` (매출/주문/회원 통계), `GET /api/admin/users` (회원 목록), `DELETE /api/admin/users/:id` (회원 삭제, admin 보호)
  - **대시보드 탭** (신규, 기본 탭): 통계 카드 4개 (오늘/이번달 매출, 오늘 주문, 총 회원), 재고 부족 상품 목록 (긴급/부족 배지), 최근 주문 5건
  - **상품 관리 탭** (개선): 재고 하이라이트 (stock<5 빨강, <10 주황), 정렬 (ID/가격/재고/이름), 재고 부족 필터
  - **주문 관리 탭** (개선): 상태별 필터 버튼, 주문번호 검색, 행 클릭 시 아코디언 상세 (주문 항목/배송지/결제 정보)
  - **회원 관리 탭** (신규): 회원 목록 (역할 배지), 회원 삭제 (admin 삭제 불가)
- **탭 구조**: 2탭 → 4탭 (대시보드 / 상품 관리 / 주문 관리 / 회원 관리)

## Key Concepts
- **직수입**: 일본에서 직접 수입한 생활용품 (원산지: 일본)
- **생활용품**: 주방용품, 욕실/세탁용품, 문구, 인테리어 소품
- **JUNG (정)**: 쇼핑몰 브랜드명
