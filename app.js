/* ============================================================
   Soo-tudio · 수현의 1인 AI 오피스
   app.js — 상태 · 렌더 · 이벤트 · Firebase 어댑터
   (싸이월드 미니홈피 리디자인: 기능·저장 키는 그대로)

   동작 모드
   · FIREBASE_CONFIG 가 null  → 로컬 데모 모드 (localStorage 저장)
   · FIREBASE_CONFIG 가 채워짐 → Firestore / Realtime Database 실시간 동기화
   ============================================================ */
(() => {
  "use strict";

  /* ── 기본 정의 ─────────────────────────────────────────── */
  const STORAGE_KEY = "sootudio.state.v1";
  const FB_VERSION = "10.12.5";
  const FB_DOC = { col: "sootudio", doc: "office" };

  const ASSISTANTS = {
    me: {
      id: "me", name: "수현", short: "대표(나)", alias: "나", role: "대표 · CEO",
      initial: "🌷", zone: "ceo", color: "me"
    },
    pickle: {
      id: "pickle", name: "수-비스", short: "수-비스", alias: "피클", role: "피클 · 비서",
      initial: "ㄷ", zone: "hanip", color: "pickle"
    },
    muse: {
      id: "muse", name: "뮤즈", short: "뮤즈", alias: "Muse", role: "Muse · 콘텐츠",
      initial: "M", zone: "content", color: "muse"
    },
    claude: {
      id: "claude", name: "클로드", short: "클로드", alias: "Claude", role: "Claude · 개발",
      initial: "C", zone: "finance", color: "claude"
    },
    dot: {
      id: "dot", name: "dot", short: "dot", alias: "dot", role: "ChatGPT · 리서치",
      initial: "D", zone: "blog", color: "dot"
    }
  };
  const AI_IDS = ["pickle", "muse", "claude", "dot"];

  const ZONES = {
    ceo: { id: "ceo", name: "대표실", emoji: "🌷", desc: "결정하고, 확인하고, 승인하는 자리" },
    content: { id: "content", name: "콘텐츠팀", emoji: "🎬", sub: "인스타", desc: "카드뉴스 · 릴스 · 피드 기획" },
    blog: { id: "blog", name: "콘텐츠팀", emoji: "✍️", sub: "블로그", desc: "글쓰기 · 자동화 · 유입" },
    hanip: { id: "hanip", name: "한입밸런스", emoji: "🥗", desc: "1인 영양관리 사업 · 숨고 · 리포트" },
    finance: { id: "finance", name: "재무·집매수", emoji: "🏠", desc: "가계부 · 디딤돌 · 6억 이하 매물 추적" }
  };

  const TABS = [
    { id: "plan", label: "미니룸", sub: "평면도", ico: "🏠" },
    { id: "chat", label: "사내 채팅방", sub: "방명록", ico: "💬" },
    { id: "ceo", label: "대표실", sub: "결정", ico: "🌷" },
    { id: "content", label: "콘텐츠팀", sub: "인스타", ico: "🎬" },
    { id: "blog", label: "콘텐츠팀", sub: "블로그", ico: "✍️" },
    { id: "hanip", label: "한입밸런스", sub: "사업", ico: "🥗" },
    { id: "finance", label: "재무·집매수", sub: "가계부", ico: "🏠" }
  ];

  /* 부서 선택 드롭다운·배지용 표기 — 콘텐츠팀은 인스타(content)와 블로그(blog) 둘로 나뉩니다 */
  const zoneLabel = (z) => `${z.emoji} ${z.name}${z.sub ? ` (${z.sub})` : ""}`;

  /* 부서 탭 상단 멤버 칩 — 대표실(ceo)을 뺀 모든 부서에 클로드(claude)가 함께합니다 */
  const ZONE_MEMBERS = {
    ceo: ["me"],
    content: ["muse", "dot", "pickle", "claude"],
    blog: ["dot", "muse", "claude"],
    hanip: ["pickle", "me", "claude"],
    finance: ["claude", "pickle"]
  };

  /* 미니룸 평면도 방마다 앉는 자리 — 대표실(ceo)만 빼고 네 부서 방 모두에 클로드 자리가 있어요 */
  const ZONE_DESKS = {
    ceo: ["me"],
    content: ["muse", "claude"],
    blog: ["dot", "claude"],
    hanip: ["pickle", "claude"],
    finance: ["claude"]
  };

  const CHIPS = ["오늘 한 일 완료!", "인수인계 확인", "수고했어요 🌸"];

  /* ── 정기 감시 (수-비스가 정기적으로 챙겨보는 것 — Firestore `watches`) ──
     문서에 `watches`가 없거나 비어 있을 때만 아래 기본 목록을 폴백으로 보여줘요.
     Firestore에 `watches`가 저장돼 있으면 그 내용을 그대로 렌더링하므로,
     앞으로 수-비스가 정기 감시를 추가·수정할 때는 코드 재배포 없이 `watches`만 고치면 돼요. */
  const WATCH_FALLBACK = [
    { id: "w-briefing", title: "아침 브리핑 · 옷차림 · 집 매수 소식", schedule: "매일 05:15",
      note: "서울·용인 날씨, 옷차림, 5개 지역 매수·시장 신호" },
    { id: "w-prices", title: "7개 지역 호가·실거래 전수 추적", schedule: "월·목 08:00",
      note: "300세대↑ 560단지 구글 시트 누적" },
    { id: "w-auction", title: "경매 물건 주간 감시", schedule: "월 09:00",
      note: "최저가 7억대 · 아실 미리보기 · 아파트" },
    { id: "w-cheongyak", title: "서울·수도권 청약 일정 트래킹", schedule: "월·목 09:30",
      note: "2027 서울 34곳 · 수도권 신규 접수" },
    { id: "w-survey", title: "공공기관 설문 커피 찾기", schedule: "월·목 10:00",
      note: "공식 주소 기준, 주 2회" },
    { id: "w-hospital-jobs", title: "신규 종합병원 보건·영양 채용", schedule: "화·금 10:00",
      note: "600병상↑ 신규 12곳 공고" },
    { id: "w-savings", title: "청년미래적금 3차 모집 알림", schedule: "월·목 10:30",
      note: "3차 모집 공고 확인" },
    { id: "w-toheje", title: "안양 동안구 토허제 연장 확인", schedule: "월·목 11:00",
      note: "평촌 2차 고시 · 연장 여부" },
    { id: "w-hospital-grade", title: "제6기 상급종합병원 지정 발표", schedule: "매일 14:00",
      note: "보건복지부 공식 발표 감시" }
  ];
  const watchSeed = () => WATCH_FALLBACK.map((w) => Object.assign({}, w));

  /* Firestore `watches` 정규화 — 없거나 비어 있을 때만 기본 목록 폴백 */
  function normalizeWatches(arr) {
    const list = (Array.isArray(arr) ? arr : [])
      .filter((w) => w && typeof w === "object")
      .map((w, i) => ({
        id: (w.id != null && String(w.id)) || `w-${i + 1}`,
        title: w.title != null ? String(w.title) : "",
        schedule: w.schedule != null ? String(w.schedule) : "",
        note: w.note != null ? String(w.note) : ""
      }))
      .filter((w) => w.title);
    return list.length ? list : watchSeed();
  }

  /* ── 초기 데이터 ───────────────────────────────────────── */
  const todayAt = (h, m) => {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };

  /* ── 날짜 도우미 (마감일 due: "YYYY-MM-DD", 로컬 시간 기준) ── */
  const WD_KO = ["일", "월", "화", "수", "목", "금", "토"];
  const pad2 = (n) => String(n).padStart(2, "0");
  const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const todayISO = () => isoOf(new Date());
  const parseISO = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (isNaN(d) || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return d;
  };
  const normalizeDue = (v) => (parseISO(v) ? String(v) : "");
  const addDaysISO = (iso, n) => {
    const d = parseISO(iso);
    if (!d) return iso;
    d.setDate(d.getDate() + n);
    return isoOf(d);
  };
  const dayNum = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
  };
  const diffDaysISO = (a, b) => {
    const x = dayNum(a), y = dayNum(b);
    return x == null || y == null ? null : x - y;
  };
  const mondayOf = (iso) => {
    const d = parseISO(iso);
    if (!d) return iso;
    const wd = d.getDay(); /* 0=일 … 6=토 → 월요일 시작 */
    d.setDate(d.getDate() + (wd === 0 ? -6 : 1 - wd));
    return isoOf(d);
  };
  const dowOf = (iso) => {
    const d = parseISO(iso);
    return d ? WD_KO[d.getDay()] : "";
  };
  const dateShort = (iso) => {
    const d = parseISO(iso);
    return d ? `${d.getMonth() + 1}/${d.getDate()}` : "";
  };

  function seed() {
    const t0 = todayISO();
    return {
      version: 1,
      assistants: {
        pickle: { status: "working", task: "12월 식단 리포트 초안 작성 중 — 문진표 12건 반영" },
        muse: { status: "idle", task: "다음 지시 대기 · 카드뉴스 3편 예약됨" },
        claude: { status: "working", task: "6억 이하 매물 자동 수집 스크립트 점검 중" },
        dot: { status: "idle", task: "dot 합류 완료 · 지시 대기 중" }
      },
      tasks: [
        { id: "t1", title: "12월 셋째 주 인스타 카드뉴스 3편 기획안", zone: "content", owner: "muse", done: false, at: todayAt(9, 20), due: addDaysISO(t0, 1) },
        { id: "t2", title: "Soo-tudio 첫 화면 시안 정리 · 톤 맞추기", zone: "content", owner: "pickle", done: false, at: todayAt(9, 40), due: t0 },
        { id: "t3", title: "블로그 '한입밸런스 오픈 준비기' 초안", zone: "content", owner: "muse", done: true, at: todayAt(9, 5), due: t0 },
        { id: "t4", title: "문진표 12건 → 12월 식단 리포트 초안 만들기", zone: "hanip", owner: "pickle", done: false, at: todayAt(8, 55), due: t0 },
        { id: "t5", title: "숨고 프로필 문구 3안 중 1안 고르기", zone: "hanip", owner: "me", done: false, at: todayAt(10, 2), due: addDaysISO(t0, 2) },
        { id: "t6", title: "카카오톡 채널 환영 메시지 다듬기", zone: "hanip", owner: "me", done: false, at: todayAt(10, 3), due: "" },
        { id: "t7", title: "영양 상담 가격표 최종 확정", zone: "hanip", owner: "me", done: false, at: todayAt(10, 4), due: addDaysISO(t0, 3) },
        { id: "t8", title: "평촌 범계 6억 이하 매물 3건 비교표", zone: "finance", owner: "claude", done: false, at: todayAt(8, 30), due: addDaysISO(t0, 1) },
        { id: "t9", title: "12월 신한카드 내역 가계부에 반영", zone: "finance", owner: "pickle", done: true, at: todayAt(8, 10), due: "" },
        { id: "t10", title: "디딤돌·보금자리론 2027 조건 변경 뉴스 확인", zone: "finance", owner: "claude", done: false, at: todayAt(8, 35), due: addDaysISO(t0, 4) },
        { id: "t11", title: "이번 주 결정: 매수 지역 1순위 확정", zone: "ceo", owner: "me", done: false, at: todayAt(9, 0), due: t0 },
        { id: "t12", title: "Soo-tudio Firebase 프로젝트 만들기 (연동 준비)", zone: "ceo", owner: "me", done: false, at: todayAt(9, 2), due: "" },
        { id: "t13", title: "블로그 '한입밸런스 오픈 준비기' 목차 잡기", zone: "blog", owner: "dot", done: false, at: todayAt(9, 15), due: addDaysISO(t0, 2) }
      ],
      memos: [
        { id: "m1", zone: "hanip", by: "pickle", text: "숨고 첫 견적 문의 2건 — 둘 다 30대 여성, 다이어트 식단 문의였어요. 답변 템플릿 만들어뒀으니 대표님 확인만 해주세요.", at: todayAt(10, 15) },
        { id: "m2", zone: "finance", by: "claude", text: "평촌·산본 6억 이하 매물이 이번 주 3건 늘었어요. 조건(300세대 이상)에 맞는 건 2건. 시트는 자동 갱신 중입니다.", at: todayAt(10, 32) },
        { id: "m3", zone: "content", by: "muse", text: "카드뉴스 톤은 크림+핑크 파스텔로 통일할게요. 폰트는 Pretendard, 캡션은 2줄 이하로 맞췄습니다.", at: todayAt(11, 2) },
        { id: "m4", zone: "blog", by: "dot", text: "블로그 주제 5개 후보 정리했어요. 인스타 카드뉴스와 겹치지 않게 '준비 과정' 이야기로 가면 좋을 것 같아요.", at: todayAt(10, 50) }
      ],
      messages: [
        { id: "c1", sender: "muse", text: "오늘 작업: 한입밸런스 12월 식단 리포트 템플릿 새로 만들기 — 문진표 항목 6가지를 그대로 살려서 HTML 리포트 초안까지 준비해뒀어요. 표는 3열로 줄였고, 인쇄했을 때 한 장에 들어가게 맞췄습니다.", at: todayAt(10, 12) },
        { id: "c2", sender: "pickle", text: "12/17 아침 브리핑 완료 — 오늘 영하 3도, 집 매수 소식 1건(평촌 범계 6억 초과라 보류), 카드 내역은 새로 들어온 게 없어요. 공공기관 설문은 이번 주 2회 기준으로 목요일 1건 찾았습니다.", at: todayAt(10, 41) },
        { id: "c3", sender: "claude", text: "Soo-tudio 기본 구조 준비 끝 — 화면·채팅·업무 보드 다 붙였고 firebase-config.js만 비워뒀어요. 저장소만 만들면 GitHub Pages에 바로 올라가고, Firebase 값 넣으면 실시간 동기화로 바뀝니다. AI 연동 버튼에서 상태 보세요.", at: todayAt(11, 5) },
        { id: "c4", sender: "me", text: "수고했어요 🌸 오늘은 사내 채팅방부터 써보자. 나머지는 천천히.", at: todayAt(11, 7) },
        { id: "c5", sender: "pickle", text: "네! 여기 올린 업무는 부서 보드에도 같이 쌓여요. 저녁에 하루 정리해서 올릴게요.", at: todayAt(11, 9) }
      ],
      watches: watchSeed()
    };
  }

  /* ── 상태 ─────────────────────────────────────────────── */
  let state = loadLocal();
  let activeTab = "chat";
  let draft = "";
  let sender = "me";
  let backend = { mode: "local", label: "로컬 데모 모드", push: null, info: "" };
  let bgmOn = false;
  let chatLastId = null;
  let chatSmoothUntil = 0;
  const expandedMemos = new Set();   /* 펼쳐 둔 협업 메모 id — 재렌더돼도 유지 */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && Array.isArray(data.tasks) && Array.isArray(data.messages)) return normalize(data);
      }
    } catch (e) { /* ignore */ }
    return seed();
  }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* quota */ }
    if (backend.push) {
      clearTimeout(persist._t);
      persist._t = setTimeout(() => backend.push(state), 260);
    }
  }

  const uid = (p = "id") => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const timeFmt = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  };
  /* 방명록 · 일촌평 감성 타임스탬프 2005.03.12 14:22 → 12.18 14:22 */
  const stampFmt = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const dateFmt = (d = new Date()) =>
    `${d.getMonth() + 1}월 ${d.getDate()}일`;

  const assistantOf = (id) => ASSISTANTS[id] || ASSISTANTS.me;
  const ME_TASK_DEFAULT = "오늘 오후: 숨고 견적 확인 · 평촌 매물 3건 비교";
  const ME_SPEECH = "출근 중";
  const statusOf = (id) => ((state.assistants && state.assistants[id] && state.assistants[id].status) || "idle");
  const taskOf = (id) => {
    if (id === "me") return ((state.assistants && state.assistants.me && state.assistants.me.task) || ME_TASK_DEFAULT);
    return ((state.assistants && state.assistants[id] && state.assistants[id].task) || "");
  };
  const isWorking = (id) => (id === "me" ? true : statusOf(id) === "working");
  const stateTextOf = (id) => (id === "me" ? "근무 중" : (isWorking(id) ? "일하는 중" : "대기 중"));
  const speechOf = (id) => {
    if (id === "me") return ME_SPEECH;
    const t = taskOf(id);
    if (t) return t;
    return isWorking(id) ? "일하고 있어요" : "다음 지시 기다려요";
  };

  /* ── 픽셀 캐릭터 · 가구 (정통 싸이월드 도트 스타일) ─────── */
  const PX_LINE = "#2b221e";

  /* 도트 맵 → crispEdges SVG (같은 색 가로 픽셀은 한 rect 로 합쳐요) */
  function pixelSVG(rows, pal, cls = "px") {
    const w = rows[0].length, h = rows.length;
    let out = "";
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      let x = 0;
      while (x < w) {
        const ch = row[x];
        if (ch === ".") { x++; continue; }
        let x2 = x + 1;
        while (x2 < w && row[x2] === ch) x2++;
        const fill = ch === "#" ? PX_LINE : ((pal && pal[ch]) || "#000000");
        out += `<rect x="${x}" y="${y}" width="${x2 - x}" height="1" fill="${fill}"/>`;
        x = x2;
      }
    }
    return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${out}</svg>`;
  }

  /* 20×26 도트 미니미 — 1px 진한 외곽선(#2b221e) + 2~3톤 명암 */
  const SPRITES = {
    me: {
      pal: {
        h: "#6b4630", H: "#97674a", d: "#4b2f1f",
        s: "#ffe2cc", S: "#efbf9f", n: "#e3aa8b",
        w: "#ffffff", k: "#33262b",
        p: "#f8a4b6", m: "#cf6b76",
        t: "#f08fae", T: "#fbc0d2", u: "#d56e8e", b: "#ffffff",
        l: "#4e5f80", L: "#7086aa",
        o: "#5c3c2b", O: "#83593f"
      },
      rows: [
        "......########......",
        "....#hHHHhhhHhh#....",
        "...#hHHHhhhhHhdh#...",
        "..#hhHhhhhhhhdhhh#..",
        "..#hhhhhhhhhhddhh#..",
        "..#hssssssssssssh#..",
        "..#hswksssssswksh#..",
        "..#hskksssssskksh#..",
        "..#hskksssssskksh#..",
        "..#hsssssnssssssh#..",
        "..#hppsssssssspph#..",
        "..#hsssssmmsssssh#..",
        "..#hssssssssssssh#..",
        "..#h############h#..",
        ".......#ssss#.......",
        "..######wwww######..",
        ".#Tt#Ttttwwtttu#Tt#.",
        ".#Tt#tttttttttu#tt#.",
        ".#Tt#ttttbttttu#tt#.",
        ".#Tt#tttttttttu#tt#.",
        ".#tu#ttttbttttu#uu#.",
        ".#sS#tttttttttu#Ss#.",
        "....#lLlllllLll#....",
        "...#lLllllllLlll#...",
        ".....#sS#..#Ss#.....",
        "....#oOo#..#oOo#...."
      ]
    },
    pickle: {
      pal: {
        y: "#f7d14f", Y: "#ffe98c", o: "#e3ae3a", O: "#c88e27",
        w: "#ffffff", k: "#2f2733", p: "#f7a58f",
        f: "#dd9f36", F: "#f2bd5d"
      },
      rows: [
        "....................",
        "....................",
        "....................",
        "....................",
        "....###..##..###....",
        "...#YYYY#YY#YYYY#...",
        "..#YYyyyyyyyyyyyY#..",
        ".#YYyyyyyyyyyyyooo#.",
        ".#Yyyyyyyyyyyyooo#..",
        ".#Yyyyyyyyyyyyooo#..",
        ".#Yywkkyywkkyyyooo#.",
        ".#Yykkkyykkkyyyooo#.",
        ".#Yykkwyykkwyyyooo#.",
        ".#Yyppyyyyyyppyooo#.",
        ".#Yyyyyyyyyyyoooo#..",
        ".#Yyyyyyyyyoo#......",
        ".#Yyyyyyyoo#........",
        ".#Yyyyyyyoo#........",
        ".#Yyyyyyyyyoo#......",
        ".#Yyyyyyyyyyyoooo#..",
        ".#Yyyyyyyyyyyoooo#..",
        "..#Yyyyyyyyyyyooo#..",
        "...#Yyyyyyyyyooo#...",
        ".....##########.....",
        "....#ff#....#ff#....",
        "....####....####...."
      ]
    },
    muse: {
      pal: {
        h: "#b7a3ea", H: "#ddd0fc", d: "#8b72d2",
        s: "#ffe2cc", S: "#efbf9f", n: "#e3aa8b",
        w: "#ffffff", k: "#33262b",
        p: "#f8a4b6", m: "#cf6b76",
        t: "#8367cc", T: "#ab90ea", u: "#6349a6", b: "#fff6e6",
        l: "#4b3f77", L: "#6c5ba3",
        o: "#3f345f", O: "#5d4e88",
        g: "#ffd45e", G: "#fff1b8", c: "#7a5fc0"
      },
      rows: [
        "......########......",
        "....#hHHHhhhHhh#....",
        "...#hHHHhhhhHhdh#...",
        "..#hhHhhhhhhhhGgh#..",
        "..#hhhhhhhhhhddhh#..",
        "..#hssssssssssssh#..",
        "..#hswksssssswksh#..",
        "..#hskksssssskksh#..",
        "..#hskksssssskksh#..",
        "..#hsssssnssssssh#..",
        "..#hppsssssssspph#..",
        "..#hsssssmmsssssh#..",
        "..#hssssssssssssh#..",
        "..#h############h#..",
        "..#h#..#ssss#..#h#..",
        "..######wwww######..",
        ".#Tt#Ttttwwtttu#Tt#.",
        "#####Tttttttttu#Tt#.",
        "#cbb#ttttbttttu#tt#.",
        "#cbb#tttttttttu#tt#.",
        "#cbb#ttttbttttu#uu#.",
        "#####tttttttttu#Ss#.",
        "....#lLlllllLll#....",
        "...#lLllllllLlll#...",
        ".....#sS#..#Ss#.....",
        "....#oOo#..#oOo#...."
      ]
    },
    claude: {
      pal: {
        h: "#c2603f", H: "#e58a6a", d: "#9a472b",
        q: "#3b3f4a", Q: "#5c6474",
        s: "#ffe2cc", S: "#efbf9f", n: "#e3aa8b",
        w: "#ffffff", k: "#33262b",
        p: "#f8a4b6", m: "#cf6b76",
        t: "#e27b55", T: "#f29c7c", u: "#c05c3a",
        l: "#4e4a55", L: "#6f6b78",
        o: "#3a3337", O: "#575056"
      },
      rows: [
        "......########......",
        "....#qQQqqqqqqq#....",
        "...#hHHHhhhhHhdh#...",
        "..#hhHhhhhhhhdhhh#..",
        "..#hhhhhhhhhhddhh#..",
        "..#hssssssssssssh#..",
        "..#hswksssssswksh#..",
        ".#qQskksssssskksQq#.",
        ".#qQskksssssskksQq#.",
        ".#qQsssssnssssssQq#.",
        ".#qQppssssssssppQq#.",
        "..#hsssssmmsssssh#..",
        "..#hssssssssssssh#..",
        "..#h############h#..",
        ".......#ssss#.......",
        "..######uuuu######..",
        ".#Tt#Tttuuuuttu#Tt#.",
        ".#Tt#tttttttttu#tt#.",
        ".#Tt#tttttwtttu#tt#.",
        ".#Tt#ttttwwwttu#tt#.",
        ".#tu#tttttwtttu#uu#.",
        ".#sS#tttttttttu#Ss#.",
        "....#uttttttttu#....",
        "....#lLlllllLll#....",
        ".....#lL#..#lL#.....",
        "....#oOo#..#oOo#...."
      ]
    },
    dot: {
      pal: {
        h: "#2bb89c", H: "#7fe6d1", d: "#1a8f7c",
        G: "#f4fffb", g: "#d6f7ef",
        s: "#ffe2cc", S: "#efbf9f", n: "#e3aa8b",
        w: "#ffffff", k: "#33262b",
        p: "#f8a4b6", m: "#cf6b76",
        t: "#63d4be", T: "#a6ecdd", u: "#2bb89c",
        l: "#2f5d6b", L: "#4a7f8f",
        o: "#2b4a52", O: "#3f6a74"
      },
      rows: [
        "......########......",
        "....#hHHHhhhHhh#....",
        "...#hHHhhhhhhhdh#...",
        "..#hhHhhhhhhhhGGh#..",
        "..#hhhhhhhhhhddgh#..",
        "..#hssssssssssssh#..",
        "..#hswksssssswksh#..",
        "..#hskksssssskksh#..",
        "..#hskksssssskksh#..",
        "..#hsssssnssssssh#..",
        "..#hppsssssssspph#..",
        "..#hsssssmmsssssh#..",
        "..#hssssssssssssh#..",
        "..#h############h#..",
        "..#h#..#ssss#..#h#..",
        "..######wwww######..",
        ".#Tt#Ttttwwtttu#Tt#.",
        ".#Tt#tttttttttu#tt#.",
        ".#Tt#ttttuttttu#tt#.",
        ".#Tt#tttttttttu#tt#.",
        ".#tu#ttttuttttu#uu#.",
        ".#sS#tttttttttu#Ss#.",
        "....#lLlllllLll#....",
        "...#lLllllllLlll#...",
        ".....#sS#..#Ss#.....",
        "....#oOo#..#oOo#...."
      ]
    }
  };

  function pixelPerson(id) {
    const key = SPRITES[id] ? id : "me";
    return pixelSVG(SPRITES[key].rows, SPRITES[key].pal, "px px-" + key);
  }

  /* 미니룸 가구 — 1px 외곽선(gOutline) + 입체 음영 도트 소품 */
  const FURN_PAL = {
    w: "#ffffff", W: "#eef3f7", g: "#c6d2dc", G: "#98aabb", D: "#586b7d",
    b: "#e3bb8d", B: "#f5d8b3", r: "#c08a5c", R: "#8f6039",
    e: "#7cc48a", E: "#aee2b0", f: "#4f9c74", F: "#3c7d5c",
    t: "#d98f66", T: "#f2b48c", u: "#ad6845",
    c: "#bfe3f7", C: "#eaf7ff", k: "#3a4b5c", y: "#ffd45e", Y: "#fff0b0",
    p: "#f2a7bd", q: "#b9a3ec", m: "#e2789f", M: "#f7c1d5",
    l: "#6b4a3a", x: "#d0d9e2"
  };

  function grid(w, h) {
    const g = [];
    for (let y = 0; y < h; y++) g.push(new Array(w).fill("."));
    return { w, h, g };
  }
  function gRect(G, x, y, w, h, ch) {
    for (let yy = y; yy < y + h; yy++) {
      if (yy < 0 || yy >= G.h) continue;
      for (let xx = x; xx < x + w; xx++) {
        if (xx < 0 || xx >= G.w) continue;
        G.g[yy][xx] = ch;
      }
    }
  }
  function gPx(G, x, y, ch) {
    if (y >= 0 && y < G.h && x >= 0 && x < G.w) G.g[y][x] = ch;
  }
  function gOutline(G) {
    const add = [];
    for (let y = 0; y < G.h; y++) {
      for (let x = 0; x < G.w; x++) {
        if (G.g[y][x] !== ".") continue;
        const n = (G.g[y - 1] && G.g[y - 1][x]) || (G.g[y + 1] && G.g[y + 1][x]) || G.g[y][x - 1] || G.g[y][x + 1];
        if (n && n !== "." && n !== "#") add.push([x, y]);
      }
    }
    add.forEach(([x, y]) => { G.g[y][x] = "#"; });
  }

  function gPlant(G, x, baseY) {
    // 화분 + 잎 (오른쪽 위 구석 장식)
    gRect(G, x, baseY - 5, 6, 2, "t");
    gRect(G, x, baseY - 5, 6, 1, "T");
    gRect(G, x + 1, baseY - 3, 4, 3, "u");
    gRect(G, x, baseY - 4, 1, 1, "t");
    gRect(G, x + 5, baseY - 4, 1, 1, "u");
    gRect(G, x + 2, baseY - 14, 1, 9, "f");
    gRect(G, x - 1, baseY - 11, 2, 2, "e");
    gRect(G, x + 2, baseY - 12, 2, 2, "E");
    gRect(G, x + 4, baseY - 10, 1, 2, "e");
    gRect(G, x + 1, baseY - 15, 2, 2, "E");
    gRect(G, x + 2, baseY - 17, 1, 3, "e");
    gRect(G, x + 3, baseY - 14, 2, 1, "f");
  }

  function furniture(zone) {
    const G = grid(36, 24);
    if (zone === "ceo") {
      // 대표실: 책상 + 모니터(하트) + 스탠드 + 화분
      gRect(G, 2, 14, 27, 1, "B");
      gRect(G, 2, 15, 27, 2, "b");
      gRect(G, 2, 17, 27, 1, "r");
      gRect(G, 5, 18, 21, 4, "b");
      gRect(G, 5, 21, 21, 1, "r");
      gRect(G, 19, 18, 6, 4, "B");
      gPx(G, 21, 19, "#"); gPx(G, 21, 20, "y");
      gRect(G, 6, 22, 2, 1, "R"); gRect(G, 23, 22, 2, 1, "R");
      gRect(G, 8, 3, 9, 8, "D");
      gRect(G, 9, 4, 7, 6, "c");
      gRect(G, 9, 4, 7, 1, "C");
      gPx(G, 11, 6, "m"); gPx(G, 13, 6, "m");
      gRect(G, 10, 7, 5, 1, "m"); gRect(G, 11, 8, 3, 1, "m"); gPx(G, 12, 9, "m");
      gRect(G, 11, 11, 3, 2, "G"); gRect(G, 9, 13, 7, 1, "D");
      gRect(G, 3, 15, 5, 1, "W"); gPx(G, 4, 15, "g"); gPx(G, 6, 15, "g");
      gRect(G, 23, 13, 5, 1, "D"); gRect(G, 25, 7, 1, 6, "D");
      gRect(G, 22, 4, 7, 3, "y"); gRect(G, 23, 3, 5, 1, "Y");
      gPlant(G, 30, 22);
    } else if (zone === "content") {
      // 콘텐츠팀: 책상 + 노트북(재생 버튼) + 책 더미 + 머그컵 + 화분
      gRect(G, 2, 15, 26, 1, "B");
      gRect(G, 2, 16, 26, 2, "b");
      gRect(G, 2, 18, 26, 1, "r");
      gRect(G, 5, 19, 20, 3, "b");
      gRect(G, 5, 21, 20, 1, "r");
      gRect(G, 6, 22, 2, 1, "R"); gRect(G, 22, 22, 2, 1, "R");
      gRect(G, 4, 4, 11, 9, "D");
      gRect(G, 5, 5, 9, 7, "c");
      gRect(G, 5, 5, 9, 1, "C");
      gRect(G, 8, 7, 3, 1, "m"); gRect(G, 8, 8, 2, 1, "m"); gRect(G, 8, 9, 1, 1, "m");
      gRect(G, 8, 8, 3, 1, "m");
      gRect(G, 3, 13, 13, 1, "W");
      gPx(G, 6, 13, "g"); gPx(G, 9, 13, "g"); gPx(G, 12, 13, "g");
      // 머그컵
      gRect(G, 15, 11, 3, 3, "w"); gRect(G, 15, 11, 3, 1, "M"); gRect(G, 18, 12, 1, 1, "w");
      // 책 더미 (분홍·보라·노랑)
      gRect(G, 20, 8, 8, 2, "m"); gRect(G, 21, 8, 5, 1, "M");
      gRect(G, 19, 10, 9, 2, "q"); gRect(G, 20, 10, 4, 1, "M");
      gRect(G, 20, 12, 8, 2, "y"); gRect(G, 21, 12, 5, 1, "Y");
      gRect(G, 20, 14, 8, 1, "x");
      gPlant(G, 30, 22);
    } else if (zone === "hanip") {
      // 한입밸런스: 식탁 + 샐러드볼 + 전자저울 + 화분
      gRect(G, 2, 15, 27, 1, "B");
      gRect(G, 2, 16, 27, 2, "b");
      gRect(G, 2, 18, 27, 1, "r");
      gRect(G, 4, 19, 2, 4, "b"); gRect(G, 25, 19, 2, 4, "b");
      // 샐러드볼
      gRect(G, 6, 11, 11, 1, "w");
      gRect(G, 6, 12, 11, 3, "w");
      gRect(G, 7, 14, 9, 1, "x");
      gRect(G, 7, 9, 9, 2, "e");
      gRect(G, 8, 8, 6, 1, "E");
      gPx(G, 8, 10, "p"); gPx(G, 11, 9, "p"); gPx(G, 13, 10, "f"); gPx(G, 14, 8, "E");
      gPx(G, 10, 10, "f"); gPx(G, 12, 10, "p");
      // 전자저울
      gRect(G, 19, 11, 6, 4, "w");
      gRect(G, 19, 11, 6, 1, "W");
      gRect(G, 20, 12, 4, 1, "g");
      gPx(G, 20, 13, "f"); gPx(G, 22, 13, "e"); gPx(G, 24, 13, "y");
      gPlant(G, 30, 22);
    } else {
      // 재무·집매수: 책상 + 모니터(막대 그래프) + 계산기 + 화분
      gRect(G, 2, 14, 27, 1, "B");
      gRect(G, 2, 15, 27, 2, "b");
      gRect(G, 2, 17, 27, 1, "r");
      gRect(G, 5, 18, 21, 4, "b");
      gRect(G, 5, 21, 21, 1, "r");
      gRect(G, 6, 22, 2, 1, "R"); gRect(G, 23, 22, 2, 1, "R");
      gRect(G, 7, 3, 9, 8, "D");
      gRect(G, 8, 4, 7, 6, "c");
      gRect(G, 8, 4, 7, 1, "C");
      gRect(G, 9, 7, 1, 3, "y");
      gRect(G, 11, 6, 1, 4, "m");
      gRect(G, 13, 5, 1, 5, "e");
      gRect(G, 11, 11, 3, 2, "G"); gRect(G, 8, 13, 8, 1, "D");
      // 계산기
      gRect(G, 18, 11, 6, 3, "W");
      gRect(G, 19, 12, 4, 1, "g");
      gPx(G, 19, 13, "D"); gPx(G, 21, 13, "D"); gPx(G, 23, 13, "y");
      gPlant(G, 30, 22);
    }
    gOutline(G);
    return pixelSVG(G.g.map((r) => r.join("")), FURN_PAL, "furn-svg");
  }

  /* ── 공통 조각 ─────────────────────────────────────────── */
  function avatar(id, extra = "") {
    const a = assistantOf(id);
    const st = id === "me" ? "working" : (isWorking(id) ? "working" : "idle");
    return `<span class="avatar ${a.color} ${st} ${extra}" aria-hidden="true">${pixelPerson(id)}<span class="st"></span></span>`;
  }

  const ownerTag = (id) => `<span class="tag owner-${esc(id)}">${esc(assistantOf(id).short)}</span>`;
  const zoneTag = (id) => {
    const z = ZONES[id];
    return z ? `<span class="tag zone-tag zone-${esc(z.id)}">${z.emoji} ${esc(z.name)}${z.sub ? `(${esc(z.sub)})` : ""}</span>` : "";
  };

  /* ── 렌더: TODAY / TOTAL ───────────────────────────────── */
  function counts() {
    const all = [...state.tasks, ...state.memos, ...state.messages];
    const now = new Date();
    const same = (iso) => {
      const d = new Date(iso);
      return !isNaN(d) && d.getFullYear() === now.getFullYear()
        && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    };
    return { today: all.filter((x) => same(x.at)).length, total: all.length };
  }

  function renderCounters() {
    const c = counts();
    const t = $("#cnt-today");
    const a = $("#cnt-total");
    if (t) t.textContent = String(c.today);
    if (a) a.textContent = String(c.total);
  }

  /* ── 렌더: AI 현황 ─────────────────────────────────────── */
  function renderMetrics() {
    const working = AI_IDS.filter(isWorking).length;
    const mine = state.tasks.filter((t) => t.owner === "me" && !t.done).length;
    return `
      <button class="metric" type="button" data-action="open-summary" data-kind="working"
        aria-label="일하는 중 ${working}/${AI_IDS.length} — 눌러서 AI 상태 보기">
        <span class="go" aria-hidden="true">›</span>
        <span class="num">${working}<small>/${AI_IDS.length}</small></span>
        <span class="lbl">일하는 중</span>
      </button>
      <button class="metric" type="button" data-action="open-summary" data-kind="all"
        aria-label="오늘 맡긴 일 ${state.tasks.length}건 — 눌러서 전체 업무 보기">
        <span class="go" aria-hidden="true">›</span>
        <span class="num">${state.tasks.length}</span>
        <span class="lbl">오늘 맡긴 일</span>
      </button>
      <button class="metric" type="button" data-action="open-summary" data-kind="mine"
        aria-label="내 차례 ${mine}건 — 눌러서 내 업무 보기">
        <span class="go" aria-hidden="true">›</span>
        <span class="num">${mine}</span>
        <span class="lbl">내 차례</span>
      </button>
      <button class="metric" type="button" data-action="open-summary" data-kind="memos"
        aria-label="협업 메모 ${state.memos.length}건 — 눌러서 전체 메모 보기">
        <span class="go" aria-hidden="true">›</span>
        <span class="num">${state.memos.length}</span>
        <span class="lbl">협업 메모</span>
      </button>`;
  }

  function renderPills() {
    return AI_IDS.map((id) => {
      const a = ASSISTANTS[id];
      const on = isWorking(id);
      return `<button class="pill ${on ? "is-working" : "is-idle"}" type="button"
                data-action="toggle-status" data-id="${id}"
                title="${on ? "눌러서 대기 중으로" : "눌러서 일하는 중으로"}">
        <span class="sdot"></span>
        <span class="who">${esc(a.name)} (${esc(a.alias)})</span>
        <span class="sep">·</span>
        <span class="state">${on ? "일하는 중" : "대기 중"}</span>
      </button>`;
    }).join("");
  }

  function renderTabs() {
    return TABS.map((t) => `
      <button class="tab" role="tab" type="button" data-action="go" data-tab="${t.id}"
        aria-selected="${t.id === activeTab}" aria-label="${esc(t.label + (t.sub ? " · " + t.sub : ""))}">
        <span class="tab-ico" aria-hidden="true">${t.ico}</span>
        <span class="tab-txt">${esc(t.label)}</span>
        ${t.sub ? `<span class="tab-sub">(${esc(t.sub)})</span>` : ""}
      </button>`).join("");
  }

  /* ── 뷰: 미니룸 (전체 평면도) ──────────────────────────── */
  function standHTML(id, opt = {}) {
    const a = ASSISTANTS[id];
    const me = id === "me";
    const st = stateTextOf(id);
    const task = taskOf(id) || (me ? "" : "지시 대기 중");
    if (opt.empty) {
      return `<div class="stand empty">
        <span class="chair" aria-hidden="true">
          <svg viewBox="0 0 12 14" shape-rendering="crispEdges"><rect x="3" y="2" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1"/><rect x="3" y="9" width="6" height="1" fill="currentColor"/><rect x="3" y="10" width="1" height="3" fill="currentColor"/><rect x="8" y="10" width="1" height="3" fill="currentColor"/></svg>
        </span>
        <button class="desk empty" type="button" data-action="open-desk" data-id="__invite">
          <span class="desk-name"><span class="plus">+</span> 빈 자리 · 새 AI 들이기</span>
          <span class="desk-task">새 AI가 오면 여기 앉아요</span>
        </button>
      </div>`;
    }
    return `<div class="stand">
      <button class="mini" type="button" data-action="open-desk" data-id="${id}"
        aria-label="${esc(a.name)} 자리 열기">${pixelPerson(id)}<span class="mini-plate">${esc(a.initial)}</span></button>
      <button class="desk" type="button" data-action="open-desk" data-id="${id}">
        <span class="desk-name">${esc(a.name)} <span class="role"><span class="role-dot">· </span>${esc(st)}</span></span>
        <span class="desk-task">${esc(task)}</span>
      </button>
      <button class="speech px-bubble ${isWorking(id) ? "is-working" : "is-idle"}" type="button" data-action="open-desk" data-id="${id}"
        aria-label="${esc(a.name + " 말풍선 — " + st + " · " + speechOf(id))}"><span class="px-bubble-tx">${esc(speechOf(id))}</span></button>
    </div>`;
  }

  function viewPlan() {
    const zones = Object.keys(ZONES).map((z) => {
      const desks = ZONE_DESKS[z] || [];
      const stands = desks.map((id) => standHTML(id)).join("");
      const zs = ZONES[z];
      return `<section class="zone${desks.length > 1 ? " is-multi" : ""}" data-zone="${z}" aria-label="${esc(zs.name + (zs.sub ? " " + zs.sub : ""))}">
        <button class="zone-head" type="button" data-action="go" data-tab="${z}">
          <span class="z-emoji" aria-hidden="true">${zs.emoji}</span>
          <span class="z-name">${esc(zs.name)}${zs.sub ? ` <span class="z-sub">${esc(zs.sub)}</span>` : ""}</span>
          <span class="z-go">열어보기 →</span>
        </button>
        <div class="room">
          <span class="wall" aria-hidden="true"></span>
          <span class="floor" aria-hidden="true"></span>
          <span class="window" aria-hidden="true"></span>
          <span class="wall-art" aria-hidden="true"></span>
          <span class="furn" aria-hidden="true">${furniture(z)}</span>
          ${stands}
        </div>
      </section>`;
    }).join("");

    return `
      <section class="card minihome">
        <div class="card-head">
          <div class="card-title">
            <div>
              <h3>🏠 미니룸 <span class="h3-sub">전체 평면도</span></h3>
              <p>미니미·말풍선을 누르면 자리 상세 · 방 이름을 누르면 그 부서로 이동</p>
            </div>
          </div>
          <div class="panel-actions">
            <button class="btn btn-blue" type="button" data-action="go" data-tab="chat">채팅방 열기</button>
          </div>
        </div>
        <div class="plan">${zones}
          <div class="lounge">
            <span class="l-ico" aria-hidden="true">☕</span>
            <span class="l-txt">오늘의 협업 — <b>수-비스</b>가 만든 식단 리포트 초안을 <b>뮤즈</b>가 카드뉴스로 옮기는 중</span>
            <span class="l-tag">라운지 · ${dateFmt()}</span>
          </div>
        </div>
      </section>`;
  }

  /* ── 뷰: 사내 채팅방 (방명록 · 일촌평) ────────────────── */
  function viewChat() {
    const msgs = state.messages.map((m) => {
      const a = assistantOf(m.sender);
      const me = m.sender === "me";
      return `<article class="msg ${me ? "is-me" : ""}" data-id="${esc(m.id)}">
        ${avatar(m.sender)}
        <div class="bubble-wrap">
          <div class="who">${esc(a.name)}${me ? "" : `<span class="badge">${esc(a.role.split(" · ")[1] || "AI")}</span>`}</div>
          <div class="bubble">${esc(m.text)}</div>
          <div class="time">${stampFmt(m.at)}</div>
        </div>
      </article>`;
    }).join("");

    const senders = ["me", "pickle", "muse", "claude", "dot"].map((id) => `
      <button class="sender" type="button" data-action="sender" data-id="${id}"
        aria-pressed="${id === sender}">${esc(ASSISTANTS[id].short)}</button>`).join("");

    const chips = CHIPS.map((c) => `
      <button class="chip" type="button" data-action="chip" data-text="${esc(c)}">${esc(c)}</button>`).join("");

    return `
      <section class="card guestbook">
        <div class="card-head">
          <div class="card-title">
            <div class="gb-stamp" aria-hidden="true">💬</div>
            <div>
              <h3>사내 채팅방 <span class="h3-sub">일촌평 · 방명록</span></h3>
              <div class="chat-meta">
                <span>오피스 멤버 5명</span><span class="m-dot">·</span>
                <span>대표 수현 · 비서 4명</span><span class="m-dot">·</span>
                <span>${esc(backend.label)}</span>
              </div>
            </div>
          </div>
          <span class="chat-live"><span class="live-dot"></span>실시간</span>
        </div>

        <div class="divider">오늘 · ${dateFmt()} · ${state.messages.length}개</div>

        <div class="msg-list" id="msg-list">${msgs || '<p class="empty-note">아직 대화가 없어요. 첫 메모를 남겨보세요.</p>'}</div>

        <div class="composer">
          <p class="composer-t">✎ 일촌평 남기기</p>
          <div class="senders" role="group" aria-label="보내는 사람">${senders}</div>
          <div class="chips">${chips}</div>
          <div class="input-row">
            <textarea id="msg-input" rows="1" placeholder="협업 메모를 남겨보세요"
              aria-label="메시지">${esc(draft)}</textarea>
            <button class="send" type="button" data-action="send">올리기</button>
          </div>
        </div>
      </section>`;
  }

  /* ── 뷰: 부서 ──────────────────────────────────────────── */

  /* 마감일(due) 배지 — 오늘 마감 / 마감 지남 / D-n / 날짜 */
  const isOverdue = (t) => !t.done && !!t.due && diffDaysISO(t.due, todayISO()) < 0;
  const isDueToday = (t) => !!t.due && t.due === todayISO();

  function dueTagHTML(t) {
    if (!t.due) return "";
    const d = parseISO(t.due);
    if (!d) return "";
    const n = diffDaysISO(t.due, todayISO());
    const md = `${d.getMonth() + 1}/${d.getDate()}(${WD_KO[d.getDay()]})`;
    let label, cls;
    if (t.done) { label = md; cls = "is-done"; }
    else if (n === 0) { label = "오늘 마감"; cls = "is-today"; }
    else if (n < 0) { label = `마감 지남 · ${md}`; cls = "is-over"; }
    else if (n <= 7) { label = `${md} · D-${n}`; cls = "is-soon"; }
    else { label = md; cls = "is-later"; }
    return `<button class="tag due-tag ${cls}" type="button" data-action="edit-due" data-id="${esc(t.id)}" title="마감일 바꾸기 (${esc(t.due)})">📅 ${esc(label)}</button>`;
  }

  function taskHTML(t, opt = {}) {
    const zone = opt.showZone ? zoneTag(t.zone) : "";
    const due = (!opt.hideDue && t.due) ? dueTagHTML(t) : "";
    const undated = (opt.editDue && !t.due)
      ? `<button class="tag due-tag is-unset" type="button" data-action="edit-due" data-id="${esc(t.id)}" title="마감일 지정">📅 마감일 지정</button>`
      : "";
    const cls = ["task", t.done ? "done" : "", isOverdue(t) ? "is-over" : "", (!t.done && isDueToday(t)) ? "is-today" : "", opt.drag ? "is-draggable" : ""]
      .filter(Boolean).join(" ");
    const dragAttr = opt.drag ? ` draggable="true"` : "";
    return `<div class="${cls}" data-task="${esc(t.id)}"${dragAttr}>
      <button class="check" type="button" data-action="toggle-task" data-id="${esc(t.id)}"
        aria-label="${t.done ? "완료 취소" : "완료 처리"}" aria-pressed="${t.done}">${t.done ? "✓" : ""}</button>
      <div class="task-body">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-foot">${due}${undated}${zone}${ownerTag(t.owner)}${opt.compact ? "" : `<span class="tag">${timeFmt(t.at)}</span>`}</div>
      </div>
      <div class="task-acts">
        ${opt.drag ? '<span class="drag-grip" aria-hidden="true" title="끌어서 날짜 옮기기">⠿</span>' : ""}
        <button class="edit" type="button" data-action="edit-task" data-id="${esc(t.id)}" aria-label="업무 수정" title="업무 문구 수정">✏️</button>
        <button class="del" type="button" data-action="del-task" data-id="${esc(t.id)}" aria-label="삭제">✕</button>
      </div>
    </div>`;
  }

  /* 긴 메모는 첫 3줄만 보이고 '펼치기'로 전체를 볼 수 있어요 */
  const MEMO_PREVIEW_LINES = 3;
  function isLongMemo(text) {
    const t = String(text || "").replace(/\s+$/, "");
    return t.length > 90 || t.split(/\r?\n/).length > MEMO_PREVIEW_LINES;
  }

  function memoHTML(m, opt = {}) {
    const zone = opt.showZone ? zoneTag(m.zone) : "";
    const long = isLongMemo(m.text);
    const open = long && expandedMemos.has(m.id);
    const toggleCls = (extra) => `memo-toggle${extra ? " " + extra : ""}`;
    const toggleInner = `<span class="mt-label">${open ? "접기" : "펼치기"}</span><span class="mt-arrow" aria-hidden="true">${open ? "▴" : "▾"}</span>`;
    const toggleAttrs = `type="button" data-action="toggle-memo" data-id="${esc(m.id)}" aria-expanded="${open}" aria-label="${open ? "메모 접기" : "메모 펼치기"}"`;
    /* 접힘: 본문 아래 '펼치기 ▾' / 펼침: 맨 위에도 '접기 ▴'가 나타나 긴 메모도 바로 접을 수 있어요 (위 버튼 표시는 CSS가 is-open으로 제어) */
    const toggleTop = long ? `<button class="${toggleCls("is-top")}" ${toggleAttrs}>${toggleInner}</button>` : "";
    const toggleBottom = long ? `<button class="${toggleCls("")}" ${toggleAttrs}>${toggleInner}</button>` : "";
    return `<div class="memo${long ? " is-long" : ""}${open ? " is-open" : ""}" data-memo="${esc(m.id)}"><div class="m-top">${zone}${ownerTag(m.by)}<span>${stampFmt(m.at)}</span></div>${toggleTop}<div class="memo-text">${esc(m.text)}</div>${toggleBottom}<button class="del" type="button" data-action="del-memo" data-id="${esc(m.id)}" aria-label="메모 삭제">✕</button></div>`;
  }

  /* 펼침/접힘을 화면의 모든 같은 메모(본문 카드·모달)에 바로 반영 */
  function applyMemoExpanded(id, open) {
    $$(".memo").forEach((box) => {
      if (box.dataset.memo !== id) return;
      box.classList.toggle("is-open", open);
      box.querySelectorAll(".memo-toggle").forEach((btn) => {
        btn.setAttribute("aria-expanded", String(open));
        btn.setAttribute("aria-label", open ? "메모 접기" : "메모 펼치기");
        const lbl = btn.querySelector(".mt-label");
        if (lbl) lbl.textContent = open ? "접기" : "펼치기";
        const arr = btn.querySelector(".mt-arrow");
        if (arr) arr.textContent = open ? "▴" : "▾";
      });
    });
  }

  /* AI 비서가 올린 메모(확인 요청) */
  const aiMemos = () => state.memos.filter((m) => m.by !== "me");
  const timeMs = (x) => { const t = new Date(x.at).getTime(); return isNaN(t) ? 0 : t; };
  const byNewest = (a, b) => timeMs(b) - timeMs(a);

  /* 오늘(YYYY-MM-DD) 마감인 미완료 업무 */
  function todayDueTasks() {
    const today = todayISO();
    return state.tasks.filter((t) => !t.done && t.due === today);
  }

  function zoneSummaryHTML(zoneId) {
    if (zoneId !== "ceo") return "";
    const decide = state.tasks.filter((t) => t.zone === "ceo" && t.owner === "me" && !t.done);
    const requests = aiMemos();
    const due = todayDueTasks();
    const lead = due.slice(0, 2).map((t) => t.title).join(" · ");
    const more = due.length > 2 ? ` 외 ${due.length - 2}건` : "";
    const dueTitles = due.length ? esc(lead + more) : "오늘 마감 없음";
    return `
      <div class="summary-grid">
        <button class="sum-item" type="button" data-action="open-summary" data-kind="decide"
          aria-label="오늘 결정할 것 ${decide.length}건 — 눌러서 보기">
          <span class="go" aria-hidden="true">›</span>
          <span class="k">오늘 결정할 것</span>
          <span class="v">${decide.length}건</span>
        </button>
        <button class="sum-item" type="button" data-action="open-summary" data-kind="requests"
          aria-label="AI가 올린 확인 요청 ${requests.length}건 — 눌러서 보기">
          <span class="go" aria-hidden="true">›</span>
          <span class="k">AI가 올린 확인 요청</span>
          <span class="v">${requests.length}건</span>
        </button>
        <button class="sum-item sum-wide ${due.length ? "has-due" : ""}" type="button" data-action="open-summary" data-kind="due"
          aria-label="오늘 마감 ${due.length}건 — 눌러서 보기">
          <span class="go" aria-hidden="true">›</span>
          <span class="k">오늘 마감</span>
          <span class="v">${due.length}건</span>
          <span class="v-titles">${dueTitles}</span>
        </button>
      </div>`;
  }

  /* ── 대표실 위클리 플래너 (월~일 7일 · 마감일 due 기준) ── */
  let plannerOffset = 0; /* 0 = 이번 주, -1 = 지난 주, +1 = 다음 주 */

  function showWeekOf(dueISO) {
    const dueMon = mondayOf(dueISO);
    if (!parseISO(dueMon)) return;
    plannerOffset = Math.round(diffDaysISO(dueMon, mondayOf(todayISO())) / 7);
  }

  function wpTaskHTML(t) {
    const cls = ["task", "wp-task", "is-draggable", t.done ? "done" : "", isOverdue(t) ? "is-over" : ""]
      .filter(Boolean).join(" ");
    return `<div class="${cls}" data-task="${esc(t.id)}" draggable="true">
      <button class="check" type="button" data-action="toggle-task" data-id="${esc(t.id)}"
        aria-label="${t.done ? "완료 취소" : "완료 처리"}" aria-pressed="${t.done}">${t.done ? "✓" : ""}</button>
      <div class="task-body">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-foot">${zoneTag(t.zone)}${ownerTag(t.owner)}</div>
      </div>
      <div class="task-acts">
        <span class="drag-grip" aria-hidden="true" title="끌어서 날짜 옮기기">⠿</span>
        <button class="edit" type="button" data-action="edit-task" data-id="${esc(t.id)}" aria-label="업무 수정" title="업무 문구 수정">✏️</button>
        <button class="del" type="button" data-action="del-task" data-id="${esc(t.id)}" aria-label="삭제">✕</button>
      </div>
    </div>`;
  }

  function weeklyPlannerHTML() {
    const today = todayISO();
    const baseMon = mondayOf(today);
    const weekMon = addDaysISO(baseMon, plannerOffset * 7);
    const weekSun = addDaysISO(weekMon, 6);
    const m1 = parseISO(weekMon), m2 = parseISO(weekSun);
    const rel = plannerOffset === 0 ? "이번 주"
      : (plannerOffset === -1 ? "지난 주"
        : (plannerOffset === 1 ? "다음 주"
          : (plannerOffset < 0 ? `${-plannerOffset}주 전` : `${plannerOffset}주 후`)));

    const days = Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(weekMon, i);
      const d = parseISO(iso);
      const wd = d.getDay();
      const isToday = iso === today;
      const isPast = iso < today;
      const list = state.tasks
        .filter((t) => t.due === iso)
        .slice()
        .sort((a, b) => Number(a.done) - Number(b.done));
      const items = list.map(wpTaskHTML).join("");
      const dayLbl = `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD_KO[wd]})`;
      return `<div class="wp-day ${isToday ? "is-today" : ""} ${isPast ? "is-past" : ""} ${wd === 0 ? "is-sun" : (wd === 6 ? "is-sat" : "")}" data-date="${iso}">
        <button class="wp-day-head" type="button" data-action="add-task-due" data-zone="ceo" data-due="${iso}"
          aria-label="${dayLbl}에 업무 추가 — ${list.length}건">
          <span class="wp-dow">${WD_KO[wd]}</span>
          <span class="wp-date">${d.getMonth() + 1}/${d.getDate()}</span>
          ${isToday ? '<span class="wp-today-chip">오늘</span>' : ""}
          <span class="wp-add" aria-hidden="true">+ 추가</span>
        </button>
        <div class="wp-day-body">
          ${items || `<button class="wp-empty" type="button" data-action="add-task-due" data-zone="ceo" data-due="${iso}">+ 업무 추가</button>`}
          ${items ? `<button class="wp-more" type="button" data-action="add-task-due" data-zone="ceo" data-due="${iso}" aria-label="${dayLbl}에 업무 추가">+ 추가</button>` : ""}
        </div>
      </div>`;
    }).join("");

    const undated = state.tasks.filter((t) => !t.done && !t.due);
    const weekCount = state.tasks.filter((t) => !t.done && t.due >= weekMon && t.due <= weekSun).length;

    return `
      <section class="card weekly-planner" aria-label="위클리 플래너">
        <div class="wp-head">
          <div class="wp-title">
            <h3>📅 위클리 플래너 <span class="h3-sub">월~일 · 마감일 기준</span></h3>
            <p class="wp-range">${m1.getMonth() + 1}월 ${m1.getDate()}일(월) ~ ${m2.getMonth() + 1}월 ${m2.getDate()}일(일) · <b>${rel}</b> · 이 주 마감 ${weekCount}건</p>
          </div>
          <div class="wp-nav" role="group" aria-label="주간 이동">
            <button class="wp-nav-btn" type="button" data-action="week-nav" data-delta="-1" aria-label="이전 주">‹ 이전 주</button>
            <button class="wp-nav-btn wp-this" type="button" data-action="week-nav" data-delta="0" aria-pressed="${plannerOffset === 0}">이번 주</button>
            <button class="wp-nav-btn" type="button" data-action="week-nav" data-delta="1" aria-label="다음 주">다음 주 ›</button>
          </div>
        </div>
        <div class="wp-grid">${days}</div>
        <div class="wp-undated" data-drop="undated">
          <div class="wp-undated-head">
            <h5>📌 마감일 미정 · ${undated.length}</h5>
            <span>카드를 위 날짜 칸으로 끌어다 놓으면 마감일이 정해져요 · 터치: 길게 눌러 끌기 · ✏️ 문구 수정</span>
          </div>
          <div class="task-group">
            ${undated.length
              ? undated.map((t) => taskHTML(t, { showZone: true, editDue: true, drag: true })).join("")
              : '<p class="empty-note">마감일이 정해지지 않은 업무가 없어요 🌸</p>'}
          </div>
        </div>
      </section>`;
  }

  /* ── 업무 카드 드래그앤드롭 (마감일 미정 ↔ 위클리 플래너 날짜 칸) ──
     · 데스크톱: HTML5 drag & drop (dragstart / dragover / drop)
     · 터치: 카드를 420ms 길게 누르면 고스트 카드가 따라오는 터치 드래그
     · 버튼(체크·수정·삭제)에서 시작한 드래그는 무시해서 탭/클릭과 충돌하지 않음 */
  let dragTaskId = null;
  let dropTargetEl = null;
  let suppressClickUntil = 0;

  function dropZoneFromEl(el) {
    if (!el || !el.closest) return null;
    const day = el.closest(".wp-day[data-date]");
    if (day) return { el: day, due: day.dataset.date };
    const undated = el.closest(".wp-undated");
    if (undated) return { el: undated, due: "" };
    return null;
  }

  function setDropTarget(z) {
    const el = z ? z.el : null;
    if (dropTargetEl === el) return;
    if (dropTargetEl) dropTargetEl.classList.remove("is-drop-target");
    dropTargetEl = el;
    if (dropTargetEl) dropTargetEl.classList.add("is-drop-target");
  }

  function clearDropTargets() {
    $$(".is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
    dropTargetEl = null;
  }

  function endDragVisuals() {
    $$(".is-dragging").forEach((el) => el.classList.remove("is-dragging"));
    document.body.classList.remove("is-task-dragging");
    clearDropTargets();
  }

  /* 업무 하나의 마감일만 바꾸고 저장·재렌더 */
  function moveTaskDue(taskId, due) {
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) return false;
    const next = due === "" ? "" : normalizeDue(due);
    if (due !== "" && !next) return false;
    const prev = normalizeDue(t.due);
    if (prev === next) return false;
    t.due = next;
    persist();
    render();
    toast(next
      ? `마감일을 ${dateShort(next)}(${dowOf(next)})로 옮겼어요`
      : "마감일을 미정으로 내렸어요");
    return true;
  }

  document.addEventListener("dragstart", (e) => {
    const card = e.target && e.target.closest ? e.target.closest(".task.is-draggable[data-task]") : null;
    if (!card) return;
    if (e.target.closest("button, input, textarea, select, a, label")) { e.preventDefault(); return; }
    dragTaskId = card.dataset.task;
    try {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", dragTaskId);
    } catch (err) { /* ignore */ }
    card.classList.add("is-dragging");
    document.body.classList.add("is-task-dragging");
  });

  document.addEventListener("dragover", (e) => {
    if (!dragTaskId) return;
    const z = dropZoneFromEl(e.target);
    if (!z) { setDropTarget(null); return; }
    e.preventDefault();
    try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
    setDropTarget(z);
  });

  document.addEventListener("dragleave", (e) => {
    if (!dragTaskId || !dropTargetEl) return;
    if (e.target && dropTargetEl.contains(e.target)
      && e.relatedTarget && dropTargetEl.contains(e.relatedTarget)) return;
    const z = dropZoneFromEl(e.target);
    if (!z || z.el === dropTargetEl) setDropTarget(null);
  });

  document.addEventListener("drop", (e) => {
    if (!dragTaskId) return;
    const z = dropZoneFromEl(e.target);
    if (!z) { setDropTarget(null); return; }
    e.preventDefault();
    const id = dragTaskId;
    dragTaskId = null;
    endDragVisuals();
    moveTaskDue(id, z.due);
  });

  document.addEventListener("dragend", () => {
    dragTaskId = null;
    endDragVisuals();
  });

  /* ── 터치 드래그 (길게 눌러 끌기) ── */
  let touchDrag = null;

  function moveTouchGhost(rec) {
    if (rec.ghost) {
      rec.ghost.style.transform = `translate(${rec.x - rec.ox}px, ${rec.y - rec.oy}px)`;
    }
    setDropTarget(dropZoneFromEl(document.elementFromPoint(rec.x, rec.y)));
  }

  function startTouchDrag(rec) {
    if (!touchDrag || touchDrag !== rec || rec.active) return;
    rec.active = true;
    const rect = rec.card.getBoundingClientRect();
    rec.ox = rec.startX - rect.left;
    rec.oy = rec.startY - rect.top;
    const ghost = rec.card.cloneNode(true);
    ghost.classList.remove("is-dragging");
    ghost.classList.add("drag-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.width = rect.width + "px";
    document.body.appendChild(ghost);
    rec.ghost = ghost;
    rec.card.classList.add("is-dragging");
    document.body.classList.add("is-task-dragging");
    if (navigator.vibrate) { try { navigator.vibrate(10); } catch (err) { /* ignore */ } }
    moveTouchGhost(rec);
  }

  function cleanupTouchDrag() {
    const rec = touchDrag;
    if (!rec) return;
    clearTimeout(rec.timer);
    if (rec.ghost && rec.ghost.parentNode) rec.ghost.parentNode.removeChild(rec.ghost);
    if (rec.card) rec.card.classList.remove("is-dragging");
    document.body.classList.remove("is-task-dragging");
    clearDropTargets();
    touchDrag = null;
  }

  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const t = e.target && e.target.closest ? e.target : null;
    const card = t ? t.closest(".task.is-draggable[data-task]") : null;
    if (!card) return;
    if (t.closest("button, input, textarea, select, a, label")) return;
    const p = e.touches[0];
    const rec = { id: card.dataset.task, card, startX: p.clientX, startY: p.clientY, x: p.clientX, y: p.clientY, ox: 0, oy: 0, timer: null, active: false, ghost: null };
    rec.timer = setTimeout(() => startTouchDrag(rec), 420);
    touchDrag = rec;
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    const rec = touchDrag;
    if (!rec) return;
    const p = e.touches[0];
    if (!p) return;
    rec.x = p.clientX;
    rec.y = p.clientY;
    if (!rec.active) {
      if (Math.hypot(p.clientX - rec.startX, p.clientY - rec.startY) > 10) cleanupTouchDrag();
      return;
    }
    if (e.cancelable) e.preventDefault();
    moveTouchGhost(rec);
  }, { passive: false });

  document.addEventListener("touchend", (e) => {
    const rec = touchDrag;
    if (!rec) return;
    if (!rec.active) { cleanupTouchDrag(); return; }
    const p = e.changedTouches && e.changedTouches[0];
    const due = p ? (dropZoneFromEl(document.elementFromPoint(p.clientX, p.clientY)) || {}).due : null;
    const id = rec.id;
    cleanupTouchDrag();
    suppressClickUntil = Date.now() + 450;
    if (due !== undefined && due !== null) moveTaskDue(id, due);
  }, { passive: true });

  document.addEventListener("touchcancel", () => { if (touchDrag) cleanupTouchDrag(); }, { passive: true });

  function viewZone(zoneId) {
    const z = ZONES[zoneId];
    const list = state.tasks.filter((t) => t.zone === zoneId);
    const todo = list.filter((t) => !t.done);
    const done = list.filter((t) => t.done);
    const memos = state.memos.filter((m) => m.zone === zoneId);

    const members = ZONE_MEMBERS[zoneId] || [];

    const ownerRow = members.map((id) => `
      <span class="owner">${avatar(id)}${esc(ASSISTANTS[id].name)}
        <span class="owner-sep">·</span>
        <span class="owner-st ${isWorking(id) || id === "me" ? "on" : "off"}">${id === "me" ? "근무 중" : (isWorking(id) ? "일하는 중" : "대기 중")}</span>
      </span>`).join("");

    const summary = zoneSummaryHTML(zoneId);
    const planner = zoneId === "ceo" ? weeklyPlannerHTML() : "";

    return `
      ${planner}
      <section class="board-grid">
        <div class="board">
          <div class="board-head">
            <span class="z-emoji" aria-hidden="true">${z.emoji}</span>
            <h3>${esc(z.name)}${z.sub ? ` <span class="h3-sub">${esc(z.sub)}</span>` : ""}</h3>
            <span class="zone-desc">${esc(z.desc)}</span>
          </div>
          <div class="owner-row">${ownerRow}</div>
          ${summary}
          <div class="task-group">
            <h5>진행 중 · ${todo.length}</h5>
            ${todo.length ? todo.map(taskHTML).join("") : '<p class="empty-note">진행 중인 업무가 없어요.</p>'}
          </div>
          <div class="task-group">
            <h5>완료 · ${done.length}</h5>
            ${done.length ? done.map(taskHTML).join("") : '<p class="empty-note">아직 완료된 업무가 없어요.</p>'}
          </div>
          <div class="panel-actions">
            <button class="btn btn-pink" type="button" data-action="add-task" data-zone="${zoneId}">+ 업무 추가</button>
          </div>
        </div>

        <aside class="card memo-card">
          <div class="card-title-row">
            <h4>협업 메모</h4>
            <button class="mini-link" type="button" data-action="add-memo" data-zone="${zoneId}">+ 새 메모</button>
          </div>
          <div class="memo-list">
            ${memos.length ? memos.map(memoHTML).join("") : '<p class="empty-note">이 부서에 남겨진 메모가 없어요.</p>'}
          </div>
        </aside>
      </section>`;
  }

  /* ── 프로필 미니룸 스테이지: 수현 + AI 전원 + 말풍선 ──── */
  const STAGE_IDS = ["me"].concat(AI_IDS);

  function stageCastItem(id) {
    const a = assistantOf(id);
    const me = id === "me";
    const working = isWorking(id);
    const name = me ? "수현" : a.name;
    const st = stateTextOf(id);
    const speech = speechOf(id);
    const aria = `${name} · ${st} · ${speech} — 눌러서 자리 열기`;
    return `<button class="cast-item cast-${id} ${working ? "is-working" : "is-idle"}" type="button"
        data-action="open-desk" data-id="${id}" aria-label="${esc(aria)}" title="${esc(aria)}">
      <span class="cast-bubble px-bubble"><span class="px-bubble-tx">${esc(speech)}</span></span>
      <span class="cast-char">${pixelPerson(id)}</span>
      <span class="cast-tag">${esc(name)}</span>
      <span class="cast-st"><i aria-hidden="true"></i>${esc(st)}</span>
    </button>`;
  }

  function renderStageCast() {
    const wrap = $("#stage-cast");
    if (!wrap) return;
    wrap.innerHTML = STAGE_IDS.map(stageCastItem).join("");
  }

  /* ── 렌더: 왼쪽 하단 — 수-비스 정기 감시 카드 ──────────── */
  function watchSchedHTML(schedule) {
    return schedule ? `<span class="watch-sched">${esc(schedule)}</span>` : "";
  }

  function renderWatches() {
    const wrap = $("#watch-card");
    if (!wrap) return;
    const list = state.watches || [];
    const items = list.map((w) => `
      <li class="watch-li">
        <button class="watch-item" type="button" data-action="open-watch" data-id="${esc(w.id)}"
          title="${esc(w.title + (w.note ? " — " + w.note : ""))}">
          <span class="watch-name">${esc(w.title)}</span>
          ${watchSchedHTML(w.schedule)}
        </button>
      </li>`).join("");
    wrap.innerHTML = `
      <div class="watch-head">
        <h3 class="watch-t">⏰ 수-비스 정기 감시</h3>
        <span class="watch-count" aria-label="정기 감시 ${list.length}건">${list.length}건</span>
      </div>
      <p class="watch-sub">정해진 주기마다 수-비스가 챙겨보는 것들이에요</p>
      <ul class="watch-list">${items || '<li class="watch-empty">등록된 정기 감시가 없어요.</li>'}</ul>
      <button class="watch-more" type="button" data-action="open-watch" aria-label="정기 감시 전체 자세히 보기">전체 자세히 보기 <span aria-hidden="true">›</span></button>`;
  }

  /* ── 렌더 전체 ─────────────────────────────────────────── */
  function render() {
    renderStageCast();
    renderWatches();

    $("#metrics").innerHTML = renderMetrics();
    $("#pills").innerHTML = renderPills();
    $("#tabs").innerHTML = renderTabs();

    const v = $("#view");
    /* 채팅방을 다시 그리기 전에 스크롤 위치를 기억해 둬요 (위로 올려 읽는 중이면 그 자리 유지) */
    const prevChat = (() => {
      if (activeTab !== "chat") return null;
      const old = $("#msg-list");
      if (!old) return null;
      return { top: old.scrollTop, fromBottom: old.scrollHeight - old.scrollTop - old.clientHeight };
    })();
    if (activeTab === "plan") v.innerHTML = viewPlan();
    else if (activeTab === "chat") v.innerHTML = viewChat();
    else v.innerHTML = viewZone(activeTab);

    const dueToday = todayDueTasks();
    $("#panel-note").textContent = `${dueToday.length ? "오늘 마감 " + dueToday.length + "건" : "오늘 마감 없음"} · ${backend.label}`;
    $("#foot-mode").textContent = backend.label;
    renderCounters();

    if (activeTab === "chat") {
      const list = $("#msg-list");
      if (list) {
        const msgs = state.messages;
        const lastId = msgs.length ? msgs[msgs.length - 1].id : null;
        const justOpened = !prevChat;               /* 탭 전환·첫 진입 */
        const hasNew = lastId !== null && lastId !== chatLastId; /* 새 메시지 도착 */
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const jumpToBottom = () => { list.scrollTop = list.scrollHeight; };
        if (justOpened || hasNew) {
          if (justOpened || reduce) {
            jumpToBottom();
            requestAnimationFrame(jumpToBottom);
            setTimeout(jumpToBottom, 80);
          } else {
            /* 새 메시지는 부드럽게 최신으로 스크롤 (이어진 재렌더에서도 맨 아래 유지) */
            list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
            chatSmoothUntil = Date.now() + 600;
          }
        } else if (prevChat) {
          if (prevChat.fromBottom <= 48 || Date.now() < chatSmoothUntil) jumpToBottom();
          else list.scrollTop = prevChat.top;
        }
        chatLastId = lastId;
      }
      const ta = $("#msg-input");
      if (ta) ta.addEventListener("input", onDraft);
    }
  }

  const finePointer = () => window.matchMedia("(pointer: fine)").matches;
  function focusInput() {
    const ta = $("#msg-input");
    if (ta && finePointer()) ta.focus({ preventScroll: true });
  }

  function onDraft(e) {
    draft = e.target.value;
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 132) + "px";
  }

  function go(tab) {
    if (!TABS.some((t) => t.id === tab)) return;
    activeTab = tab;
    draft = "";
    render();
    const v = $("#view");
    if (v && !finePointer()) v.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  /* ── 토스트 ───────────────────────────────────────────── */
  let toastT;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.hidden = true; }, 2200);
  }

  /* ── BGM 미니 플레이어 (장식 · 부드러운 알림음) ─────────── */
  let audioCtx = null;
  function chimeBgm() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return; /* AudioContext 미지원 브라우저면 조용히 넘어가요 */
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = "sine";
        o.frequency.value = f;
        const t0 = now + i * 0.17;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.05, t0 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
        o.connect(g).connect(audioCtx.destination);
        o.start(t0);
        o.stop(t0 + 1);
      });
    } catch (e) { /* 조용히 무시 */ }
  }

  function toggleBgm() {
    bgmOn = !bgmOn;
    const btn = $("#btn-bgm");
    if (btn) {
      btn.setAttribute("aria-pressed", String(bgmOn));
      const icon = btn.querySelector(".bgm-icon");
      if (icon) icon.textContent = bgmOn ? "❚❚" : "▶";
    }
    if (bgmOn) { chimeBgm(); toast("🎵 수현의 출근길.mp3"); }
    else toast("BGM 일시정지");
  }

  /* ── 모달 ─────────────────────────────────────────────── */
  let activeModal = null; /* 모달 안에서 완료/삭제·상태 변경 시 같은 모달을 다시 그리기 위한 기억 */

  function openModal(html, opts = {}) {
    $("#modal-body").innerHTML = html;
    $("#modal-wrap").hidden = false;
    document.body.style.overflow = "hidden";
    if (opts.noFocus) return;
    const first = $("#modal-body input, #modal-body textarea, #modal-body select");
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
  }
  function closeModal() {
    $("#modal-wrap").hidden = true;
    $("#modal-body").innerHTML = "";
    document.body.style.overflow = "";
    activeModal = null;
  }
  function refreshModal() {
    if (!activeModal || $("#modal-wrap").hidden !== false) return;
    const prev = $("#f-tasknow");
    const keepVal = prev ? prev.value : null;
    activeModal.fn();
    if (keepVal !== null) {
      const el = $("#f-tasknow");
      if (el) el.value = keepVal;
    }
  }

  /* ── 요약 칸 상세 모달 (일하는 중 · 오늘 맡긴 일 · 내 차례 · 협업 메모 · 대표실 요약) ── */
  function modalSummary(kind) {
    if (kind === "working") {
      activeModal = { fn: () => modalSummary("working") };
      const working = AI_IDS.filter(isWorking).length;
      const order = AI_IDS.slice().sort((a, b) => Number(isWorking(b)) - Number(isWorking(a)));
      const rows = order.map((id) => {
        const a = ASSISTANTS[id];
        const on = isWorking(id);
        return `<div class="sum-row ${on ? "is-working" : "is-idle"}">
          ${avatar(id)}
          <div class="sum-row-body">
            <div class="sum-row-top">
              <span class="a-name">${esc(a.name)}</span>
              <span class="a-role">${esc(a.role)}</span>
              <span class="st-pill ${on ? "on" : "off"}">${on ? "일하는 중" : "대기 중"}</span>
            </div>
            <div class="a-how">${esc(taskOf(id) || "지시 대기 중")}</div>
          </div>
          <button class="btn ${on ? "btn-line" : "btn-blue"} sum-act" type="button"
            data-action="toggle-status" data-id="${id}">${on ? "대기로" : "일 시작"}</button>
        </div>`;
      }).join("");
      openModal(`
        <h3 id="modal-title">일하는 중 <span class="h3-sub">${working}/${AI_IDS.length}</span></h3>
        <p class="m-sub">AI 비서들의 지금 상태와 하는 일이에요. 버튼으로 <b>대기 ↔ 일하는 중</b>을 바꾸면 말풍선과 카드에도 바로 반영돼요.</p>
        <div class="sum-list">${rows}</div>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">닫기</button>
        </div>`, { noFocus: true });
      return;
    }

    if (kind === "requests" || kind === "memos") {
      activeModal = { fn: () => modalSummary(kind) };
      const list = (kind === "requests" ? aiMemos() : state.memos.slice()).sort(byNewest);
      const title = kind === "requests" ? "AI가 올린 확인 요청" : "협업 메모";
      const sub = kind === "requests"
        ? "AI 비서들이 올린 메모예요. 부서와 작성자를 확인하고 ✕로 지울 수 있어요."
        : "모든 부서의 협업 메모예요. 부서 배지와 작성자를 확인하고 ✕로 지울 수 있어요.";
      const empty = kind === "requests" ? "AI가 올린 확인 요청이 없어요." : "아직 남겨진 메모가 없어요.";
      openModal(`
        <h3 id="modal-title">${esc(title)} <span class="h3-sub">${list.length}건</span></h3>
        <p class="m-sub">${esc(sub)}</p>
        <div class="memo-list">
          ${list.length ? list.map((m) => memoHTML(m, { showZone: true })).join("") : `<p class="empty-note">${empty}</p>`}
        </div>
        <div class="modal-actions">
          <button class="btn btn-pink" type="button" data-action="add-memo" data-zone="ceo">+ 새 메모</button>
          <button class="btn btn-line" type="button" data-close="modal">닫기</button>
        </div>`, { noFocus: true });
      return;
    }

    if (kind === "all" || kind === "due" || kind === "mine" || kind === "decide") {
      activeModal = { fn: () => modalSummary(kind) };
      let list, title, sub, empty;
      if (kind === "all") {
        list = state.tasks.slice();
        title = "오늘 맡긴 일";
        sub = "모든 부서 업무예요. 체크로 완료 처리, ✕로 삭제할 수 있어요.";
        empty = "아직 맡긴 업무가 없어요.";
      } else if (kind === "due") {
        list = todayDueTasks();
        title = "오늘 마감";
        sub = `오늘(${dateFmt()}) 마감인 미완료 업무예요. 체크로 완료 처리, ✕로 삭제할 수 있어요.`;
        empty = "오늘 마감인 업무가 없어요 🌸";
      } else if (kind === "mine") {
        list = state.tasks.filter((t) => t.owner === "me" && !t.done);
        title = "내 차례";
        sub = "대표(나)가 처리할 차례인 업무예요. 체크로 완료 처리, ✕로 삭제할 수 있어요.";
        empty = "내가 처리할 일이 없어요 🌸";
      } else {
        list = state.tasks.filter((t) => t.zone === "ceo" && t.owner === "me" && !t.done);
        title = "오늘 결정할 것";
        sub = "대표실에서 결정을 기다리는 업무예요. 체크로 완료 처리, ✕로 삭제할 수 있어요.";
        empty = "오늘 결정할 일이 없어요 🌸";
      }
      let badge, body;
      if (kind === "all") {
        const todo = list.filter((t) => !t.done);
        const done = list.filter((t) => t.done);
        badge = `${todo.length}건 진행 중 · ${list.length}건 전체`;
        body = `
          <div class="sum-sec-t">진행 중 · ${todo.length}</div>
          <div class="task-group">
            ${todo.length ? todo.map((t) => taskHTML(t, { showZone: true })).join("") : '<p class="empty-note">진행 중인 업무가 없어요.</p>'}
          </div>
          <div class="sum-sec-t">완료 · ${done.length}</div>
          <div class="task-group">
            ${done.length ? done.map((t) => taskHTML(t, { showZone: true })).join("") : '<p class="empty-note">아직 완료된 업무가 없어요.</p>'}
          </div>`;
      } else {
        badge = `${list.length}건`;
        body = `<div class="task-group">
          ${list.length ? list.map((t) => taskHTML(t, { showZone: true })).join("") : `<p class="empty-note">${empty}</p>`}
        </div>`;
      }
      openModal(`
        <h3 id="modal-title">${esc(title)} <span class="h3-sub">${esc(badge)}</span></h3>
        <p class="m-sub">${esc(sub)}</p>
        ${body}
        <div class="modal-actions">
          ${kind === "mine" ? '<button class="mini-link sum-more" type="button" data-action="open-summary" data-kind="all">전체 업무 보기 →</button>' : ""}
          <button class="btn btn-line" type="button" data-close="modal">닫기</button>
        </div>`, { noFocus: true });
      return;
    }
  }

  /* ── 정기 감시 상세 모달 (왼쪽 하단 카드에서 열림) ─────── */
  function modalWatches(focusId = "") {
    activeModal = null;
    const list = state.watches || [];
    const rows = list.map((w) => `
      <div class="watch-row${focusId && w.id === focusId ? " is-focus" : ""}">
        <div class="watch-row-top">
          <span class="watch-row-t">${esc(w.title)}</span>
          ${watchSchedHTML(w.schedule)}
        </div>
        ${w.note ? `<p class="watch-note">${esc(w.note)}</p>` : ""}
      </div>`).join("");
    openModal(`
      <h3 id="modal-title">⏰ 수-비스 정기 감시 <span class="h3-sub">${list.length}건</span></h3>
      <p class="m-sub">수-비스가 정해진 주기마다 직접 챙겨보는 것들이에요. 새로 감시할 것을 추가하면 이 목록과 왼쪽 카드에 바로 반영돼요.</p>
      <div class="watch-rows">${rows || '<p class="empty-note">등록된 정기 감시가 없어요.</p>'}</div>
      <div class="modal-actions">
        <button class="btn btn-line" type="button" data-close="modal">닫기</button>
      </div>`, { noFocus: true });
  }

  function modalConnect() {
    activeModal = null;
    const cfg = window.FIREBASE_CONFIG;
    const live = backend.mode !== "local";
    const modeLine = live
      ? `지금은 <b>${esc(backend.mode === "firestore" ? "Firestore" : "Realtime Database")} 실시간 동기화</b>로 수-비스·뮤즈·클로드·dot이 같은 사무실을 보고 있어요.`
      : `지금은 <b>${esc(backend.label)}</b>로 동작 중이고, Firebase 연결이 되면 자동으로 실시간 동기화로 바뀝니다.`;
    const conn = live
      ? `<div class="conn live"><span class="c-ico">🟢</span><div class="c-body">
           <div class="c-t">Firebase 연결됨 · ${esc(backend.mode === "firestore" ? "Firestore" : "Realtime Database")}</div>
           <div class="c-d">${esc(backend.info || "doc: sootudio/office")} · onSnapshot 으로 실시간 동기화 중</div>
         </div></div>`
      : `<div class="conn local"><span class="c-ico">🟡</span><div class="c-body">
           <div class="c-t">로컬 데모 모드</div>
           <div class="c-d">아직 FIREBASE_CONFIG 가 비어 있어요. 지금 올리는 메시지·업무·메모는 이 브라우저(localStorage)에만 저장되고, 다른 기기와는 공유되지 않아요.</div>
         </div></div>`;

    const snippet = `// firebase-config.js
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "soo-tudio.firebaseapp.com",
  projectId: "soo-tudio",
  storageBucket: "soo-tudio.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxx"
};`;

    const rest = `POST  https://<functions-region>-<project>.cloudfunctions.net/sootudio/task
Content-Type: application/json

{ "title": "12월 식단 리포트 초안", "zone": "hanip", "owner": "pickle" }`;

    openModal(`
      <h3 id="modal-title">AI 연동</h3>
      <p class="m-sub">수-비스(피클) · 뮤즈 · 클로드 · dot 네 AI가 같은 사무실을 보게 만드는 설정이에요. ${modeLine}</p>
      ${conn}

      <div class="ai-list">
        <div class="ai-row">${avatar("pickle")}<div><div class="a-name">수-비스 (피클)</div>
          <div class="a-how"><b>연동 완료</b> · Pickle 앱에서 Firestore 로 업무·메모를 올리면 채팅방에 그대로 나타나요.</div></div></div>
        <div class="ai-row">${avatar("muse")}<div><div class="a-name">뮤즈 (Muse)</div>
          <div class="a-how"><b>연동 완료</b> · Firestore REST 로 생성한 콘텐츠를 같은 사무실로 올려요. 부서는 <code>content</code> (콘텐츠팀 · 인스타).</div></div></div>
        <div class="ai-row">${avatar("claude")}<div><div class="a-name">클로드 (Claude)</div>
          <div class="a-how"><b>연동 완료</b> · 클로드코드 데스크탑/폰에서 Firestore REST 로 직접 쓰기. 대표실을 뺀 네 부서(<code>content</code>·<code>blog</code>·<code>hanip</code>·<code>finance</code>) 모두에 배치.</div></div></div>
        <div class="ai-row">${avatar("dot")}<div><div class="a-name">dot (ChatGPT)</div>
          <div class="a-how"><b>연동 완료</b> · Firestore REST 로 조사·리서치 결과를 같은 사무실로 올려요. 부서는 <code>blog</code> (콘텐츠팀 · 블로그).</div></div></div>
      </div>

      <p class="panel-sub-t">1 · Firebase 설정 넣기</p>
      <pre class="code-box"><button class="copy" type="button" data-action="copy" data-copy="cfg">복사</button><code>${esc(snippet)}</code></pre>

      <p class="panel-sub-t">2 · AI가 쓰는 방법 (예시 스키마)</p>
      <pre class="code-box"><button class="copy" type="button" data-action="copy" data-copy="rest">복사</button><code>${esc(rest)}</code></pre>
      <p class="m-sub" style="margin-top:8px">엔드포인트는 Firebase Functions 를 배포한 뒤 본인 주소로 바꿔 쓰면 됩니다. Firestore 문서는 <b>sootudio/office</b> 하나에 상태 전체가 들어가요.</p>

      <p class="panel-sub-t">3 · 보안 규칙 (시작용)</p>
      <pre class="code-box"><button class="copy" type="button" data-action="copy" data-copy="rules">복사</button><code>${esc(`match /sootudio/{doc} {\n  allow read, write: if request.time < timestamp.date(2027, 1, 1);\n}`)}</code></pre>

      <div class="modal-actions">
        <button class="btn btn-line" type="button" data-close="modal">닫기</button>
        <button class="btn btn-blue" type="button" data-action="copy" data-copy="cfg">설정 복사하기</button>
      </div>
      <textarea id="__cfg-store" hidden>${esc(snippet)}</textarea>
      <textarea id="__rest-store" hidden>${esc(rest)}</textarea>
    `);
    void cfg;
  }

  function modalTask(zoneDefault = "hanip", dueDefault = "") {
    activeModal = null;
    const today = todayISO();
    const dueInit = normalizeDue(dueDefault);
    const zoneOpts = Object.values(ZONES).map((z) =>
      `<option value="${z.id}" ${z.id === zoneDefault ? "selected" : ""}>${esc(zoneLabel(z))}</option>`).join("");
    const ownerOpts = Object.values(ASSISTANTS).map((a) =>
      `<option value="${a.id}" ${a.id === "me" ? "selected" : ""}>${esc(a.short)}</option>`).join("");
    openModal(`
      <h3 id="modal-title">업무 추가</h3>
      <p class="m-sub">부서와 담당, 마감일을 고르면 보드와 위클리 플래너에 바로 쌓여요.</p>
      <form id="form-task">
        <div class="field">
          <label for="f-title">업무</label>
          <input id="f-title" type="text" name="title" required placeholder="예: 12월 식단 리포트 초안 마무리" />
        </div>
        <div class="field-row">
          <div class="field">
            <label for="f-zone">부서</label>
            <select id="f-zone" name="zone">${zoneOpts}</select>
          </div>
          <div class="field">
            <label for="f-owner">담당</label>
            <select id="f-owner" name="owner">${ownerOpts}</select>
          </div>
        </div>
        <div class="field">
          <label for="f-due">마감일 <span class="f-opt">(선택 · 비워두면 ‘마감일 미정’에 모여요)</span></label>
          <input id="f-due" type="date" name="due" value="${esc(dueInit)}" />
          <div class="due-quick" role="group" aria-label="마감일 빠른 선택">
            <button class="chip" type="button" data-action="due-set" data-for="f-due" data-date="${today}">오늘</button>
            <button class="chip" type="button" data-action="due-set" data-for="f-due" data-date="${addDaysISO(today, 1)}">내일</button>
            <button class="chip" type="button" data-action="due-set" data-for="f-due" data-date="${addDaysISO(today, 7)}">1주 뒤</button>
            <button class="chip" type="button" data-action="due-set" data-for="f-due" data-date="">비우기</button>
          </div>
        </div>
        <div class="field">
          <label for="f-note">메모 (선택)</label>
          <textarea id="f-note" name="note" placeholder="참고할 점 (예: 숨고 견적 링크)"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">취소</button>
          <button class="btn btn-blue" type="submit">추가하기</button>
        </div>
      </form>
    `);
    $("#form-task").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const title = f.title.value.trim();
      if (!title) return;
      const due = normalizeDue(f.due.value);
      state.tasks.unshift({
        id: uid("t"), title, zone: f.zone.value, owner: f.owner.value,
        done: false, at: new Date().toISOString(),
        due, note: f.note.value.trim()
      });
      persist();
      closeModal();
      if (due) showWeekOf(due);
      render();
      toast(due ? `업무를 추가했어요 · 마감 ${dateShort(due)}(${dowOf(due)})` : "업무를 추가했어요 (마감일 미정)");
    });
  }

  /* 마감일 지정 · 변경 모달 */
  function modalDue(taskId) {
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) return;
    activeModal = { fn: () => modalDue(taskId) };
    const today = todayISO();
    openModal(`
      <h3 id="modal-title">마감일 ${t.due ? "바꾸기" : "지정"}</h3>
      <p class="m-sub">${esc(t.title)}</p>
      <form id="form-due">
        <div class="field">
          <label for="f-due-edit">마감일 <span class="f-opt">(비워두면 ‘마감일 미정’으로 돌아가요)</span></label>
          <input id="f-due-edit" type="date" name="due" value="${esc(normalizeDue(t.due))}" />
          <div class="due-quick" role="group" aria-label="마감일 빠른 선택">
            <button class="chip" type="button" data-action="due-set" data-for="f-due-edit" data-date="${today}">오늘</button>
            <button class="chip" type="button" data-action="due-set" data-for="f-due-edit" data-date="${addDaysISO(today, 1)}">내일</button>
            <button class="chip" type="button" data-action="due-set" data-for="f-due-edit" data-date="${addDaysISO(today, 7)}">1주 뒤</button>
            <button class="chip" type="button" data-action="due-set" data-for="f-due-edit" data-date="">비우기</button>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">취소</button>
          <button class="btn btn-blue" type="submit">저장</button>
        </div>
      </form>
    `);
    $("#form-due").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = normalizeDue(e.target.elements.due.value);
      t.due = val;
      persist();
      closeModal();
      if (val) showWeekOf(val);
      render();
      toast(val ? `마감일을 ${dateShort(val)}(${dowOf(val)})로 정했어요` : "마감일을 비웠어요 (마감일 미정)");
    });
  }

  /* 업무 문구 · 부서 · 담당 · 마감일 수정 모달 */
  function modalEditTask(taskId) {
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) return;
    const prevModal = activeModal && activeModal.fn ? activeModal.fn : null;
    activeModal = null;
    const today = todayISO();
    const zoneOpts = Object.values(ZONES).map((z) =>
      `<option value="${z.id}" ${z.id === t.zone ? "selected" : ""}>${esc(zoneLabel(z))}</option>`).join("");
    const ownerOpts = Object.values(ASSISTANTS).map((a) =>
      `<option value="${a.id}" ${a.id === t.owner ? "selected" : ""}>${esc(a.short)}</option>`).join("");
    openModal(`
      <h3 id="modal-title">업무 수정</h3>
      <p class="m-sub">업무 문구를 고치거나 부서 · 담당 · 마감일을 바꿀 수 있어요.</p>
      <form id="form-edit-task" novalidate>
        <div class="field">
          <label for="e-title">업무 문구</label>
          <input id="e-title" type="text" name="title" maxlength="160" autocomplete="off" value="${esc(t.title)}" placeholder="업무 문구를 입력하세요" />
          <p class="field-err" id="e-title-err" hidden>업무 문구를 비울 수 없어요.</p>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="e-zone">부서</label>
            <select id="e-zone" name="zone">${zoneOpts}</select>
          </div>
          <div class="field">
            <label for="e-owner">담당</label>
            <select id="e-owner" name="owner">${ownerOpts}</select>
          </div>
        </div>
        <div class="field">
          <label for="e-due">마감일 <span class="f-opt">(비워두면 ‘마감일 미정’으로 돌아가요)</span></label>
          <input id="e-due" type="date" name="due" value="${esc(normalizeDue(t.due))}" />
          <div class="due-quick" role="group" aria-label="마감일 빠른 선택">
            <button class="chip" type="button" data-action="due-set" data-for="e-due" data-date="${today}">오늘</button>
            <button class="chip" type="button" data-action="due-set" data-for="e-due" data-date="${addDaysISO(today, 1)}">내일</button>
            <button class="chip" type="button" data-action="due-set" data-for="e-due" data-date="${addDaysISO(today, 7)}">1주 뒤</button>
            <button class="chip" type="button" data-action="due-set" data-for="e-due" data-date="">비우기</button>
          </div>
        </div>
        <div class="field">
          <label for="e-note">메모 (선택)</label>
          <textarea id="e-note" name="note" placeholder="참고할 점">${esc(t.note || "")}</textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">취소</button>
          <button class="btn btn-blue" type="submit">저장</button>
        </div>
      </form>
    `);
    const form = $("#form-edit-task");
    const titleInput = $("#e-title");
    const errEl = $("#e-title-err");
    titleInput.addEventListener("input", () => {
      if (titleInput.value.trim()) {
        errEl.hidden = true;
        titleInput.removeAttribute("aria-invalid");
      }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const title = f.title.value.trim();
      if (!title) {
        errEl.hidden = false;
        titleInput.setAttribute("aria-invalid", "true");
        titleInput.focus({ preventScroll: true });
        return;
      }
      t.title = title;
      t.zone = ZONES[f.zone.value] ? f.zone.value : t.zone;
      t.owner = ASSISTANTS[f.owner.value] ? f.owner.value : t.owner;
      t.due = normalizeDue(f.due.value);
      t.note = f.note.value.trim();
      persist();
      closeModal();
      render();
      if (prevModal) prevModal();
      toast("업무 문구를 바꿨어요");
    });
  }

  function modalMemo(zoneDefault = "hanip") {
    activeModal = null;
    const zoneOpts = Object.values(ZONES).map((z) =>
      `<option value="${z.id}" ${z.id === zoneDefault ? "selected" : ""}>${esc(zoneLabel(z))}</option>`).join("");
    openModal(`
      <h3 id="modal-title">새 메모</h3>
      <p class="m-sub">부서 보드에 붙는 협업 메모예요. AI에게 남기는 지시도 여기에 쓰면 돼요.</p>
      <form id="form-memo">
        <div class="field">
          <label for="m-zone">부서</label>
          <select id="m-zone" name="zone">${zoneOpts}</select>
        </div>
        <div class="field">
          <label for="m-text">메모</label>
          <textarea id="m-text" name="text" required placeholder="예: 숨고 견적 답변은 내가 직접 할게. 문구만 다듬어줘."></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">취소</button>
          <button class="btn btn-blue" type="submit">남기기</button>
        </div>
      </form>
    `);
    $("#form-memo").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const text = f.text.value.trim();
      if (!text) return;
      state.memos.unshift({ id: uid("m"), zone: f.zone.value, by: "me", text, at: new Date().toISOString() });
      persist();
      closeModal();
      render();
      toast("메모를 남겼어요");
    });
  }

  function modalDesk(id) {
    activeModal = { fn: () => modalDesk(id) };
    if (id === "__invite") {
      openModal(`
        <h3 id="modal-title">새 AI 들이기</h3>
        <p class="m-sub">나중에 새로운 AI 팀원을 더 들일 때 쓰는 예비 자리예요.</p>
        <div class="ai-list">
          <div class="ai-row">${avatar("pickle")}<div><div class="a-name">수-비스 (피클)</div>
            <div class="a-how"><b>합류 완료</b> · ${esc(ZONES[ASSISTANTS.pickle.zone].name)} · Pickle 앱에서 Firestore 로 올려요.</div></div></div>
          <div class="ai-row">${avatar("muse")}<div><div class="a-name">뮤즈 (Muse)</div>
            <div class="a-how"><b>합류 완료</b> · ${esc(ZONES[ASSISTANTS.muse.zone].name)} · Firestore REST 연동 완료.</div></div></div>
          <div class="ai-row">${avatar("claude")}<div><div class="a-name">클로드 (Claude)</div>
            <div class="a-how"><b>합류 완료</b> · 재무·집매수 · 콘텐츠팀(인스타·블로그) · 한입밸런스 (대표실 제외) · Firestore REST 연동 완료.</div></div></div>
          <div class="ai-row">${avatar("dot")}<div><div class="a-name">dot (ChatGPT)</div>
            <div class="a-how"><b>합류 완료</b> · ${esc(ZONES[ASSISTANTS.dot.zone].name)} · Firestore REST 연동 완료.</div></div></div>
        </div>
        <p class="m-sub" style="margin-top:8px">지금은 수-비스(피클)·뮤즈(Muse)·클로드(Claude)·dot(ChatGPT) 네 AI가 모두 합류해 있어요. 새 AI가 추가되면 이 자리에 바로 들어옵니다.</p>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">닫기</button>
          <button class="btn btn-blue" type="button" data-action="connect">AI 연동 설정 보기</button>
        </div>`, { noFocus: true });
      return;
    }
    const a = assistantOf(id);
    const mine = state.tasks.filter((t) => t.owner === id);
    const st = stateTextOf(id);
    const taskNow = taskOf(id) || (id === "me" ? "" : "지시 대기 중");
    openModal(`
      <h3 id="modal-title">${esc(a.name)}</h3>
      <p class="m-sub">${esc(a.role)} · ${esc(st)} · ${esc(ZONES[a.zone].name)}</p>
      <div class="conn local">
        ${avatar(id)}
        <div class="c-body">
          <div class="c-t">지금 하는 일</div>
          <div class="c-d">${esc(taskNow)}</div>
        </div>
      </div>
      <form id="form-tasknow" class="tasknow-form">
        <label class="tasknow-l" for="f-tasknow">지금 하는 일 바꾸기 <span>— 저장하면 말풍선도 바로 바뀌어요</span></label>
        <div class="tasknow-row">
          <input id="f-tasknow" type="text" name="task" maxlength="70" autocomplete="off"
            value="${esc(taskNow)}" placeholder="예: 12월 식단 리포트 초안 작성 중" />
          <button class="btn btn-blue" type="submit">저장</button>
        </div>
      </form>
      <p class="panel-sub-t">맡은 업무 · ${mine.filter((t) => !t.done).length}건 진행 중</p>
      <div class="task-group">
        ${mine.length ? mine.map((t) => taskHTML(t, { showZone: true })).join("") : '<p class="empty-note">배정된 업무가 없어요.</p>'}
      </div>
      <div class="modal-actions">
        ${id === "me" ? "" : `<button class="btn btn-ghost" type="button" data-action="toggle-status" data-id="${id}">${isWorking(id) ? "대기로 바꾸기" : "일 시작하기"}</button>`}
        <button class="btn btn-line" type="button" data-close="modal">닫기</button>
        <button class="btn btn-pink" type="button" data-action="add-task" data-zone="${a.zone}">+ 업무 추가</button>
      </div>
    `, { noFocus: true });
    const form = $("#form-tasknow");
    if (form) form.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = e.target.elements.task.value.trim();
      if (!state.assistants[id]) {
        state.assistants[id] = { status: id === "me" ? "working" : "idle", task: "" };
      }
      state.assistants[id].task = val;
      persist();
      render();
      modalDesk(id);
      toast(val ? "지금 하는 일을 바꿨어요" : "지금 하는 일을 비웠어요");
    });
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  document.addEventListener("click", (e) => {
    if (Date.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); return; }
    const closer = e.target.closest("[data-close='modal']");
    if (closer) { closeModal(); return; }

    const el = e.target.closest("[data-action]");
    if (!el) {
      /* 위클리 플래너: 날짜 칸의 빈 곳을 눌러도 그 날짜로 업무 추가 */
      const day = e.target.closest(".wp-day[data-date]");
      if (day && !e.target.closest("button, a, input, textarea, select, .wp-task")) {
        modalTask("ceo", day.dataset.date);
      }
      return;
    }
    const act = el.dataset.action;

    if (act === "go") { go(el.dataset.tab); return; }

    if (act === "bgm") { toggleBgm(); return; }

    if (act === "toggle-status") {
      const id = el.dataset.id;
      if (!state.assistants[id]) return;
      state.assistants[id].status = isWorking(id) ? "idle" : "working";
      persist(); render(); refreshModal();
      toast(`${ASSISTANTS[id].name} · ${isWorking(id) ? "일하는 중" : "대기 중"}`);
      return;
    }

    if (act === "toggle-task") {
      const t = state.tasks.find((x) => x.id === el.dataset.id);
      if (!t) {
        const el2 = el.closest("[data-task]");
        if (el2) {
          const t2 = state.tasks.find((x) => x.id === el2.dataset.task);
          if (t2) { t2.done = !t2.done; persist(); render(); refreshModal(); }
        }
        return;
      }
      t.done = !t.done;
      persist(); render(); refreshModal();
      if (t.done) toast("완료! 🌸");
      return;
    }

    if (act === "del-task") {
      state.tasks = state.tasks.filter((t) => t.id !== el.dataset.id);
      persist(); render(); refreshModal(); toast("업무를 지웠어요");
      return;
    }

    if (act === "del-memo") {
      expandedMemos.delete(el.dataset.id);
      state.memos = state.memos.filter((m) => m.id !== el.dataset.id);
      persist(); render(); refreshModal(); toast("메모를 지웠어요");
      return;
    }

    if (act === "toggle-memo") {
      const id = el.dataset.id;
      if (!id) return;
      const open = !expandedMemos.has(id);
      if (open) expandedMemos.add(id); else expandedMemos.delete(id);
      applyMemoExpanded(id, open);
      return;
    }

    if (act === "open-summary") { modalSummary(el.dataset.kind); return; }
    if (act === "open-desk") { modalDesk(el.dataset.id); return; }
    if (act === "open-watch") { modalWatches(el.dataset.id || ""); return; }
    if (act === "add-task") { modalTask(el.dataset.zone || "hanip", el.dataset.due || ""); return; }
    if (act === "add-task-due") { modalTask(el.dataset.zone || "ceo", el.dataset.due || ""); return; }
    if (act === "edit-due") { modalDue(el.dataset.id); return; }
    if (act === "edit-task") { modalEditTask(el.dataset.id); return; }
    if (act === "due-set") {
      const inp = $("#" + el.dataset.for);
      if (inp) { inp.value = el.dataset.date || ""; inp.focus && inp.focus({ preventScroll: true }); }
      return;
    }
    if (act === "week-nav") {
      const d = Number(el.dataset.delta) || 0;
      plannerOffset = d === 0 ? 0 : plannerOffset + d;
      render();
      return;
    }
    if (act === "add-memo") { modalMemo(el.dataset.zone || "hanip"); return; }
    if (act === "connect") { modalConnect(); return; }

    if (act === "sender") {
      sender = el.dataset.id;
      $$(".sender").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === sender)));
      focusInput();
      return;
    }

    if (act === "chip") {
      draft = el.dataset.text || "";
      const ta = $("#msg-input");
      if (ta) ta.value = draft;
      focusInput();
      return;
    }

    if (act === "send") { sendMessage(); return; }

    if (act === "copy") {
      const key = el.dataset.copy;
      const map = { cfg: "#__cfg-store", rest: "#__rest-store" };
      let text = "";
      if (key === "rules") {
        text = "match /sootudio/{doc} {\n  allow read, write: if request.time < timestamp.date(2027, 1, 1);\n}";
      } else {
        const t = $(map[key] || "");
        text = t ? t.value : "";
      }
      copyText(text).then((ok) => {
        if (ok) { toast("복사했어요"); return; }
        const box = el.closest(".code-box");
        const code = box && box.querySelector("code");
        if (code) {
          try {
            const r = document.createRange();
            r.selectNodeContents(code);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(r);
          } catch (err) { /* ignore */ }
          toast("길게 눌러 복사해 주세요");
        } else {
          toast("복사가 안 됐어요 — 직접 선택해 주세요");
        }
      });
      return;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("#modal-wrap").hidden === false) closeModal();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && e.target.id === "msg-input") {
      e.preventDefault();
      sendMessage();
    }
  });

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function sendMessage() {
    const ta = $("#msg-input");
    const text = (ta ? ta.value : draft).trim();
    if (!text) { if (ta) ta.focus(); return; }
    state.messages.push({ id: uid("c"), sender, text, at: new Date().toISOString() });
    draft = "";
    if (ta) ta.value = "";
    persist();
    render();
    focusInput();
  }

  $("#btn-connect").addEventListener("click", modalConnect);
  $("#btn-add-memo").addEventListener("click", () => modalMemo(activeTab in ZONES ? activeTab : "hanip"));
  $("#btn-add-task").addEventListener("click", () => modalTask(activeTab in ZONES ? activeTab : "hanip"));
  const bgmBtn = $("#btn-bgm");
  if (bgmBtn) bgmBtn.addEventListener("click", toggleBgm);

  /* ── 시계 ─────────────────────────────────────────────── */
  function tickClock() {
    const el = $("#hero-clock");
    if (!el) return;
    const now = new Date();
    const day = ["일", "월", "화", "수", "목", "금", "토"][now.getDay()];
    const t = now.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
    el.textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 (${day}) ${t} · 서울`;
  }
  tickClock();
  setInterval(tickClock, 20000);

  /* ── Firebase 어댑터 ──────────────────────────────────── */
  function normalize(data) {
    const base = seed();
    const incoming = (data && data.assistants) || {};
    const assistants = {};
    Object.keys(base.assistants).forEach((id) => {
      assistants[id] = Object.assign({}, base.assistants[id], incoming[id] || {});
    });
    Object.keys(incoming).forEach((id) => {
      if (!assistants[id]) assistants[id] = incoming[id];
    });
    return {
      version: 1,
      assistants,
      tasks: Array.isArray(data.tasks)
        ? data.tasks.map((t) => (t && typeof t === "object" ? Object.assign({}, t, { due: normalizeDue(t.due) }) : t))
        : base.tasks,
      memos: Array.isArray(data.memos) ? data.memos : base.memos,
      messages: Array.isArray(data.messages) ? data.messages : base.messages,
      watches: normalizeWatches(data.watches)
    };
  }

  async function initBackend() {
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey) {
      backend = { mode: "local", label: "로컬 데모 모드", push: null, info: "" };
      return;
    }
    try {
      const appMod = await import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app.js`);
      const app = appMod.initializeApp(cfg);

      if (cfg.projectId) {
        const fs = await import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-firestore.js`);
        const db = fs.getFirestore(app);
        const ref = fs.doc(db, FB_DOC.col, FB_DOC.doc);
        backend = {
          mode: "firestore",
          label: "Firebase 실시간 동기화",
          info: `${FB_DOC.col}/${FB_DOC.doc}`,
          push: (s) => fs.setDoc(ref, s).catch((err) => console.warn("[sootudio] save 실패", err))
        };
        fs.onSnapshot(ref, (snap) => {
          if (snap.exists()) {
            state = normalize(snap.data());
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
            render();
          } else {
            fs.setDoc(ref, state);
          }
        }, (err) => {
          console.warn("[sootudio] onSnapshot 오류 → 로컬 모드로 전환", err);
          backend = { mode: "local", label: "로컬 데모 모드 (Firebase 권한 필요)", push: null, info: "" };
          render();
        });
      } else if (cfg.databaseURL) {
        const rtdb = await import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-database.js`);
        const db = rtdb.getDatabase(app);
        const ref = rtdb.ref(db, `${FB_DOC.col}/${FB_DOC.doc}`);
        backend = {
          mode: "rtdb",
          label: "Firebase 실시간 동기화 (RTDB)",
          info: `${FB_DOC.col}/${FB_DOC.doc}`,
          push: (s) => rtdb.set(ref, s).catch((err) => console.warn("[sootudio] set 실패", err))
        };
        rtdb.onValue(ref, (snap) => {
          const val = snap.val();
          if (val) {
            state = normalize(val);
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
            render();
          } else {
            rtdb.set(ref, state);
          }
        }, (err) => {
          console.warn("[sootudio] onValue 오류 → 로컬 모드로 전환", err);
          backend = { mode: "local", label: "로컬 데모 모드 (Firebase 권한 필요)", push: null, info: "" };
          render();
        });
      }
    } catch (err) {
      console.warn("[sootudio] Firebase 초기화 실패 → 로컬 모드", err);
      backend = { mode: "local", label: "로컬 데모 모드", push: null, info: "" };
    }
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  $("#modal-wrap").setAttribute("hidden", "");
  render();
  initBackend().then(render);

  // 디버그용 (콘솔에서 확인)
  window.SOOTUDIO = { get state() { return state; }, reset: () => { localStorage.removeItem(STORAGE_KEY); state = seed(); render(); } };
})();
