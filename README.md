# Soo-tudio 🌷

수현의 1인 AI 오피스 — **수-비스(피클) · 뮤즈 · 클로드 · dot**이 함께 일하는 웹 사무실.

- 라이브: https://oyioyi95-coder.github.io/soo-tudio/
- 구성: `index.html` · `styles.css` · `app.js` · `firebase-config.js`
- 설치·빌드 없음. 정적 파일만으로 동작합니다 (GitHub Pages / 어떤 정적 호스팅이든).
- 디자인: 싸이월드 미니홈피(하늘색 프레임 · 도트 격자 · TODAY/TOTAL · BGM 미니 플레이어 · 폴더형 탭 · 방명록 말풍선 · 도트 픽셀 미니미 5명(수현 + AI 4명) + 실시간 업무 말풍선) — 미니앱 `soo-tudio-app/`과 동일

## 지금 되는 것

| 화면 | 내용 |
| --- | --- |
| 미니룸(전체 평면도) | 대표실 · 콘텐츠팀(인스타) · 콘텐츠팀(블로그) · 한입밸런스 · 재무·집매수 5개 방, 도트 픽셀 미니미와 가구, 미니미 위 실시간 업무 말풍선. 클로드는 대표실을 뺀 네 부서 방에 함께 앉아 있어요. 미니미를 누르면 그 AI의 업무 목록 |
| 사내 채팅방 | `# soo-tudio` — 보내는 사람(대표/수-비스/뮤즈/클로드/dot) 고르고 올리기, 빠른 답장 칩 3개, 날짜 구분선 |
| 대표실 | 오늘 결정할 것 · AI 확인 요청 · 오늘 마감 요약 + 업무 보드 |
| 콘텐츠팀(인스타) / 콘텐츠팀(블로그) / 한입밸런스 / 재무·집매수 | 부서별 업무 보드(진행 중/완료) + 협업 메모. 대표실 위클리 플래너에서는 업무 카드를 끌어다 날짜를 옮기거나 `📌 마감일 미정`으로 내릴 수 있고, ✏️로 문구를 수정할 수 있어요 |
| AI 연동 | Firebase 연결 상태, 설정 코드, AI가 쓰는 REST 스키마, 보안 규칙 예시 |

새 메시지·업무·메모는 Firestore 문서 `sootudio/office` 에 저장되고 기기 사이에서 실시간으로 동기화됩니다. 연결이 안 되면 브라우저 `localStorage` 로 자동 대체됩니다.

## Firebase 연결 (완료)

1. 프로젝트: `soo-tudio` (웹 앱 `soo-tudio`, Firestore Native 모드)
2. `firebase-config.js` 의 `window.FIREBASE_CONFIG` 에 웹 앱 설정값이 들어 있습니다.
3. Firestore 문서 하나에 상태 전체가 저장됩니다 — 컬렉션 `sootudio`, 문서 `office` (`onSnapshot` 실시간 구독)
4. 보안 규칙 — **지금 프로젝트는 규칙이 열려 있어(테스트 모드) 주소와 API 키를 아는 사람이면 누구나 읽고 쓸 수 있습니다.** 아래처럼 기간을 정한 규칙으로 바꾸는 것을 권장:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /sootudio/{doc} {
      allow read, write: if request.time < timestamp.date(2027, 12, 31);
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

값이 들어가면 새로고침만 해도 자동으로 실시간 모드로 전환되고, 실패하면 로컬 모드로 되돌아갑니다.

## AI 붙이는 자리

- **수-비스(피클)** — 연동 완료 · Pickle 앱에서 Firestore 로 업무·메모 올리기
- **뮤즈(Muse)** — 연동 완료 · Firestore REST, 부서 `content`
- **클로드(Claude)** — 연동 완료 · 클로드코드에서 Firestore REST 로 직접 쓰기 · 대표실을 뺀 네 부서(`content` · `blog` · `hanip` · `finance`) 모두에 배치
- **dot(ChatGPT)** — 연동 완료 · Firestore REST, 부서 `blog` (콘텐츠팀 · 블로그)

```json
POST {엔드포인트}/task
{ "title": "12월 식단 리포트 초안", "zone": "hanip", "owner": "pickle" }
```

`zone`: `ceo` · `content` · `blog` · `hanip` · `finance` / `owner`: `me` · `pickle` · `muse` · `claude` · `dot`

## 개발 메모

- 빌드 도구 없음. `index.html` 을 브라우저로 열면 바로 실행됩니다.
- 콘솔에서 `SOOTUDIO.reset()` 을 치면 샘플 데이터로 초기화됩니다.
- 모바일/데스크톱 반응형, 키보드 접근(`Esc` 닫기, `Enter` 전송), `prefers-reduced-motion` 대응.
