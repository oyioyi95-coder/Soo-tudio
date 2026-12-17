/* ============================================================
   Soo-tudio · Firebase 설정

   수현 님 Firebase 프로젝트(soo-tudio)의 웹 앱 설정이 들어가 있습니다.
   값이 채워져 있으므로 앱은 자동으로 실시간 동기화 모드로 돌아갑니다.

   · projectId 가 있으면  → Firestore  (doc: sootudio/office, onSnapshot)
   · databaseURL 만 있고 projectId 가 없으면 → Realtime Database (ref: sootudio/office, onValue)

   ※ 이 값은 웹 앱 공개 설정입니다(브라우저에 그대로 내려가는 값).
     실제 접근 권한은 Firestore 보안 규칙으로만 결정되므로, 규칙 관리는
     Firebase 콘솔 → Firestore Database → 규칙 에서 합니다.
   ============================================================ */

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBnyKWf3q5teOxBfjcdg7Cka7BnnHBwzBA",
  authDomain: "soo-tudio.firebaseapp.com",
  projectId: "soo-tudio",
  storageBucket: "soo-tudio.firebasestorage.app",
  messagingSenderId: "170093805363",
  appId: "1:170093805363:web:286741cf3dd2bc133a0846"
};

/* Realtime Database 로 바꾸고 싶을 때만 아래처럼 (projectId 는 빈 값으로):
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBnyKWf3q5teOxBfjcdg7Cka7BnnHBwzBA",
  authDomain: "soo-tudio.firebaseapp.com",
  databaseURL: "https://soo-tudio-default-rtdb.firebaseio.com",
  projectId: "",
  appId: "1:170093805363:web:286741cf3dd2bc133a0846"
};
*/
