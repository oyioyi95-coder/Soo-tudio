/* ============================================================
   Soo-tudio · 수현의 1인 AI 오피스
   app.js — 상태 · 렌더 · 이벤트 · Firebase 어댑터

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
    }
  };
  const AI_IDS = ["pickle", "muse", "claude"];

  const ZONES = {
    ceo: { id: "ceo", name: "대표실", emoji: "🌷", desc: "결정하고, 확인하고, 승인하는 자리" },
    content: { id: "content", name: "콘텐츠팀", emoji: "🎬", desc: "인스타 · 블로그 · 카드뉴스" },
    hanip: { id: "hanip", name: "한입밸런스", emoji: "🥗", desc: "1인 영양관리 사업 · 숨고 · 리포트" },
    finance: { id: "finance", name: "재무·집매수", emoji: "🏠", desc: "가계부 · 디딤돌 · 6억 이하 매물 추적" }
  };

  const TABS = [
    { id: "plan", label: "전체 평면도", ico: "🗺" },
    { id: "chat", label: "사내 채팅방", ico: "💬" },
    { id: "ceo", label: "대표실", ico: "🌷" },
    { id: "content", label: "콘텐츠팀", ico: "🎬" },
    { id: "hanip", label: "한입밸런스", ico: "🥗" },
    { id: "finance", label: "재무·집매수", ico: "🏠" }
  ];

  const CHIPS = ["오늘 한 일 완료!", "인수인계 확인", "수고했어요 🌸"];

  /* ── 초기 데이터 ───────────────────────────────────────── */
  const todayAt = (h, m) => {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };

  function seed() {
    return {
      version: 1,
      assistants: {
        pickle: { status: "working", task: "12월 식단 리포트 초안 작성 중 — 문진표 12건 반영" },
        muse: { status: "idle", task: "다음 지시 대기 · 카드뉴스 3편 예약됨" },
        claude: { status: "working", task: "6억 이하 매물 자동 수집 스크립트 점검 중" }
      },
      tasks: [
        { id: "t1", title: "12월 셋째 주 인스타 카드뉴스 3편 기획안", zone: "content", owner: "muse", done: false, at: todayAt(9, 20) },
        { id: "t2", title: "Soo-tudio 첫 화면 시안 정리 · 톤 맞추기", zone: "content", owner: "pickle", done: false, at: todayAt(9, 40) },
        { id: "t3", title: "블로그 '한입밸런스 오픈 준비기' 초안", zone: "content", owner: "muse", done: true, at: todayAt(9, 5) },
        { id: "t4", title: "문진표 12건 → 12월 식단 리포트 초안 만들기", zone: "hanip", owner: "pickle", done: false, at: todayAt(8, 55) },
        { id: "t5", title: "숨고 프로필 문구 3안 중 1안 고르기", zone: "hanip", owner: "me", done: false, at: todayAt(10, 2) },
        { id: "t6", title: "카카오톡 채널 환영 메시지 다듬기", zone: "hanip", owner: "me", done: false, at: todayAt(10, 3) },
        { id: "t7", title: "영양 상담 가격표 최종 확정", zone: "hanip", owner: "me", done: false, at: todayAt(10, 4) },
        { id: "t8", title: "평촌 범계 6억 이하 매물 3건 비교표", zone: "finance", owner: "claude", done: false, at: todayAt(8, 30) },
        { id: "t9", title: "12월 신한카드 내역 가계부에 반영", zone: "finance", owner: "pickle", done: true, at: todayAt(8, 10) },
        { id: "t10", title: "디딤돌·보금자리론 2027 조건 변경 뉴스 확인", zone: "finance", owner: "claude", done: false, at: todayAt(8, 35) },
        { id: "t11", title: "이번 주 결정: 매수 지역 1순위 확정", zone: "ceo", owner: "me", done: false, at: todayAt(9, 0) },
        { id: "t12", title: "Soo-tudio Firebase 프로젝트 만들기 (연동 준비)", zone: "ceo", owner: "me", done: false, at: todayAt(9, 2) }
      ],
      memos: [
        { id: "m1", zone: "hanip", by: "pickle", text: "숨고 첫 견적 문의 2건 — 둘 다 30대 여성, 다이어트 식단 문의였어요. 답변 템플릿 만들어뒀으니 대표님 확인만 해주세요.", at: todayAt(10, 15) },
        { id: "m2", zone: "finance", by: "claude", text: "평촌·산본 6억 이하 매물이 이번 주 3건 늘었어요. 조건(300세대 이상)에 맞는 건 2건. 시트는 자동 갱신 중입니다.", at: todayAt(10, 32) },
        { id: "m3", zone: "content", by: "muse", text: "카드뉴스 톤은 크림+핑크 파스텔로 통일할게요. 폰트는 Pretendard, 캡션은 2줄 이하로 맞췄습니다.", at: todayAt(11, 2) }
      ],
      messages: [
        { id: "c1", sender: "muse", text: "오늘 작업: 한입밸런스 12월 식단 리포트 템플릿 새로 만들기 — 문진표 항목 6가지를 그대로 살려서 HTML 리포트 초안까지 준비해뒀어요. 표는 3열로 줄였고, 인쇄했을 때 한 장에 들어가게 맞췄습니다.", at: todayAt(10, 12) },
        { id: "c2", sender: "pickle", text: "12/17 아침 브리핑 완료 — 오늘 영하 3도, 집 매수 소식 1건(평촌 범계 6억 초과라 보류), 카드 내역은 새로 들어온 게 없어요. 공공기관 설문은 이번 주 2회 기준으로 목요일 1건 찾았습니다.", at: todayAt(10, 41) },
        { id: "c3", sender: "claude", text: "Soo-tudio 기본 구조 준비 끝 — 화면·채팅·업무 보드 다 붙였고 firebase-config.js만 비워뒀어요. 저장소만 만들면 GitHub Pages에 바로 올라가고, Firebase 값 넣으면 실시간 동기화로 바뀝니다. AI 연동 버튼에서 상태 보세요.", at: todayAt(11, 5) },
        { id: "c4", sender: "me", text: "수고했어요 🌸 오늘은 사내 채팅방부터 써보자. 나머지는 천천히.", at: todayAt(11, 7) },
        { id: "c5", sender: "pickle", text: "네! 여기 올린 업무는 부서 보드에도 같이 쌓여요. 저녁에 하루 정리해서 올릴게요.", at: todayAt(11, 9) }
      ]
    };
  }

  /* ── 상태 ─────────────────────────────────────────────── */
  let state = loadLocal();
  let activeTab = "chat";
  let draft = "";
  let sender = "me";
  let backend = { mode: "local", label: "로컬 데모 모드", push: null, info: "" };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && Array.isArray(data.tasks) && Array.isArray(data.messages)) return data;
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
  const dateFmt = (d = new Date()) =>
    `${d.getMonth() + 1}월 ${d.getDate()}일`;

  const assistantOf = (id) => ASSISTANTS[id] || ASSISTANTS.me;
  const statusOf = (id) => (state.assistants?.[id]?.status) || "idle";
  const taskOf = (id) => (state.assistants?.[id]?.task) || "";
  const isWorking = (id) => statusOf(id) === "working";

  /* ── 공통 조각 ─────────────────────────────────────────── */
  function avatar(id, extra = "") {
    const a = assistantOf(id);
    const st = id === "me" ? "working" : (isWorking(id) ? "working" : "idle");
    return `<span class="avatar ${a.color} ${st} ${extra}" aria-hidden="true">${esc(a.initial)}<span class="st"></span></span>`;
  }

  const ownerTag = (id) => `<span class="tag owner-${esc(id)}">${esc(assistantOf(id).short)}</span>`;

  /* ── 렌더: 히어로 · 현황 ────────────────────────────────── */
  function renderMetrics() {
    const working = AI_IDS.filter(isWorking).length;
    const mine = state.tasks.filter((t) => t.owner === "me" && !t.done).length;
    return `
      <div class="metric">
        <div class="num">${working}<small>/${AI_IDS.length}</small></div>
        <div class="lbl">일하는 중</div>
      </div>
      <div class="metric">
        <div class="num">${state.tasks.length}</div>
        <div class="lbl">오늘 맡긴 일</div>
      </div>
      <div class="metric">
        <div class="num">${mine}</div>
        <div class="lbl">내 차례</div>
      </div>
      <div class="metric">
        <div class="num">${state.memos.length}</div>
        <div class="lbl">협업 메모</div>
      </div>`;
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
        aria-selected="${t.id === activeTab}">
        <span class="tab-ico" aria-hidden="true">${t.ico}</span>${esc(t.label)}
      </button>`).join("");
  }

  /* ── 뷰: 평면도 ────────────────────────────────────────── */
  function deskHTML(id) {
    const a = ASSISTANTS[id];
    const me = id === "me";
    const st = me ? "근무 중" : (isWorking(id) ? "일하는 중" : "대기 중");
    const task = me ? "오늘 오후: 숨고 견적 확인 · 평촌 매물 3건 비교" : (taskOf(id) || "지시 대기 중");
    return `<button class="desk" type="button" data-action="open-desk" data-id="${id}">
      ${avatar(id)}
      <span class="desk-body">
        <span class="desk-name">${esc(a.name)} <span class="role">· ${esc(st)}</span></span>
        <span class="desk-task">${esc(task)}</span>
      </span>
    </button>`;
  }

  function viewPlan() {
    const zoneDesk = { ceo: ["me"], content: ["muse"], hanip: ["pickle"], finance: ["claude"] };
    const zones = Object.keys(ZONES).map((z) => {
      const desks = zoneDesk[z].map(deskHTML).join("");
      const empty = z === "content"
        ? `<button class="desk empty" type="button" data-action="open-desk" data-id="__invite">
             <span class="plus" aria-hidden="true">+</span> 빈 자리 · 새 AI 들이기
           </button>`
        : "";
      return `<section class="zone" data-zone="${z}">
        <button class="zone-head" type="button" data-action="go" data-tab="${z}">
          <span class="z-emoji" aria-hidden="true">${ZONES[z].emoji}</span>
          <span class="z-name">${esc(ZONES[z].name)}</span>
          <span class="z-go">열어보기 →</span>
        </button>
        <div class="desks">${desks}${empty}</div>
      </section>`;
    }).join("");

    return `
      <section class="card glass">
        <div class="card-head">
          <div class="card-title">
            <div>
              <h3>전체 평면도</h3>
              <p>자리에 앉은 AI를 누르면 지금 하는 일을 볼 수 있어요 · 존을 누르면 그 부서로 이동</p>
            </div>
          </div>
          <div class="panel-actions">
            <button class="btn btn-line" type="button" data-action="go" data-tab="chat">채팅방 열기</button>
          </div>
        </div>
        <div class="plan" style="margin-top:16px">${zones}
          <div class="lounge">
            <span class="l-ico" aria-hidden="true">☕</span>
            <span>오늘의 협업 — <b>수-비스</b>가 만든 식단 리포트 초안을 <b>뮤즈</b>가 카드뉴스로 옮기는 중</span>
            <span class="l-tag">라운지 · 12월 17일</span>
          </div>
        </div>
      </section>`;
  }

  /* ── 뷰: 채팅 ──────────────────────────────────────────── */
  function viewChat() {
    const msgs = state.messages.map((m) => {
      const a = assistantOf(m.sender);
      const me = m.sender === "me";
      return `<article class="msg ${me ? "is-me" : ""}">
        ${avatar(m.sender)}
        <div class="bubble-wrap">
          <div class="who">${esc(a.name)}${me ? "" : `<span class="badge">${esc(a.role.split(" · ")[1] || "AI")}</span>`}</div>
          <div class="bubble">${esc(m.text)}</div>
          <div class="time">${timeFmt(m.at)}</div>
        </div>
      </article>`;
    }).join("");

    const senders = ["me", "pickle", "muse", "claude"].map((id) => `
      <button class="sender" type="button" data-action="sender" data-id="${id}"
        aria-pressed="${id === sender}">${esc(ASSISTANTS[id].short)}</button>`).join("");

    const chips = CHIPS.map((c) => `
      <button class="chip" type="button" data-action="chip" data-text="${esc(c)}">${esc(c)}</button>`).join("");

    return `
      <section class="card glass chat">
        <div class="card-head">
          <div class="card-title">
            <div class="hash" aria-hidden="true">#</div>
            <div>
              <h3>soo-tudio</h3>
              <div class="chat-meta">
                <span>오피스 멤버 4명</span><span class="m-dot">·</span>
                <span>대표 수현 · 비서 3명</span><span class="m-dot">·</span>
                <span>${esc(backend.label)}</span>
              </div>
            </div>
          </div>
          <span class="chat-live"><span class="live-dot"></span>실시간</span>
        </div>

        <div class="divider">오늘 · ${dateFmt()}</div>

        <div class="msg-list" id="msg-list">${msgs || '<p class="empty-note">아직 대화가 없어요. 첫 메모를 남겨보세요.</p>'}</div>

        <div class="composer">
          <div class="senders" role="group" aria-label="보내는 사람">${senders}</div>
          <div class="chips">${chips}</div>
          <div class="input-row">
            <textarea id="msg-input" rows="1" placeholder="선택한 직원/대표님 이름으로 협업 메모를 남기세요"
              aria-label="메시지">${esc(draft)}</textarea>
            <button class="send" type="button" data-action="send">올리기</button>
          </div>
        </div>
      </section>`;
  }

  /* ── 뷰: 부서 ──────────────────────────────────────────── */
  function taskHTML(t) {
    return `<div class="task ${t.done ? "done" : ""}" data-task="${t.id}">
      <button class="check" type="button" data-action="toggle-task" data-id="${t.id}"
        aria-label="${t.done ? "완료 취소" : "완료 처리"}" aria-pressed="${t.done}">${t.done ? "✓" : ""}</button>
      <div class="task-body">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-foot">${ownerTag(t.owner)}<span class="tag" style="background:rgba(250,247,255,.9)">${timeFmt(t.at)}</span></div>
      </div>
      <button class="del" type="button" data-action="del-task" data-id="${t.id}" aria-label="삭제">✕</button>
    </div>`;
  }

  function memoHTML(m) {
    return `<div class="memo">
      <div class="m-top">${ownerTag(m.by)}<span>${timeFmt(m.at)}</span></div>
      ${esc(m.text)}
      <button class="del" type="button" data-action="del-memo" data-id="${m.id}" aria-label="메모 삭제">✕</button>
    </div>`;
  }

  function viewZone(zoneId) {
    const z = ZONES[zoneId];
    const list = state.tasks.filter((t) => t.zone === zoneId);
    const todo = list.filter((t) => !t.done);
    const done = list.filter((t) => t.done);
    const memos = state.memos.filter((m) => m.zone === zoneId);

    const members = zoneId === "ceo"
      ? ["me"]
      : (zoneId === "content" ? ["muse", "pickle"] : (zoneId === "hanip" ? ["pickle", "me"] : ["claude", "pickle"]));

    const ownerRow = members.map((id) => `
      <span class="owner">${avatar(id)}${esc(ASSISTANTS[id].name)}
        <span style="color:var(--muted-2)">·</span>
        <span style="color:${isWorking(id) || id === "me" ? "#4c9e7c" : "#a99fbb"}">${id === "me" ? "근무 중" : (isWorking(id) ? "일하는 중" : "대기 중")}</span>
      </span>`).join("");

    const summary = zoneId === "ceo" ? `
      <div class="summary-grid" style="margin-bottom:16px">
        <div class="sum-item"><div class="k">오늘 결정할 것</div><div class="v">${todo.filter((t) => t.owner === "me").length}건</div></div>
        <div class="sum-item"><div class="k">AI가 올린 확인 요청</div><div class="v">${state.memos.length}건</div></div>
        <div class="sum-item"><div class="k">오늘 마감</div><div class="v small">식단 리포트 · 숨고 문구</div></div>
      </div>` : "";

    return `
      <section class="board-grid">
        <div class="board glass">
          <div class="board-head">
            <span class="z-emoji" aria-hidden="true">${z.emoji}</span>
            <h3>${esc(z.name)}</h3>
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

        <aside class="card glass">
          <div class="card-title-row">
            <h4>협업 메모</h4>
            <button class="mini" type="button" data-action="add-memo" data-zone="${zoneId}"
              style="border:0;background:none;font-family:inherit;cursor:pointer;color:var(--violet-ink);font-weight:700">+ 새 메모</button>
          </div>
          <div class="memo-list">
            ${memos.length ? memos.map(memoHTML).join("") : '<p class="empty-note">이 부서에 남겨진 메모가 없어요.</p>'}
          </div>
        </aside>
      </section>`;
  }

  /* ── 렌더 전체 ─────────────────────────────────────────── */
  function render() {
    $("#metrics").innerHTML = renderMetrics();
    $("#pills").innerHTML = renderPills();
    $("#tabs").innerHTML = renderTabs();

    const v = $("#view");
    if (activeTab === "plan") v.innerHTML = viewPlan();
    else if (activeTab === "chat") v.innerHTML = viewChat();
    else v.innerHTML = viewZone(activeTab);

    $("#panel-note").textContent = `${state.tasks.filter((t) => !t.done).length}건 진행 중 · ${backend.label}`;
    $("#foot-mode").textContent = backend.label;

    if (activeTab === "chat") {
      const list = $("#msg-list");
      if (list) list.scrollTop = list.scrollHeight;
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

  /* ── 모달 ─────────────────────────────────────────────── */
  function openModal(html) {
    $("#modal-body").innerHTML = html;
    $("#modal-wrap").hidden = false;
    document.body.style.overflow = "hidden";
    const first = $("#modal-body input, #modal-body textarea, #modal-body select");
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
  }
  function closeModal() {
    $("#modal-wrap").hidden = true;
    $("#modal-body").innerHTML = "";
    document.body.style.overflow = "";
  }

  function modalConnect() {
    const cfg = window.FIREBASE_CONFIG;
    const live = backend.mode !== "local";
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
      <h3>AI 연동</h3>
      <p class="m-sub">수-비스(피클) · 클로드 · 뮤즈가 같은 사무실을 보게 만드는 설정이에요. 지금은 <b>로컬 데모 모드</b>로도 충분히 쓸 수 있고, Firebase 값만 채우면 자동으로 실시간 동기화로 바뀝니다.</p>
      ${conn}

      <div class="ai-list">
        <div class="ai-row">${avatar("pickle")}<div><div class="a-name">수-비스 (피클)</div>
          <div class="a-how">Pickle 앱에서 REST API 로 업무·메모를 올리거나, Firebase 에 직접 쓰면 채팅방에 그대로 나타나요.</div></div></div>
        <div class="ai-row">${avatar("muse")}<div><div class="a-name">뮤즈 (Muse)</div>
          <div class="a-how">뮤즈를 설치하면 생성한 콘텐츠를 같은 엔드포인트로 올릴 수 있어요. 부서는 <code>content</code>.</div></div></div>
        <div class="ai-row">${avatar("claude")}<div><div class="a-name">클로드 (Claude)</div>
          <div class="a-how">클로드코드 데스크탑/폰에서 Firebase Admin 키 또는 REST 로 직접 쓰기. 코드·배포 작업은 <code>finance</code>·전체.</div></div></div>
      </div>

      <p class="panel-sub-t">1 · Firebase 설정 넣기</p>
      <pre class="code-box"><button class="copy" type="button" data-action="copy" data-copy="cfg">복사</button><code>${esc(snippet)}</code></pre>

      <p class="panel-sub-t">2 · AI가 쓰는 방법 (예시 스키마)</p>
      <pre class="code-box"><button class="copy" type="button" data-action="copy" data-copy="rest">복사</button><code>${esc(rest)}</code></pre>
      <p class="m-sub" style="margin-top:8px">엔드포인트는 Firebase Functions 를 배포한 뒤 본인 주소로 바꿔 쓰면 됩니다. Firestore 문서는 <b>sootudio/office</b> 하나에 상태 전체가 들어가요.</p>

      <p class="panel-sub-t">3 · 보안 규칙 (시작용)</p>
      <pre class="code-box"><button class="copy" type="button" data-action="copy" data-copy="rules">복사</button><code>${esc(`match /sootudio/{doc} {
  allow read, write: if request.time < timestamp.date(2027, 1, 1);
}`)}</code></pre>

      <div class="modal-actions">
        <button class="btn btn-line" type="button" data-close="modal">닫기</button>
        <button class="btn btn-solid" type="button" data-action="copy" data-copy="cfg">설정 복사하기</button>
      </div>
      <textarea id="__cfg-store" hidden>${esc(snippet)}</textarea>
      <textarea id="__rest-store" hidden>${esc(rest)}</textarea>
    `);
    void cfg;
  }

  function modalTask(zoneDefault = "hanip") {
    const zoneOpts = Object.values(ZONES).map((z) =>
      `<option value="${z.id}" ${z.id === zoneDefault ? "selected" : ""}>${esc(z.name)}</option>`).join("");
    const ownerOpts = Object.values(ASSISTANTS).map((a) =>
      `<option value="${a.id}" ${a.id === "me" ? "selected" : ""}>${esc(a.short)}</option>`).join("");
    openModal(`
      <h3>업무 추가</h3>
      <p class="m-sub">부서와 담당을 고르면 보드에 바로 쌓여요.</p>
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
          <label for="f-note">메모 (선택)</label>
          <textarea id="f-note" name="note" placeholder="마감이나 참고할 점"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">취소</button>
          <button class="btn btn-solid" type="submit">추가하기</button>
        </div>
      </form>
    `);
    $("#form-task").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const title = f.title.value.trim();
      if (!title) return;
      state.tasks.unshift({
        id: uid("t"), title, zone: f.zone.value, owner: f.owner.value,
        done: false, at: new Date().toISOString(),
        note: f.note.value.trim()
      });
      persist();
      closeModal();
      render();
      toast("업무를 추가했어요");
    });
  }

  function modalMemo(zoneDefault = "hanip") {
    const zoneOpts = Object.values(ZONES).map((z) =>
      `<option value="${z.id}" ${z.id === zoneDefault ? "selected" : ""}>${esc(z.name)}</option>`).join("");
    openModal(`
      <h3>새 메모</h3>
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
          <button class="btn btn-solid" type="submit">남기기</button>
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
    if (id === "__invite") {
      openModal(`
        <h3>새 AI 들이기</h3>
        <p class="m-sub">자리는 비워뒀어요. 뮤즈를 설치하면 콘텐츠팀 두 번째 자리로 바로 들어옵니다.</p>
        <div class="ai-list">
          <div class="ai-row"><span class="avatar muse" aria-hidden="true">M<span class="st"></span></span>
            <div><div class="a-name">뮤즈 (Muse)</div><div class="a-how">설치 후 AI 연동에서 REST 엔드포인트만 넣으면 자동으로 등록돼요.</div></div></div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-line" type="button" data-close="modal">닫기</button>
          <button class="btn btn-solid" type="button" data-action="connect">AI 연동 설정 보기</button>
        </div>`);
      return;
    }
    const a = assistantOf(id);
    const mine = state.tasks.filter((t) => t.owner === id);
    const st = id === "me" ? "근무 중" : (isWorking(id) ? "일하는 중" : "대기 중");
    openModal(`
      <h3>${esc(a.name)}</h3>
      <p class="m-sub">${esc(a.role)} · ${esc(st)} · ${esc(ZONES[a.zone].name)}</p>
      <div class="conn local">
        ${avatar(id)}
        <div class="c-body">
          <div class="c-t">지금 하는 일</div>
          <div class="c-d">${esc(id === "me" ? "오늘 오후: 숨고 견적 확인 · 평촌 매물 3건 비교" : (taskOf(id) || "지시 대기 중"))}</div>
        </div>
      </div>
      <p class="panel-sub-t">맡은 업무 · ${mine.filter((t) => !t.done).length}건 진행 중</p>
      <div class="task-group">
        ${mine.length ? mine.map(taskHTML).join("") : '<p class="empty-note">배정된 업무가 없어요.</p>'}
      </div>
      <div class="modal-actions">
        ${id === "me" ? "" : `<button class="btn btn-ghost" type="button" data-action="toggle-status" data-id="${id}">${isWorking(id) ? "대기로 바꾸기" : "일 시작하기"}</button>`}
        <button class="btn btn-line" type="button" data-close="modal">닫기</button>
        <button class="btn btn-pink" type="button" data-action="add-task" data-zone="${a.zone}">+ 업무 추가</button>
      </div>
    `);
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  document.addEventListener("click", (e) => {
    const closer = e.target.closest("[data-close='modal']");
    if (closer) { closeModal(); return; }

    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;

    if (act === "go") { go(el.dataset.tab); return; }

    if (act === "toggle-status") {
      const id = el.dataset.id;
      if (!state.assistants[id]) return;
      state.assistants[id].status = isWorking(id) ? "idle" : "working";
      persist(); render();
      if ($("#modal-wrap").hidden === false) modalDesk(id);
      toast(`${ASSISTANTS[id].name} · ${isWorking(id) ? "일하는 중" : "대기 중"}`);
      return;
    }

    if (act === "toggle-task") {
      const t = state.tasks.find((x) => x.id === el.dataset.id);
      if (!t) {
        const el2 = el.closest("[data-task]");
        if (el2) {
          const t2 = state.tasks.find((x) => x.id === el2.dataset.task);
          if (t2) { t2.done = !t2.done; persist(); render(); }
        }
        return;
      }
      t.done = !t.done;
      persist(); render();
      if (t.done) toast("완료! 🌸");
      return;
    }

    if (act === "del-task") {
      state.tasks = state.tasks.filter((t) => t.id !== el.dataset.id);
      persist(); render(); toast("업무를 지웠어요");
      return;
    }

    if (act === "del-memo") {
      state.memos = state.memos.filter((m) => m.id !== el.dataset.id);
      persist(); render(); toast("메모를 지웠어요");
      return;
    }

    if (act === "open-desk") { modalDesk(el.dataset.id); return; }
    if (act === "add-task") { modalTask(el.dataset.zone || "hanip"); return; }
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

  /* ── 시계 ─────────────────────────────────────────────── */
  function tickClock() {
    const el = $("#hero-clock");
    if (!el) return;
    const now = new Date();
    const day = ["일", "월", "화", "수", "목", "금", "토"][now.getDay()];
    const t = now.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
    el.textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 (${day}) · ${t} · 서울`;
  }
  tickClock();
  setInterval(tickClock, 20000);

  /* ── Firebase 어댑터 ──────────────────────────────────── */
  function normalize(data) {
    const base = seed();
    return {
      version: 1,
      assistants: Object.assign({}, base.assistants, data.assistants || {}),
      tasks: Array.isArray(data.tasks) ? data.tasks : base.tasks,
      memos: Array.isArray(data.memos) ? data.memos : base.memos,
      messages: Array.isArray(data.messages) ? data.messages : base.messages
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
