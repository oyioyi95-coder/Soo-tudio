/* ============================================================
   Soo-tudio · Firebase 설정

   지금은 null 이라서 "로컬 데모 모드"로 돌아갑니다.
   (새 메시지·업무·메모가 이 브라우저의 localStorage 에 저장돼요.)

   Firebase 를 쓰려면 아래 주석을 풀고, 콘솔에서 받은 값을 채우세요.
   → https://console.firebase.google.com → 프로젝트 만들기 → 웹 앱 추가

   값이 채워지면 앱은 자동으로 실시간 동기화 모드로 바뀝니다.
   · projectId 가 있으면  → Firestore  (doc: sootudio/office, onSnapshot)
   · databaseURL 만 있고 projectId 가 없으면 → Realtime Database (ref: sootudio/office, onValue)
   ============================================================ */

window.FIREBASE_CONFIG = null;

/*
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "soo-tudio.firebaseapp.com",
  projectId: "soo-tudio",
  storageBucket: "soo-tudio.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxxxxxx"
};
*/

/* Realtime Database 를 쓸 때는 위 대신 아래처럼 (projectId 는 넣지 않습니다):
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "soo-tudio.firebaseapp.com",
  databaseURL: "https://soo-tudio-default-rtdb.firebaseio.com",
  projectId: "",
  appId: "1:000000000000:web:xxxxxxxxxxxx"
};
*/
