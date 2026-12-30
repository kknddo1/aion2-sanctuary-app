(() => {
  "use strict";

  const STORAGE_KEY = "aion2_sanctuary_app_v1";
  const LEGACY_KEY = "aion2_sanctuary_v2";
  const GEMINI_KEY_STORAGE = "aion2_sanctuary_gemini_key";
  const GEMINI_MODEL_STORAGE = "aion2_sanctuary_gemini_model";
  const ALLOWED_MODELS = ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-4-argon"];

  const JOBS = [
    { name: "수호성", role: "tank", subTank: 1, healType: 9 },
    { name: "검성",   role: "dps",  subTank: 2, healType: 9 },
    { name: "권성",   role: "dps",  subTank: 3, healType: 9 },
    { name: "살성",   role: "dps",  subTank: 4, healType: 9 },
    { name: "궁성",   role: "dps",  subTank: 9, healType: 9 },
    { name: "마도성", role: "dps",  subTank: 9, healType: 9 },
    { name: "정령성", role: "dps",  subTank: 9, healType: 9 },
    { name: "치유성", role: "heal", subTank: 9, healType: 1 },
    { name: "호법성", role: "heal", subTank: 9, healType: 2 }
  ];

  const SANCTUARY_PRESETS = {
    muspel: {
      name: "무스펠",
      emoji: "🔥",
      minCp: 3200,
      accent: "#f97316",
      accentSoft: "rgba(249,115,22,0.18)"
    },
    bitan: {
      name: "비탄의 설원",
      emoji: "❄️",
      minCp: 3500,
      accent: "#38bdf8",
      accentSoft: "rgba(56,189,248,0.18)"
    }
  };

  const SLOT_LABELS_P1 = ["메인탱(수호)", "서폿(치유)", "서폿/시너지", "딜러", "딜러"];
  const SLOT_LABELS_P2 = ["리드(근딜/탱)", "서폿(치유)", "서폿/시너지", "딜러", "딜러"];

  const SAMPLE_MEMBERS = [
    { chars: [{ name: "강철방패[티아]", job: "수호성", cp: 3580 }, { name: "방패치유[티아]", job: "치유성", cp: 3250 }, { name: "방패마도[티아]", job: "마도성", cp: 3120 }] },
    { chars: [{ name: "흑염검객[티아]", job: "검성", cp: 3520 }, { name: "흑염수호[티아]", job: "수호성", cp: 3290 }, { name: "흑염궁성[티아]", job: "궁성", cp: 3150 }] },
    { chars: [{ name: "백의성녀[이스]", job: "치유성", cp: 3490 }, { name: "성녀살성[이스]", job: "살성", cp: 3210 }, { name: "성녀호법[이스]", job: "호법성", cp: 3100 }] },
    { chars: [{ name: "천둥진언[티아]", job: "호법성", cp: 3450 }, { name: "진언검성[티아]", job: "검성", cp: 3240 }, { name: "진언정령[티아]", job: "정령성", cp: 3090 }] },
    { chars: [{ name: "그림자칼[이스]", job: "살성", cp: 3540 }, { name: "그림자치유[이스]", job: "치유성", cp: 3220 }, { name: "그림자권성[이스]", job: "권성", cp: 3140 }] },
    { chars: [{ name: "파천권왕[티아]", job: "권성", cp: 3470 }, { name: "권왕수호[티아]", job: "수호성", cp: 3260 }, { name: "권왕궁성[티아]", job: "궁성", cp: 3080 }] },
    { chars: [{ name: "은빛화살[이스]", job: "궁성", cp: 3510 }, { name: "화살호법[이스]", job: "호법성", cp: 3190 }, { name: "화살살성[이스]", job: "살성", cp: 3110 }] },
    { chars: [{ name: "별빛마도[티아]", job: "마도성", cp: 3560 }, { name: "마도검성[티아]", job: "검성", cp: 3230 }, { name: "마도치유[티아]", job: "치유성", cp: 3130 }] },
    { chars: [{ name: "대지정령[이스]", job: "정령성", cp: 3440 }, { name: "정령마도[이스]", job: "마도성", cp: 3200 }, { name: "", job: "검성", cp: 3000 }] },
    { chars: [{ name: "성역수호자[티아]", job: "수호성", cp: 3490 }, { name: "수호자궁성[티아]", job: "궁성", cp: 3180 }, { name: "수호자호법[티아]", job: "호법성", cp: 3070 }] }
  ];

  const BULK_EXAMPLE = [
    "홍길동[티아] / 수호성 / 3,520 (본캐)",
    "길동치유[티아] / 치유성 / 3150 (부캐1)",
    "길동마도[티아] / 마도성 / 3020 (부캐2)",
    "",
    "김철수[이스] / 검성 / 3480 (본캐)",
    "철수호법[이스] / 호법성 / 3100 (부캐1)",
    "철수궁성[이스] / 궁성 / 3060 (부캐2)",
    "",
    "박영희[티아] / 치유성 / 3510 (본캐)",
    "영희살성[티아] / 살성 / 3210 (부캐1)",
    "영희수호[티아] / 수호성 / 3180 (부캐2)"
  ].join("\n");

  let state = {
    sanctuary: "muspel",
    minAvgCp: 3200,
    subCount: 2,
    rotationMode: "tier",
    partyStrategy: "balance",
    discordCodeBlock: false,
    members: []
  };

  let generatedRounds = [];
  let undoStack = [];
  let selectedSlot = null; // { roundIdx, partyKey, slotIdx }
  let dragSource = null;
  let memberSearchQuery = "";
  let deferredInstallPrompt = null;
  let toastTimer = null;
  let ocrImages = []; // [{ id, name, previewUrl, base64, mimeType }]
  let ocrRows = [];   // [{ id, checked, group, slotIndex, name, job, cp }]
  let isOcrRunning = false;

  // 유틸
  const $ = (id) => document.getElementById(id);

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getJobMeta(jobName) {
    return JOBS.find((j) => j.name === jobName) || { name: jobName, role: "dps", subTank: 9, healType: 9 };
  }

  function splitNameAndServer(rawName) {
    const trimmed = String(rawName || "").trim();
    const match = trimmed.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
    if (match) {
      return { base: match[1].trim() || trimmed, server: match[2].trim() };
    }
    return { base: trimmed, server: "" };
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString("ko-KR");
  }

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        fallbackCopy(text);
      }
      showToast(okMsg);
    } catch (_) {
      try {
        fallbackCopy(text);
        showToast(okMsg);
      } catch (err) {
        showToast("복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.");
      }
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (!ok) throw new Error("execCommand copy failed");
  }

  // 저장 / 불러오기
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // storage quota fallback ignored
    }
  }

  function normalizeState(raw) {
    const sanctuary = SANCTUARY_PRESETS[raw?.sanctuary] ? raw.sanctuary : "muspel";
    const subCount = Math.min(3, Math.max(0, Number(raw?.subCount ?? 2)));
    const members = Array.isArray(raw?.members)
      ? raw.members.map((m) => {
          const chars = Array.isArray(m.chars) ? m.chars : [];
          const padded = [];
          for (let i = 0; i <= subCount; i++) {
            const c = chars[i] || {};
            const validJob = JOBS.some((j) => j.name === c.job) ? c.job : (i === 0 ? "수호성" : "검성");
            padded.push({
              name: String(c.name || ""),
              job: validJob,
              cp: Number(c.cp) || 0
            });
          }
          return { id: m.id || makeId(), chars: padded };
        })
      : [];

    // 구버전(stackMains) 마이그레이션
    let rotationMode = raw?.rotationMode;
    let partyStrategy = raw?.partyStrategy;
    if (!rotationMode && typeof raw?.stackMains === "boolean") {
      rotationMode = raw.stackMains ? "tier" : "spread";
    }
    if (!partyStrategy && typeof raw?.stackMains === "boolean") {
      partyStrategy = raw.stackMains ? "stack1" : "balance";
    }

    return {
      sanctuary,
      minAvgCp: Number(raw?.minAvgCp) || SANCTUARY_PRESETS[sanctuary].minCp,
      subCount,
      rotationMode: rotationMode === "spread" ? "spread" : "tier",
      partyStrategy: partyStrategy === "stack1" ? "stack1" : "balance",
      discordCodeBlock: Boolean(raw?.discordCodeBlock),
      members
    };
  }

  function loadInitialState() {
    let raw = null;
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (saved) raw = JSON.parse(saved);
    } catch (_) {}

    if (raw && Array.isArray(raw.members) && raw.members.length > 0) {
      state = normalizeState(raw);
    } else {
      loadSampleData(false);
    }
    syncUI();
  }

  // UI 동기화
  function syncUI() {
    const preset = SANCTUARY_PRESETS[state.sanctuary];
    document.body.setAttribute("data-sanctuary", state.sanctuary);
    $("headerSanctuaryBadge").textContent = `${preset.name} · ${formatNumber(state.minAvgCp)}+`;

    document.querySelectorAll(".preset-card").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sanctuary === state.sanctuary);
    });

    $("minAvgCp").value = state.minAvgCp;
    $("subCount").value = String(state.subCount);
    $("rotationMode").value = state.rotationMode;
    $("partyStrategy").value = state.partyStrategy;
    $("discordCodeBlock").checked = state.discordCodeBlock;

    renderMembers();
    renderRosterStats();
    updateMobileBadges();
  }

  function updateMobileBadges() {
    $("memberCount").textContent = state.members.length;
    $("mobileMemberCount").textContent = state.members.length;
    $("mobileRoundCount").textContent = generatedRounds.length;
  }

  function renderRosterStats() {
    let totalChars = 0;
    let tanks = 0;
    let heals = 0;
    let dps = 0;
    let cpSum = 0;

    state.members.forEach((m) => {
      m.chars.forEach((c) => {
        if (!c || !c.name.trim()) return;
        totalChars += 1;
        cpSum += Number(c.cp) || 0;
        const meta = getJobMeta(c.job);
        if (meta.role === "tank") tanks += 1;
        else if (meta.role === "heal") heals += 1;
        else dps += 1;
      });
    });

    const avgCp = totalChars > 0 ? Math.round(cpSum / totalChars) : 0;
    $("rosterStats").innerHTML = `
      <span class="stat-chip">총 캐릭터 ${totalChars}</span>
      <span class="stat-chip tank">탱 ${tanks}</span>
      <span class="stat-chip heal">서폿 ${heals}</span>
      <span class="stat-chip dps">딜 ${dps}</span>
      <span class="stat-chip">평균 ${formatNumber(avgCp)}</span>
    `;
  }

  function renderMembers() {
    const list = $("memberList");
    const q = memberSearchQuery.trim().toLowerCase();
    const visibleItems = state.members
      .map((m, idx) => ({ m, idx }))
      .filter(({ m }) => {
        if (!q) return true;
        return m.chars.some(
          (c) =>
            (c.name && c.name.toLowerCase().includes(q)) ||
            (c.job && c.job.toLowerCase().includes(q))
        );
      });

    if (visibleItems.length === 0) {
      list.innerHTML = `
        <div style="text-align:center; padding:28px 12px; color:var(--muted); font-size:0.83rem;">
          ${q ? "검색 조건에 맞는 참가자가 없습니다." : "등록된 참가자가 없습니다. 상단의 '+ 참가자' 또는 '샘플 10인'을 눌러주세요."}
        </div>
      `;
      updateMobileBadges();
      return;
    }

    list.innerHTML = visibleItems
      .map(({ m, idx }) => {
        const mainInfo = splitNameAndServer(m.chars[0]?.name || "");
        const rowsHtml = [];
        for (let cIdx = 0; cIdx <= state.subCount; cIdx++) {
          const ch = m.chars[cIdx] || { name: "", job: "검성", cp: 3000 };
          const isMain = cIdx === 0;
          const options = JOBS.map(
            (j) => `<option value="${j.name}" ${ch.job === j.name ? "selected" : ""}>${j.name}</option>`
          ).join("");

          rowsHtml.push(`
            <div class="char-row">
              <span class="char-tag ${isMain ? "main" : ""}">${isMain ? "본캐" : "부캐" + cIdx}</span>
              <input type="text" data-action="char-name" data-midx="${idx}" data-cidx="${cIdx}"
                placeholder="닉네임[서버]" value="${escapeHtml(ch.name)}" />
              <select data-action="char-job" data-midx="${idx}" data-cidx="${cIdx}">${options}</select>
              <input type="number" data-action="char-cp" data-midx="${idx}" data-cidx="${cIdx}"
                placeholder="전투력" step="10" min="0" value="${ch.cp || ""}" />
            </div>
          `);
        }

        return `
          <div class="member-card" data-member-idx="${idx}">
            <div class="member-head">
              <div class="member-index">
                <span>참가자 #${idx + 1}</span>
                ${mainInfo.server ? `<span class="member-server-preview">${escapeHtml(mainInfo.server)}</span>` : ""}
              </div>
              <div class="member-tools">
                <button type="button" class="icon-btn" data-action="move-up" data-midx="${idx}" title="위로 이동" ${idx === 0 ? "disabled" : ""}>▲</button>
                <button type="button" class="icon-btn" data-action="move-down" data-midx="${idx}" title="아래로 이동" ${idx === state.members.length - 1 ? "disabled" : ""}>▼</button>
                <button type="button" class="icon-btn" data-action="duplicate" data-midx="${idx}" title="참가자 복제">⧉</button>
                <button type="button" class="icon-btn del" data-action="remove" data-midx="${idx}" title="삭제">✕</button>
              </div>
            </div>
            ${rowsHtml.join("")}
          </div>
        `;
      })
      .join("");

    updateMobileBadges();
  }

  // 참가자 조작
  function addMember() {
    const chars = [];
    for (let i = 0; i <= state.subCount; i++) {
      chars.push({
        name: "",
        job: i === 0 ? "수호성" : "검성",
        cp: i === 0 ? 3400 : 3050
      });
    }
    state.members.push({ id: makeId(), chars });
    saveState();
    renderMembers();
    renderRosterStats();
    const list = $("memberList");
    list.scrollTop = list.scrollHeight;
  }

  function changeSubCount(newSub) {
    state.subCount = newSub;
    state.members.forEach((m) => {
      while (m.chars.length < newSub + 1) {
        m.chars.push({ name: "", job: "검성", cp: 3000 });
      }
      if (m.chars.length > newSub + 1) {
        m.chars = m.chars.slice(0, newSub + 1);
      }
    });
    saveState();
    renderMembers();
    renderRosterStats();
  }

  function loadSampleData(withToast = true) {
    state.subCount = 2;
    state.members = SAMPLE_MEMBERS.map((m) => ({
      id: makeId(),
      chars: deepClone(m.chars)
    }));
    saveState();
    syncUI();
    if (withToast) {
      showToast("10인 본부 샘플 데이터가 입력되었습니다.");
    }
  }

  // 배정 엔진
  function generateTeams() {
    saveState();
    const activeMembers = state.members.filter((m) =>
      m.chars.some((c) => c && c.name && c.name.trim() !== "")
    );

    if (activeMembers.length === 0) {
      showToast("최소 1명 이상의 참가자 닉네임을 입력해 주세요.");
      return;
    }

    const totalRounds = state.subCount + 1;
    const rounds = [];
    const preset = SANCTUARY_PRESETS[state.sanctuary];

    for (let r = 0; r < totalRounds; r++) {
      const pool = [];
      activeMembers.forEach((m, mIdx) => {
        const charIdx =
          state.rotationMode === "tier"
            ? r
            : (r + (mIdx % totalRounds)) % totalRounds;

        const ch = m.chars[charIdx];
        if (ch && ch.name && ch.name.trim() !== "") {
          const meta = getJobMeta(ch.job);
          pool.push({
            id: `${m.id}_${charIdx}`,
            ownerIdx: mIdx,
            isMain: charIdx === 0,
            charLabel: charIdx === 0 ? "본캐" : `부캐${charIdx}`,
            name: ch.name.trim(),
            job: ch.job,
            cp: Number(ch.cp) || 0,
            role: meta.role,
            subTank: meta.subTank,
            healType: meta.healType,
            isEmpty: false
          });
        }
      });

      const { party1, party2 } = buildTwoParties(pool, state.partyStrategy);
      rounds.push({
        roundNum: r + 1,
        sanctuaryKey: state.sanctuary,
        sanctuaryName: preset.name,
        party1,
        party2
      });
    }

    generatedRounds = rounds;
    undoStack = [];
    selectedSlot = null;
    updateUndoButton();
    renderResults();
    updateMobileBadges();

    // 모바일에서는 결과 탭으로 자동 전환
    if (window.innerWidth <= 1120) {
      switchMobileTab("result");
    }
    showToast(`${totalRounds}개 회차 본부 조합이 생성되었습니다!`);
  }

  function buildTwoParties(pool, strategy) {
    const stack1 = strategy === "stack1";
    const p1 = new Array(5).fill(null);
    const p2 = new Array(5).fill(null);
    const used = new Set();

    const compare = (a, b) => {
      if (stack1 && a.isMain !== b.isMain) return a.isMain ? -1 : 1;
      return b.cp - a.cp;
    };

    const pick = (candidates) => {
      if (candidates.length === 0) return null;
      candidates.sort(compare);
      const chosen = candidates[0];
      used.add(chosen);
      return chosen;
    };

    // 1) 1파티 1번 (메인탱): 수호성 -> 검성 -> 권성
    let p1Tank = pick(pool.filter((c) => !used.has(c) && c.job === "수호성"));
    if (!p1Tank) {
      p1Tank = pick(pool.filter((c) => !used.has(c) && (c.job === "검성" || c.job === "권성")));
    }
    p1[0] = p1Tank;

    // 2) 2파티 1번 (리드/서브탱): 수호성 -> 검성 -> 권성 -> 살성
    let p2Lead = pick(pool.filter((c) => !used.has(c) && c.job === "수호성"));
    if (!p2Lead) {
      const leadCands = pool.filter(
        (c) => !used.has(c) && ["검성", "권성", "살성"].includes(c.job)
      );
      leadCands.sort((a, b) => {
        if (stack1 && a.isMain !== b.isMain) return a.isMain ? -1 : 1;
        if (a.subTank !== b.subTank) return a.subTank - b.subTank;
        return b.cp - a.cp;
      });
      if (leadCands.length > 0) {
        p2Lead = leadCands[0];
        used.add(p2Lead);
      }
    }
    p2[0] = p2Lead;

    // 3) 2·3번 슬롯: 치유성 · 호법성 양 파티 교차 분산
    const chiyu = pool.filter((c) => !used.has(c) && c.job === "치유성").sort(compare);
    const hobeop = pool.filter((c) => !used.has(c) && c.job === "호법성").sort(compare);

    if (chiyu[0]) { p1[1] = chiyu[0]; used.add(chiyu[0]); }
    if (chiyu[1]) { p2[1] = chiyu[1]; used.add(chiyu[1]); }

    if (hobeop[0]) {
      if (!p1[1]) p1[1] = hobeop[0];
      else p1[2] = hobeop[0];
      used.add(hobeop[0]);
    }
    if (hobeop[1]) {
      if (!p2[1]) p2[1] = hobeop[1];
      else p2[2] = hobeop[1];
      used.add(hobeop[1]);
    }

    // 잔여 서폿 배치 (서폿 슬롯 우선 -> 딜러 슬롯)
    const extraSupports = pool
      .filter((c) => !used.has(c) && c.role === "heal")
      .sort(compare);
    extraSupports.forEach((h) => {
      if (fillPreferred(p1, h, [1, 2, 3, 4, 0])) used.add(h);
      else if (fillPreferred(p2, h, [1, 2, 3, 4, 0])) used.add(h);
    });

    // 4) 나머지 인원 (딜러 우선 4·5번 -> 3번 -> 빈자리)
    const rest = pool.filter((c) => !used.has(c)).sort(compare);
    const dpsSlotOrder = [3, 4, 2, 1, 0];

    if (stack1) {
      rest.forEach((c) => {
        if (!fillPreferred(p1, c, dpsSlotOrder)) {
          fillPreferred(p2, c, dpsSlotOrder);
        }
      });
    } else {
      rest.forEach((c) => {
        const count1 = p1.filter(Boolean).length;
        const count2 = p2.filter(Boolean).length;
        if (count1 >= 5) { fillPreferred(p2, c, dpsSlotOrder); return; }
        if (count2 >= 5) { fillPreferred(p1, c, dpsSlotOrder); return; }
        const sum1 = p1.reduce((acc, cur) => acc + (cur ? cur.cp : 0), 0);
        const sum2 = p2.reduce((acc, cur) => acc + (cur ? cur.cp : 0), 0);
        if (sum1 <= sum2) fillPreferred(p1, c, dpsSlotOrder);
        else fillPreferred(p2, c, dpsSlotOrder);
      });
    }

    // 5) 빈 슬롯 외부인원 표기
    for (let i = 0; i < 5; i++) {
      if (!p1[i]) p1[i] = createEmptySlot(SLOT_LABELS_P1[i]);
      if (!p2[i]) p2[i] = createEmptySlot(SLOT_LABELS_P2[i]);
    }

    return { party1: p1, party2: p2 };
  }

  function fillPreferred(arr, item, order) {
    for (const idx of order) {
      if (arr[idx] === null) {
        arr[idx] = item;
        return true;
      }
    }
    return false;
  }

  function createEmptySlot(label) {
    return {
      id: `empty_${makeId()}`,
      isEmpty: true,
      name: `외부인원 (${label})`,
      job: "-",
      cp: 0,
      role: "dps",
      charLabel: ""
    };
  }

  // 계산 & 포맷
  function calcAvgCp(party) {
    const valid = party.filter((p) => !p.isEmpty && p.cp > 0);
    if (valid.length === 0) return 0;
    return Math.round(valid.reduce((acc, cur) => acc + cur.cp, 0) / valid.length);
  }

  function countRoles(party) {
    let tank = 0;
    let heal = 0;
    let dps = 0;
    party.forEach((p) => {
      if (p.isEmpty) return;
      if (p.role === "tank") tank += 1;
      else if (p.role === "heal") heal += 1;
      else dps += 1;
    });
    return { tank, heal, dps };
  }

  function formatRoundText(round, wrapCodeBlock = false) {
    const avg1 = calcAvgCp(round.party1);
    const avg2 = calcAvgCp(round.party2);
    const fmt = (s, i) =>
      s.isEmpty
        ? `${i + 1}. ${s.name}`
        : `${i + 1}. ${s.name} (${s.job}/${s.cp}/${s.charLabel})`;

    const body = [
      `[${round.roundNum}회차 - ${round.sanctuaryName}]`,
      `▶ 1파티 (평균 ${formatNumber(avg1)})`,
      ...round.party1.map(fmt),
      `▶ 2파티 (평균 ${formatNumber(avg2)})`,
      ...round.party2.map(fmt)
    ].join("\n");

    return wrapCodeBlock ? "```\n" + body + "\n```" : body;
  }

  // 결과 렌더링
  function renderResults() {
    const area = $("resultArea");
    const strip = $("summaryStrip");
    const hint = $("swapHint");

    if (generatedRounds.length === 0) {
      strip.innerHTML = "";
      hint.classList.add("hidden");
      area.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🛡️</div>
          <h3>아직 생성된 조합이 없습니다</h3>
          <p>좌측에서 참가자를 등록하거나 <strong>🧪 샘플 10인</strong>을 채운 뒤<br />상단의 <strong>⚡ 조합 생성</strong> 버튼을 눌러주세요.</p>
        </div>
      `;
      return;
    }

    // 요약 통계 계산
    let totalValid = 0;
    let totalCpSum = 0;
    let totalEmpty = 0;
    let belowCutCount = 0;

    generatedRounds.forEach((r) => {
      [r.party1, r.party2].forEach((party) => {
        const avg = calcAvgCp(party);
        if (avg > 0 && avg < state.minAvgCp) belowCutCount += 1;
        party.forEach((s) => {
          if (s.isEmpty) totalEmpty += 1;
          else {
            totalValid += 1;
            totalCpSum += Number(s.cp) || 0;
          }
        });
      });
    });

    const overallAvg = totalValid > 0 ? Math.round(totalCpSum / totalValid) : 0;

    strip.innerHTML = `
      <div class="summary-box">
        <div class="summary-label">총 진행 회차</div>
        <div class="summary-value">${generatedRounds.length}회차</div>
      </div>
      <div class="summary-box">
        <div class="summary-label">전체 평균 전투력</div>
        <div class="summary-value">${formatNumber(overallAvg)}</div>
      </div>
      <div class="summary-box">
        <div class="summary-label">외부인원 필요</div>
        <div class="summary-value ${totalEmpty > 0 ? "warn" : "ok"}">${totalEmpty}슬롯</div>
      </div>
      <div class="summary-box">
        <div class="summary-label">전투력 컷 미달 파티</div>
        <div class="summary-value ${belowCutCount > 0 ? "danger" : "ok"}">${belowCutCount}개</div>
      </div>
    `;

    hint.classList.remove("hidden");
    updateSwapSelectedLabel();

    area.innerHTML = generatedRounds
      .map((round, rIdx) => {
        const avg1 = calcAvgCp(round.party1);
        const avg2 = calcAvgCp(round.party2);
        const low1 = avg1 > 0 && avg1 < state.minAvgCp;
        const low2 = avg2 > 0 && avg2 < state.minAvgCp;
        const preview = formatRoundText(round, state.discordCodeBlock);
        const filled = [...round.party1, ...round.party2].filter((s) => !s.isEmpty).length;

        return `
          <article class="round-card">
            <div class="round-header">
              <div class="round-title-wrap">
                <span class="round-title">⚔️ ${round.roundNum}회차 — ${escapeHtml(round.sanctuaryName)}</span>
                <span class="round-meta">참가 ${filled}/10명</span>
              </div>
              <div class="round-actions">
                <button type="button" class="btn small" data-action="export-png" data-ridx="${rIdx}">🖼️ 이미지 저장</button>
                <button type="button" class="btn small" data-action="copy-round" data-ridx="${rIdx}">📋 복사</button>
              </div>
            </div>
            <div class="parties-grid">
              ${renderPartyBox(rIdx, "party1", "1파티 (본대/메인탱)", round.party1, avg1, low1)}
              ${renderPartyBox(rIdx, "party2", "2파티 (별동/리드)", round.party2, avg2, low2)}
            </div>
            <details class="preview-details">
              <summary>복사 텍스트 미리보기</summary>
              <div class="copy-preview">${escapeHtml(preview)}</div>
            </details>
          </article>
        `;
      })
      .join("");
  }

  function renderPartyBox(roundIdx, partyKey, title, party, avg, isLow) {
    const roles = countRoles(party);
    const items = party
      .map((s, sIdx) => {
        const isSelected =
          selectedSlot &&
          selectedSlot.roundIdx === roundIdx &&
          selectedSlot.partyKey === partyKey &&
          selectedSlot.slotIdx === sIdx;

        if (s.isEmpty) {
          return `
            <li class="slot-item empty-merc ${isSelected ? "selected" : ""}"
              draggable="true"
              data-ridx="${roundIdx}" data-party="${partyKey}" data-sidx="${sIdx}">
              <div class="slot-left">
                <span class="slot-num">${sIdx + 1}</span>
                <span class="slot-name">${escapeHtml(s.name)}</span>
              </div>
              <div class="slot-right">
                <span class="merc-badge">구인 필요</span>
              </div>
            </li>
          `;
        }

        const parsed = splitNameAndServer(s.name);
        return `
          <li class="slot-item role-${s.role} ${isSelected ? "selected" : ""}"
            draggable="true"
            data-ridx="${roundIdx}" data-party="${partyKey}" data-sidx="${sIdx}">
            <div class="slot-left">
              <span class="slot-num">${sIdx + 1}</span>
              <span class="slot-name">${escapeHtml(parsed.base)}</span>
              ${parsed.server ? `<span class="server-tag">${escapeHtml(parsed.server)}</span>` : ""}
              <span class="job-tag ${s.role}">${escapeHtml(s.job)}</span>
              <span class="pill ${s.isMain ? "main" : "sub"}">${escapeHtml(s.charLabel)}</span>
            </div>
            <div class="slot-right">
              <span class="slot-cp">${formatNumber(s.cp)}</span>
            </div>
          </li>
        `;
      })
      .join("");

    return `
      <div class="party-box">
        <div class="party-head">
          <span class="party-title">${title}</span>
          <span class="avg-badge ${isLow ? "low" : ""}">
            평균 ${formatNumber(avg)} ${isLow ? `(컷 ${formatNumber(state.minAvgCp)} 미달)` : "✓"}
          </span>
        </div>
        <div class="party-comp">
          <span>탱 ${roles.tank}</span> · <span>서폿 ${roles.heal}</span> · <span>딜 ${roles.dps}</span>
        </div>
        <ul class="slot-list">${items}</ul>
      </div>
    `;
  }

  function updateSwapSelectedLabel() {
    const label = $("swapSelectedLabel");
    if (!selectedSlot) {
      label.textContent = "";
      return;
    }
    const { roundIdx, partyKey, slotIdx } = selectedSlot;
    const slot = generatedRounds[roundIdx]?.[partyKey]?.[slotIdx];
    if (!slot) {
      label.textContent = "";
      return;
    }
    const partyLabel = partyKey === "party1" ? "1파티" : "2파티";
    label.textContent = `선택됨: ${roundIdx + 1}회차 ${partyLabel} ${slotIdx + 1}번 (${slot.name}) — 바꿀 슬롯을 클릭하세요`;
  }

  function swapSlots(src, dst) {
    if (src.roundIdx !== dst.roundIdx) {
      showToast("같은 회차 안의 슬롯끼리만 교체할 수 있습니다.");
      return;
    }
    if (src.partyKey === dst.partyKey && src.slotIdx === dst.slotIdx) {
      return;
    }

    undoStack.push(deepClone(generatedRounds));
    if (undoStack.length > 25) undoStack.shift();

    const round = generatedRounds[src.roundIdx];
    const tmp = round[src.partyKey][src.slotIdx];
    round[src.partyKey][src.slotIdx] = round[dst.partyKey][dst.slotIdx];
    round[dst.partyKey][dst.slotIdx] = tmp;

    selectedSlot = null;
    updateUndoButton();
    renderResults();
    showToast("슬롯 자리를 교체했습니다. 평균 전투력이 재계산되었습니다.");
  }

  function undoSwap() {
    if (undoStack.length === 0) return;
    generatedRounds = undoStack.pop();
    selectedSlot = null;
    updateUndoButton();
    renderResults();
    showToast("이전 배정 상태로 되돌렸습니다.");
  }

  function updateUndoButton() {
    $("undoSwapBtn").disabled = undoStack.length === 0;
  }

  // PNG 파티표 생성 (순수 Canvas API)
  function exportRoundAsPng(roundIdx) {
    const round = generatedRounds[roundIdx];
    if (!round) return;

    const preset = SANCTUARY_PRESETS[round.sanctuaryKey] || SANCTUARY_PRESETS[state.sanctuary];
    const width = 1120;
    const height = 560;
    const scale = 2;

    const canvas = $("exportCanvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // 배경
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#0d1320");
    bgGrad.addColorStop(1, "#131c2e");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 상단 포인트 바
    ctx.fillStyle = preset.accent;
    ctx.fillRect(0, 0, width, 6);

    // 외곽선
    ctx.strokeStyle = "#2b3650";
    ctx.lineWidth = 2;
    roundRect(ctx, 18, 18, width - 36, height - 36, 16);
    ctx.stroke();

    // 헤더
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "800 30px 'Pretendard', 'Malgun Gothic', sans-serif";
    ctx.fillText(`아이온2 성역 본부 · ${round.roundNum}회차 (${round.sanctuaryName})`, 46, 74);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 16px 'Pretendard', 'Malgun Gothic', sans-serif";
    ctx.fillText(`기준 컷 ${formatNumber(state.minAvgCp)} · 10인 포스 자동배정표`, 46, 102);

    const avg1 = calcAvgCp(round.party1);
    const avg2 = calcAvgCp(round.party2);

    drawPartyColumn(ctx, 46, 130, 500, 380, "1파티 (본대 / 메인탱)", round.party1, avg1, preset);
    drawPartyColumn(ctx, 574, 130, 500, 380, "2파티 (별동 / 리드)", round.party2, avg2, preset);

    // 푸터
    ctx.fillStyle = "#64748b";
    ctx.font = "500 13px 'Pretendard', 'Malgun Gothic', sans-serif";
    const nowStr = new Date().toLocaleString("ko-KR");
    ctx.fillText(`생성 시각: ${nowStr}`, 46, 532);

    const safeName = round.sanctuaryName.replace(/\s+/g, "_");
    const link = document.createElement("a");
    link.download = `아이온2_${safeName}_${round.roundNum}회차.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast(`${round.roundNum}회차 파티표 이미지(PNG)가 저장되었습니다.`);
  }

  function drawPartyColumn(ctx, x, y, w, h, title, party, avg, preset) {
    ctx.fillStyle = "#172033";
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = "#2d3955";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 20px 'Pretendard', 'Malgun Gothic', sans-serif";
    ctx.fillText(title, x + 22, y + 36);

    const isLow = avg > 0 && avg < state.minAvgCp;
    const avgText = `평균 ${formatNumber(avg)}${isLow ? " (미달)" : ""}`;
    ctx.font = "700 15px 'Pretendard', 'Malgun Gothic', sans-serif";
    const badgeW = ctx.measureText(avgText).width + 24;
    ctx.fillStyle = isLow ? "rgba(245,158,11,0.2)" : "rgba(16,185,129,0.2)";
    roundRect(ctx, x + w - badgeW - 18, y + 16, badgeW, 28, 7);
    ctx.fill();
    ctx.fillStyle = isLow ? "#fcd34d" : "#6ee7b7";
    ctx.fillText(avgText, x + w - badgeW - 6, y + 35);

    party.forEach((s, idx) => {
      const rowY = y + 60 + idx * 60;
      const rowH = 50;
      ctx.fillStyle = s.isEmpty ? "rgba(245,158,11,0.1)" : "#1f2a42";
      roundRect(ctx, x + 16, rowY, w - 32, rowH, 9);
      ctx.fill();

      // 좌측 역할 바
      const roleColor = s.isEmpty
        ? "#f59e0b"
        : s.role === "tank"
          ? "#38bdf8"
          : s.role === "heal"
            ? "#34d399"
            : "#fb7185";
      ctx.fillStyle = roleColor;
      ctx.fillRect(x + 16, rowY + 6, 4, rowH - 12);

      // 번호
      ctx.fillStyle = "#94a3b8";
      ctx.font = "800 15px 'Pretendard', 'Malgun Gothic', sans-serif";
      ctx.fillText(String(idx + 1), x + 32, rowY + 30);

      if (s.isEmpty) {
        ctx.fillStyle = "#fbbf24";
        ctx.font = "700 16px 'Pretendard', 'Malgun Gothic', sans-serif";
        ctx.fillText(s.name, x + 56, rowY + 30);
      } else {
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "700 17px 'Pretendard', 'Malgun Gothic', sans-serif";
        ctx.fillText(s.name, x + 56, rowY + 30, 208);

        ctx.fillStyle = roleColor;
        ctx.font = "700 14px 'Pretendard', 'Malgun Gothic', sans-serif";
        ctx.fillText(`${s.job} · ${s.charLabel}`, x + 274, rowY + 30, 118);

        ctx.fillStyle = "#e2e8f0";
        ctx.font = "800 16px 'Pretendard', 'Malgun Gothic', sans-serif";
        const cpStr = formatNumber(s.cp);
        const cpW = ctx.measureText(cpStr).width;
        ctx.fillText(cpStr, x + w - 30 - cpW, rowY + 30);
      }
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // JSON 백업 / 복원
  function exportJsonBackup() {
    const payload = {
      app: "aion2-sanctuary-app",
      version: 1,
      exportedAt: new Date().toISOString(),
      state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateTag = new Date().toISOString().slice(0, 10);
    link.download = `아이온2_성역본부_백업_${dateTag}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    showToast("백업 JSON 파일이 저장되었습니다.");
  }

  function importJsonBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const nextRaw = parsed?.state || parsed;
        if (!nextRaw || !Array.isArray(nextRaw.members)) {
          throw new Error("invalid format");
        }
        state = normalizeState(nextRaw);
        generatedRounds = [];
        undoStack = [];
        selectedSlot = null;
        saveState();
        syncUI();
        renderResults();
        showToast(`${state.members.length}명의 명단 백업을 불러왔습니다.`);
      } catch (_) {
        showToast("올바른 JSON 백업 파일이 아닙니다.");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  // 일괄 입력 파싱
  function parseBulkText() {
    const raw = $("bulkText").value.trim();
    if (!raw) {
      showToast("입력할 텍스트를 붙여넣어 주세요.");
      return;
    }

    const mode = document.querySelector('input[name="bulkMode"]:checked')?.value || "replace";
    const lines = raw.split(/\r?\n/);
    const grouped = [];
    let current = [];

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        if (current.length > 0) {
          grouped.push(current);
          current = [];
        }
        return;
      }

      // /, |, 탭 구분자 지원
      const parts = trimmed.split(/\s*[\/|\t]\s*/).map((p) => p.trim()).filter(Boolean);
      if (parts.length < 2) return;

      const name = parts[0].replace(/^\d+[\.\)]\s*/, "").trim();
      const jobMatch = JOBS.find((j) => parts[1].includes(j.name));
      const job = jobMatch ? jobMatch.name : "검성";
      const cpSource = parts[2] || trimmed;
      const cpDigits = cpSource.replace(/,/g, "").match(/\b\d{3,5}\b/);
      const cp = cpDigits ? Number(cpDigits[0]) : 3100;
      const isMainKeyword = /본캐/.test(trimmed);

      if (isMainKeyword && current.length > 0) {
        grouped.push(current);
        current = [];
      }
      current.push({ name, job, cp });
    });

    if (current.length > 0) grouped.push(current);

    if (grouped.length === 0) {
      showToast("인식 가능한 줄이 없습니다. '닉네임[서버] / 직업 / 전투력' 형식을 확인해 주세요.");
      return;
    }

    const maxChars = Math.max(...grouped.map((g) => g.length));
    const neededSub = Math.min(3, Math.max(state.subCount, maxChars - 1));
    state.subCount = neededSub;

    const newMembers = grouped.map((chars) => {
      const padded = chars.slice(0, neededSub + 1);
      while (padded.length <= neededSub) {
        padded.push({ name: "", job: "검성", cp: 3000 });
      }
      return { id: makeId(), chars: padded };
    });

    if (mode === "append") {
      state.members.forEach((m) => {
        while (m.chars.length <= neededSub) {
          m.chars.push({ name: "", job: "검성", cp: 3000 });
        }
      });
      state.members = [...state.members, ...newMembers];
    } else {
      state.members = newMembers;
    }

    saveState();
    syncUI();
    closeBulkModal();
    showToast(`${newMembers.length}명의 참가자 명단이 반영되었습니다.`);
  }

  function openBulkModal() {
    $("bulkModal").classList.add("open");
    $("bulkText").focus();
  }

  function closeBulkModal() {
    $("bulkModal").classList.remove("open");
  }

  // 모바일 탭 전환
  function switchMobileTab(tab) {
    document.querySelectorAll(".mobile-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    $("paneSetup").classList.toggle("active", tab === "setup");
    $("paneResult").classList.toggle("active", tab === "result");
  }

  // 이벤트 바인딩
  function bindEvents() {
    // 헤더 버튼
    $("sampleBtn").addEventListener("click", () => loadSampleData(true));
    $("ocrBtn").addEventListener("click", openOcrModal);
    $("bulkBtn").addEventListener("click", openBulkModal);
    $("generateBtn").addEventListener("click", generateTeams);
    $("exportJsonBtn").addEventListener("click", exportJsonBackup);
    $("importJsonBtn").addEventListener("click", () => $("importFileInput").click());
    $("importFileInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) importJsonBackup(file);
      e.target.value = "";
    });
    $("resetBtn").addEventListener("click", () => {
      if (!confirm("등록된 모든 참가자와 배정 결과를 초기화할까요?")) return;
      localStorage.removeItem(STORAGE_KEY);
      state.members = [];
      generatedRounds = [];
      undoStack = [];
      selectedSlot = null;
      syncUI();
      renderResults();
      updateUndoButton();
      showToast("모든 데이터가 초기화되었습니다.");
    });

    // 성역 프리셋
    document.querySelectorAll(".preset-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.sanctuary;
        state.sanctuary = key;
        state.minAvgCp = SANCTUARY_PRESETS[key].minCp;
        saveState();
        syncUI();
        if (generatedRounds.length > 0) renderResults();
      });
    });

    // 설정 입력
    $("minAvgCp").addEventListener("change", (e) => {
      state.minAvgCp = Math.max(0, Number(e.target.value) || 0);
      saveState();
      syncUI();
      if (generatedRounds.length > 0) renderResults();
    });
    $("subCount").addEventListener("change", (e) => changeSubCount(Number(e.target.value)));
    $("rotationMode").addEventListener("change", (e) => {
      state.rotationMode = e.target.value;
      saveState();
    });
    $("partyStrategy").addEventListener("change", (e) => {
      state.partyStrategy = e.target.value;
      saveState();
    });
    $("discordCodeBlock").addEventListener("change", (e) => {
      state.discordCodeBlock = e.target.checked;
      saveState();
      if (generatedRounds.length > 0) renderResults();
    });

    // 규칙 토글
    $("toggleRuleBtn").addEventListener("click", () => {
      const panel = $("rulePanel");
      const isHidden = panel.classList.toggle("hidden");
      $("toggleRuleBtn").textContent = isHidden ? "규칙 보기 ▾" : "규칙 접기 ▴";
    });

    // 참가자 추가 / 검색
    $("addMemberBtn").addEventListener("click", addMember);
    $("memberSearch").addEventListener("input", (e) => {
      memberSearchQuery = e.target.value;
      renderMembers();
    });
    $("clearSearchBtn").addEventListener("click", () => {
      memberSearchQuery = "";
      $("memberSearch").value = "";
      renderMembers();
    });

    // 참가자 리스트 이벤트 위임
    const memberList = $("memberList");
    memberList.addEventListener("input", (e) => {
      const target = e.target;
      const action = target.dataset.action;
      if (action === "char-name" || action === "char-cp") {
        const mIdx = Number(target.dataset.midx);
        const cIdx = Number(target.dataset.cidx);
        if (!state.members[mIdx]?.chars[cIdx]) return;
        if (action === "char-name") {
          state.members[mIdx].chars[cIdx].name = target.value;
        } else {
          state.members[mIdx].chars[cIdx].cp = Number(target.value) || 0;
        }
        saveState();
        renderRosterStats();
      }
    });

    memberList.addEventListener("change", (e) => {
      const target = e.target;
      if (target.dataset.action === "char-job") {
        const mIdx = Number(target.dataset.midx);
        const cIdx = Number(target.dataset.cidx);
        if (!state.members[mIdx]?.chars[cIdx]) return;
        state.members[mIdx].chars[cIdx].job = target.value;
        saveState();
        renderRosterStats();
      } else if (target.dataset.action === "char-name" && Number(target.dataset.cidx) === 0) {
        // 포커스를 유지하면서 해당 카드의 서버 배지 미리보기만 갱신
        const card = target.closest(".member-card");
        const indexEl = card?.querySelector(".member-index");
        if (indexEl) {
          const parsed = splitNameAndServer(target.value);
          let badge = indexEl.querySelector(".member-server-preview");
          if (parsed.server) {
            if (!badge) {
              badge = document.createElement("span");
              badge.className = "member-server-preview";
              indexEl.appendChild(badge);
            }
            badge.textContent = parsed.server;
          } else if (badge) {
            badge.remove();
          }
        }
      }
    });

    memberList.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const mIdx = Number(btn.dataset.midx);
      const action = btn.dataset.action;
      if (action === "remove") {
        state.members.splice(mIdx, 1);
      } else if (action === "duplicate") {
        const copy = deepClone(state.members[mIdx]);
        copy.id = makeId();
        state.members.splice(mIdx + 1, 0, copy);
        showToast("참가자 카드를 복제했습니다.");
      } else if (action === "move-up" && mIdx > 0) {
        [state.members[mIdx - 1], state.members[mIdx]] = [state.members[mIdx], state.members[mIdx - 1]];
      } else if (action === "move-down" && mIdx < state.members.length - 1) {
        [state.members[mIdx], state.members[mIdx + 1]] = [state.members[mIdx + 1], state.members[mIdx]];
      } else {
        return;
      }
      saveState();
      renderMembers();
      renderRosterStats();
    });

    // 결과 영역 이벤트 위임
    $("undoSwapBtn").addEventListener("click", undoSwap);
    $("copyAllBtn").addEventListener("click", () => {
      if (generatedRounds.length === 0) {
        showToast("먼저 조합을 생성해 주세요.");
        return;
      }
      const joined = generatedRounds
        .map((r) => formatRoundText(r, false))
        .join("\n\n--------------------\n\n");
      const finalText = state.discordCodeBlock ? "```\n" + joined + "\n```" : joined;
      copyText(finalText, "전체 회차 파티표가 복사되었습니다!");
    });

    const resultArea = $("resultArea");
    resultArea.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn) {
        const rIdx = Number(btn.dataset.ridx);
        if (btn.dataset.action === "copy-round") {
          const text = formatRoundText(generatedRounds[rIdx], state.discordCodeBlock);
          copyText(text, `${rIdx + 1}회차 파티표가 복사되었습니다!`);
        } else if (btn.dataset.action === "export-png") {
          exportRoundAsPng(rIdx);
        }
        return;
      }

      const slotEl = e.target.closest(".slot-item");
      if (!slotEl) return;
      const targetSlot = {
        roundIdx: Number(slotEl.dataset.ridx),
        partyKey: slotEl.dataset.party,
        slotIdx: Number(slotEl.dataset.sidx)
      };

      if (!selectedSlot) {
        selectedSlot = targetSlot;
        renderResults();
      } else if (
        selectedSlot.roundIdx === targetSlot.roundIdx &&
        selectedSlot.partyKey === targetSlot.partyKey &&
        selectedSlot.slotIdx === targetSlot.slotIdx
      ) {
        selectedSlot = null;
        renderResults();
      } else if (selectedSlot.roundIdx !== targetSlot.roundIdx) {
        selectedSlot = targetSlot;
        renderResults();
        showToast("다른 회차를 선택하여 선택 기준이 이동되었습니다.");
      } else {
        swapSlots(selectedSlot, targetSlot);
      }
    });

    // 드래그 앤 드롭 스왑
    resultArea.addEventListener("dragstart", (e) => {
      const slotEl = e.target.closest(".slot-item");
      if (!slotEl) return;
      dragSource = {
        roundIdx: Number(slotEl.dataset.ridx),
        partyKey: slotEl.dataset.party,
        slotIdx: Number(slotEl.dataset.sidx)
      };
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", JSON.stringify(dragSource));
    });

    resultArea.addEventListener("dragover", (e) => {
      const slotEl = e.target.closest(".slot-item");
      if (!slotEl || !dragSource) return;
      if (Number(slotEl.dataset.ridx) !== dragSource.roundIdx) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      slotEl.classList.add("drag-over");
    });

    resultArea.addEventListener("dragleave", (e) => {
      const slotEl = e.target.closest(".slot-item");
      if (slotEl) slotEl.classList.remove("drag-over");
    });

    resultArea.addEventListener("drop", (e) => {
      const slotEl = e.target.closest(".slot-item");
      if (!slotEl) return;
      e.preventDefault();
      slotEl.classList.remove("drag-over");
      if (!dragSource) return;
      const dst = {
        roundIdx: Number(slotEl.dataset.ridx),
        partyKey: slotEl.dataset.party,
        slotIdx: Number(slotEl.dataset.sidx)
      };
      swapSlots(dragSource, dst);
      dragSource = null;
    });

    resultArea.addEventListener("dragend", () => {
      dragSource = null;
      document.querySelectorAll(".slot-item.drag-over").forEach((el) => el.classList.remove("drag-over"));
    });

    // 일괄 입력 모달
    $("closeBulkBtn").addEventListener("click", closeBulkModal);
    $("cancelBulkBtn").addEventListener("click", closeBulkModal);
    $("applyBulkBtn").addEventListener("click", parseBulkText);
    $("fillBulkExampleBtn").addEventListener("click", () => {
      $("bulkText").value = BULK_EXAMPLE;
    });
    $("bulkModal").addEventListener("click", (e) => {
      if (e.target === $("bulkModal")) closeBulkModal();
    });

    // 스샷 AI 인식 모달
    bindOcrEvents();

    // 모바일 탭
    document.querySelectorAll(".mobile-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchMobileTab(btn.dataset.tab));
    });

    // ESC 키로 모달/선택 해제
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeBulkModal();
        closeOcrModal();
        if (selectedSlot) {
          selectedSlot = null;
          renderResults();
        }
      }
    });

    // PWA 설치 프롬프트
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $("installAppBtn").classList.remove("hidden");
    });

    $("installAppBtn").addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      $("installAppBtn").classList.add("hidden");
    });
  }

  // ===== 인게임 스크린샷 AI 인식 (Gemini Interactions API) =====
  function openOcrModal() {
    loadSavedGeminiSettings();
    $("ocrModal").classList.add("open");
    if (!$("geminiApiKey").value.trim()) {
      $("geminiApiKey").focus();
    } else {
      $("ocrDropzone").focus();
    }
  }

  function closeOcrModal() {
    $("ocrModal").classList.remove("open");
  }

  function loadSavedGeminiSettings() {
    try {
      const savedKey = localStorage.getItem(GEMINI_KEY_STORAGE) || "";
      const savedModel = localStorage.getItem(GEMINI_MODEL_STORAGE) || "gemini-4-hydrogen";
      $("geminiApiKey").value = savedKey;
      $("rememberApiKey").checked = Boolean(savedKey) || localStorage.getItem(GEMINI_KEY_STORAGE) === null;
      $("geminiModel").value = ALLOWED_MODELS.includes(savedModel) ? savedModel : "gemini-4-hydrogen";
    } catch (_) {}
  }

  function persistGeminiSettings() {
    try {
      const key = $("geminiApiKey").value.trim();
      const model = $("geminiModel").value;
      localStorage.setItem(GEMINI_MODEL_STORAGE, model);
      if ($("rememberApiKey").checked && key) {
        localStorage.setItem(GEMINI_KEY_STORAGE, key);
      } else if (!$("rememberApiKey").checked) {
        localStorage.removeItem(GEMINI_KEY_STORAGE);
      }
    } catch (_) {}
  }

  function setOcrStatus(type, message) {
    const el = $("ocrStatus");
    if (!message) {
      el.classList.add("hidden");
      el.className = "ocr-status hidden";
      el.textContent = "";
      return;
    }
    el.className = `ocr-status ${type}`;
    el.textContent = message;
  }

  function renderOcrThumbs() {
    const wrap = $("ocrThumbs");
    if (ocrImages.length === 0) {
      wrap.innerHTML = "";
      return;
    }
    wrap.innerHTML = ocrImages
      .map(
        (img, idx) => `
          <div class="ocr-thumb">
            <img src="${img.previewUrl}" alt="${escapeHtml(img.name)}" />
            <button type="button" class="ocr-thumb-remove" data-action="remove-ocr-img" data-idx="${idx}" title="이미지 제거">✕</button>
            <div class="ocr-thumb-label">${escapeHtml(img.name)}</div>
          </div>
        `
      )
      .join("");
  }

  function prepareImageForApi(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("이미지 파일을 읽지 못했습니다."));
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const img = new Image();
        img.onerror = () => reject(new Error("이미지 디코딩에 실패했습니다."));
        img.onload = () => {
          const maxEdge = 1920;
          let { width, height } = img;
          const needResize = width > maxEdge || height > maxEdge || file.size > 3.5 * 1024 * 1024;
          if (!needResize) {
            const parts = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
            if (parts) {
              resolve({
                previewUrl: dataUrl,
                mimeType: parts[1],
                base64: parts[2]
              });
              return;
            }
          }
          const ratio = Math.min(1, maxEdge / Math.max(width, height));
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const outMime = "image/jpeg";
          const outUrl = canvas.toDataURL(outMime, 0.9);
          const base64 = outUrl.split(",")[1] || "";
          resolve({ previewUrl: outUrl, mimeType: outMime, base64 });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  async function addOcrImageFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type && f.type.startsWith("image/"));
    if (files.length === 0) {
      showToast("이미지 파일(PNG, JPG, WebP 등)만 추가할 수 있습니다.");
      return;
    }

    const remaining = Math.max(0, 8 - ocrImages.length);
    if (remaining === 0) {
      showToast("한 번에 최대 8장까지 올릴 수 있습니다.");
      return;
    }

    const targets = files.slice(0, remaining);
    setOcrStatus("loading", `이미지 ${targets.length}장을 준비하는 중...`);
    try {
      for (let i = 0; i < targets.length; i++) {
        const f = targets[i];
        const prepared = await prepareImageForApi(f);
        ocrImages.push({
          id: makeId(),
          name: f.name || `붙여넣은_이미지_${ocrImages.length + 1}.png`,
          previewUrl: prepared.previewUrl,
          base64: prepared.base64,
          mimeType: prepared.mimeType
        });
      }
      renderOcrThumbs();
      setOcrStatus("ok", `총 ${ocrImages.length}장의 이미지가 준비되었습니다. '✨ AI로 명단 추출'을 눌러주세요.`);
    } catch (err) {
      setOcrStatus("error", err?.message || "이미지 처리 중 오류가 발생했습니다.");
    }
  }

  function extractTextFromInteractionResponse(data) {
    if (typeof data?.output_text === "string" && data.output_text.trim()) {
      return data.output_text.trim();
    }
    const steps = Array.isArray(data?.steps) ? data.steps : [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
      const texts = step.content
        .filter((c) => c?.type === "text" && typeof c.text === "string")
        .map((c) => c.text);
      if (texts.length > 0) return texts.join("\n").trim();
    }
    return "";
  }

  function parseJsonSafely(rawText) {
    const cleaned = String(rawText || "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(cleaned);
  }

  async function runGeminiOcr() {
    if (isOcrRunning) return;
    const apiKey = $("geminiApiKey").value.trim();
    if (!apiKey) {
      setOcrStatus("error", "Gemini API 키를 먼저 입력해 주세요.");
      $("geminiApiKey").focus();
      return;
    }
    if (ocrImages.length === 0) {
      setOcrStatus("error", "스크린샷 이미지를 먼저 추가하거나 Ctrl+V로 붙여넣어 주세요.");
      return;
    }

    const model = ALLOWED_MODELS.includes($("geminiModel").value)
      ? $("geminiModel").value
      : "gemini-4-hydrogen";
    const extraHint = $("ocrExtraHint").value.trim();
    persistGeminiSettings();

    const jobNames = JOBS.map((j) => j.name);
    const promptLines = [
      "첨부된 이미지는 한국 온라인 게임 '아이온2'의 인게임 스크린샷(캐릭터 정보창, 파티/포스창, 레기온 명단, 친구 목록 등)입니다.",
      "이미지에서 보이는 모든 캐릭터 정보를 정확히 추출해 JSON으로 반환하세요.",
      "",
      "규칙:",
      "1. name: 캐릭터 닉네임. 서버명이 함께 보이거나 힌트에 기본 서버가 있다면 '닉네임[서버]' 형식으로 작성하세요. 서버명이 없으면 닉네임만 작성하세요.",
      `2. job: 반드시 다음 9개 직업 중 하나를 선택하세요: ${jobNames.join(", ")}. 글자가 없더라도 직업 아이콘이나 장비/스킬로 가장 가능성 높은 직업을 추정하세요. 전혀 알 수 없으면 '검성'으로 두고 notes에 언급하세요.`,
      "3. cp: 전투력(정수, 쉼표 제거). 전투력이 안 보이거나 아이템 레벨만 있으면 해당 숫자를 넣고, 숫자가 전혀 없으면 0으로 두세요.",
      "4. group: 같은 사람(동일 계정/소유자)의 본캐·부캐 묶음 번호(1부터 시작하는 정수). 확실히 다른 사람이거나 구분할 수 없으면 각 캐릭터마다 1, 2, 3... 서로 다른 번호를 부여하세요.",
      "5. slot_index: 0=본캐, 1=부캐1, 2=부캐2, 3=부캐3. 구분 정보가 없으면 0으로 두세요.",
      "6. notes: 서버명 추정, 불확실한 직업/숫자, 읽지 못한 항목 등을 짧은 한국어 한두 문장으로 적으세요."
    ];
    if (extraHint) {
      promptLines.push("", `사용자 추가 힌트: ${extraHint}`);
    }

    const inputParts = [
      { type: "text", text: promptLines.join("\n") },
      ...ocrImages.map((img) => ({
        type: "image",
        data: img.base64,
        mime_type: img.mimeType
      }))
    ];

    const payload = {
      model,
      store: false,
      input: inputParts,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            characters: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  group: { type: "integer", minimum: 1 },
                  slot_index: { type: "integer", minimum: 0, maximum: 3 },
                  name: { type: "string" },
                  job: { type: "string", enum: jobNames },
                  cp: { type: "integer", minimum: 0 }
                },
                required: ["group", "slot_index", "name", "job", "cp"]
              }
            },
            notes: { type: "string" }
          },
          required: ["characters", "notes"]
        }
      }
    };

    isOcrRunning = true;
    const runBtn = $("runOcrBtn");
    const origLabel = runBtn.textContent;
    runBtn.disabled = true;
    runBtn.textContent = "⏳ AI 분석 중...";
    setOcrStatus("loading", `${model} 모델로 스크린샷 ${ocrImages.length}장을 분석하고 있습니다...`);

    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const apiMsg = data?.error?.message || `HTTP ${response.status}`;
        if (response.status === 400) {
          throw new Error(`요청 형식 또는 API 키가 올바르지 않습니다. (${apiMsg})`);
        } else if (response.status === 401 || response.status === 403) {
          throw new Error(`API 키 인증에 실패했습니다. 키와 권한을 확인해 주세요. (${apiMsg})`);
        } else if (response.status === 429) {
          throw new Error(`요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요. (${apiMsg})`);
        }
        throw new Error(`API 호출 오류: ${apiMsg}`);
      }

      const rawText = extractTextFromInteractionResponse(data);
      if (!rawText) {
        throw new Error("모델 응답에서 JSON 텍스트를 찾지 못했습니다.");
      }

      const parsed = parseJsonSafely(rawText);
      const list = Array.isArray(parsed?.characters) ? parsed.characters : [];
      if (list.length === 0) {
        setOcrStatus("error", "스크린샷에서 캐릭터 정보를 찾지 못했습니다. 글자가 잘 보이게 다시 캡처하거나 힌트를 입력해 보세요.");
        return;
      }

      ocrRows = list.map((c, idx) => ({
        id: makeId(),
        checked: true,
        group: Math.max(1, Number(c.group) || idx + 1),
        slotIndex: Math.min(3, Math.max(0, Number(c.slot_index) || 0)),
        name: String(c.name || "").trim(),
        job: jobNames.includes(c.job) ? c.job : "검성",
        cp: Math.max(0, Math.round(Number(c.cp) || 0))
      }));

      $("ocrNotes").textContent = parsed?.notes ? `💡 AI 참고: ${parsed.notes}` : "";
      renderOcrResults();
      setOcrStatus("ok", `${ocrRows.length}개의 캐릭터 정보를 추출했습니다. 내용을 확인·수정한 뒤 '명단에 반영하기'를 눌러주세요.`);
    } catch (err) {
      const msg = err?.message || "알 수 없는 오류가 발생했습니다.";
      setOcrStatus(
        "error",
        msg.includes("Failed to fetch")
          ? "네트워크 연결 오류입니다. 인터넷 연결 또는 브라우저 확장 프로그램/CORS 차단을 확인해 주세요."
          : msg
      );
    } finally {
      isOcrRunning = false;
      runBtn.disabled = false;
      runBtn.textContent = origLabel;
    }
  }

  function renderOcrResults() {
    const wrap = $("ocrResultsWrap");
    const tbody = $("ocrTableBody");
    const applyBtn = $("applyOcrBtn");

    if (ocrRows.length === 0) {
      wrap.classList.add("hidden");
      applyBtn.disabled = true;
      return;
    }

    wrap.classList.remove("hidden");
    const checkedCount = ocrRows.filter((r) => r.checked && r.name.trim()).length;
    $("ocrRowCountBadge").textContent = `${ocrRows.length}건 (반영 ${checkedCount})`;
    applyBtn.disabled = checkedCount === 0;

    const allChecked = ocrRows.length > 0 && ocrRows.every((r) => r.checked);
    $("ocrCheckAll").checked = allChecked;

    const slotOptions = [
      { v: 0, label: "본캐" },
      { v: 1, label: "부캐1" },
      { v: 2, label: "부캐2" },
      { v: 3, label: "부캐3" }
    ];

    tbody.innerHTML = ocrRows
      .map((row, idx) => {
        const slotSelect = slotOptions
          .map((o) => `<option value="${o.v}" ${row.slotIndex === o.v ? "selected" : ""}>${o.label}</option>`)
          .join("");
        const jobSelect = JOBS.map(
          (j) => `<option value="${j.name}" ${row.job === j.name ? "selected" : ""}>${j.name}</option>`
        ).join("");

        return `
          <tr>
            <td><input type="checkbox" data-ocr-action="check" data-idx="${idx}" ${row.checked ? "checked" : ""} /></td>
            <td><input type="number" min="1" max="50" data-ocr-action="group" data-idx="${idx}" value="${row.group}" /></td>
            <td><select data-ocr-action="slot" data-idx="${idx}">${slotSelect}</select></td>
            <td><input type="text" data-ocr-action="name" data-idx="${idx}" value="${escapeHtml(row.name)}" placeholder="닉네임[서버]" /></td>
            <td><select data-ocr-action="job" data-idx="${idx}">${jobSelect}</select></td>
            <td><input type="number" min="0" step="10" data-ocr-action="cp" data-idx="${idx}" value="${row.cp}" /></td>
            <td><button type="button" class="icon-btn del" data-ocr-action="remove" data-idx="${idx}" title="행 삭제">✕</button></td>
          </tr>
        `;
      })
      .join("");
  }

  function applyOcrRowsToMembers() {
    const selected = ocrRows.filter((r) => r.checked && r.name.trim());
    if (selected.length === 0) {
      showToast("반영할 캐릭터를 선택하고 닉네임을 확인해 주세요.");
      return;
    }

    const mode = document.querySelector('input[name="ocrApplyMode"]:checked')?.value || "append";
    const groupMap = new Map();
    selected.forEach((row) => {
      const g = Math.max(1, Number(row.group) || 1);
      if (!groupMap.has(g)) groupMap.set(g, []);
      groupMap.get(g).push(row);
    });

    let neededSub = state.subCount;
    const newMembers = [];
    const sortedGroups = Array.from(groupMap.keys()).sort((a, b) => a - b);

    sortedGroups.forEach((g) => {
      const rows = groupMap.get(g).slice().sort((a, b) => a.slotIndex - b.slotIndex);
      const chars = [null, null, null, null];
      rows.forEach((row) => {
        let targetIdx = Math.min(3, Math.max(0, Number(row.slotIndex) || 0));
        if (chars[targetIdx] !== null) {
          const nextFree = chars.findIndex((c) => c === null);
          if (nextFree === -1) return;
          targetIdx = nextFree;
        }
        chars[targetIdx] = {
          name: row.name.trim(),
          job: JOBS.some((j) => j.name === row.job) ? row.job : "검성",
          cp: Math.max(0, Number(row.cp) || 0)
        };
        if (targetIdx > neededSub) neededSub = targetIdx;
      });
      newMembers.push({ id: makeId(), chars });
    });

    state.subCount = Math.min(3, neededSub);
    const padMember = (m) => {
      const padded = [];
      for (let i = 0; i <= state.subCount; i++) {
        padded.push(m.chars[i] || { name: "", job: "검성", cp: 3000 });
      }
      return { id: m.id || makeId(), chars: padded };
    };

    const normalizedNew = newMembers.map(padMember);
    if (mode === "replace") {
      state.members = normalizedNew;
    } else {
      state.members = [...state.members.map(padMember), ...normalizedNew];
    }

    saveState();
    syncUI();
    closeOcrModal();
    showToast(`스크린샷에서 ${normalizedNew.length}명(${selected.length}캐릭)을 명단에 반영했습니다!`);
  }

  function bindOcrEvents() {
    $("closeOcrBtn").addEventListener("click", closeOcrModal);
    $("cancelOcrBtn").addEventListener("click", closeOcrModal);
    $("ocrModal").addEventListener("click", (e) => {
      if (e.target === $("ocrModal")) closeOcrModal();
    });

    $("toggleApiKeyBtn").addEventListener("click", () => {
      const input = $("geminiApiKey");
      const isPw = input.type === "password";
      input.type = isPw ? "text" : "password";
      $("toggleApiKeyBtn").textContent = isPw ? "숨김" : "보기";
    });

    $("geminiApiKey").addEventListener("change", persistGeminiSettings);
    $("geminiModel").addEventListener("change", persistGeminiSettings);
    $("rememberApiKey").addEventListener("change", persistGeminiSettings);

    // 드롭존 클릭 & 드래그
    const dz = $("ocrDropzone");
    const fileInput = $("ocrFileInput");
    dz.addEventListener("click", () => fileInput.click());
    dz.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener("change", (e) => {
      if (e.target.files?.length) addOcrImageFiles(e.target.files);
      e.target.value = "";
    });
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("drag-over");
    });
    dz.addEventListener("dragleave", () => dz.classList.remove("drag-over"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("drag-over");
      if (e.dataTransfer?.files?.length) addOcrImageFiles(e.dataTransfer.files);
    });

    // 모달이 열려 있을 때 Ctrl+V 붙여넣기 지원
    document.addEventListener("paste", (e) => {
      if (!$("ocrModal").classList.contains("open")) return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgFiles = items
        .filter((it) => it.kind === "file" && it.type.startsWith("image/"))
        .map((it) => it.getAsFile())
        .filter(Boolean);
      if (imgFiles.length > 0) {
        e.preventDefault();
        addOcrImageFiles(imgFiles);
      }
    });

    $("ocrThumbs").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action='remove-ocr-img']");
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      ocrImages.splice(idx, 1);
      renderOcrThumbs();
      setOcrStatus(ocrImages.length > 0 ? "ok" : "", ocrImages.length > 0 ? `남은 이미지 ${ocrImages.length}장` : "");
    });

    $("clearOcrImagesBtn").addEventListener("click", () => {
      ocrImages = [];
      ocrRows = [];
      renderOcrThumbs();
      renderOcrResults();
      setOcrStatus("", "");
    });

    $("runOcrBtn").addEventListener("click", runGeminiOcr);
    $("applyOcrBtn").addEventListener("click", applyOcrRowsToMembers);

    $("ocrCheckAll").addEventListener("change", (e) => {
      const checked = e.target.checked;
      ocrRows.forEach((r) => { r.checked = checked; });
      renderOcrResults();
    });

    $("addOcrRowBtn").addEventListener("click", () => {
      const nextGroup = ocrRows.length > 0 ? Math.max(...ocrRows.map((r) => r.group)) + 1 : 1;
      ocrRows.push({ id: makeId(), checked: true, group: nextGroup, slotIndex: 0, name: "", job: "검성", cp: 3200 });
      renderOcrResults();
    });

    const tbody = $("ocrTableBody");
    tbody.addEventListener("change", (e) => {
      const el = e.target;
      const action = el.dataset.ocrAction;
      const idx = Number(el.dataset.idx);
      if (!ocrRows[idx]) return;
      if (action === "check") {
        ocrRows[idx].checked = el.checked;
        renderOcrResults();
      } else if (action === "group") {
        ocrRows[idx].group = Math.max(1, Number(el.value) || 1);
      } else if (action === "slot") {
        ocrRows[idx].slotIndex = Math.min(3, Math.max(0, Number(el.value) || 0));
      } else if (action === "job") {
        ocrRows[idx].job = el.value;
      } else if (action === "name") {
        ocrRows[idx].name = el.value;
        const checkedCount = ocrRows.filter((r) => r.checked && r.name.trim()).length;
        $("ocrRowCountBadge").textContent = `${ocrRows.length}건 (반영 ${checkedCount})`;
        $("applyOcrBtn").disabled = checkedCount === 0;
      } else if (action === "cp") {
        ocrRows[idx].cp = Math.max(0, Number(el.value) || 0);
      }
    });
    tbody.addEventListener("input", (e) => {
      const el = e.target;
      const action = el.dataset.ocrAction;
      const idx = Number(el.dataset.idx);
      if (!ocrRows[idx]) return;
      if (action === "name") {
        ocrRows[idx].name = el.value;
        const checkedCount = ocrRows.filter((r) => r.checked && r.name.trim()).length;
        $("ocrRowCountBadge").textContent = `${ocrRows.length}건 (반영 ${checkedCount})`;
        $("applyOcrBtn").disabled = checkedCount === 0;
      } else if (action === "cp") {
        ocrRows[idx].cp = Math.max(0, Number(el.value) || 0);
      } else if (action === "group") {
        ocrRows[idx].group = Math.max(1, Number(el.value) || 1);
      }
    });
    tbody.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-ocr-action='remove']");
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      ocrRows.splice(idx, 1);
      renderOcrResults();
    });
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
      return;
    }
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  // 초기화
  function init() {
    loadInitialState();
    bindEvents();
    registerServiceWorker();
    // 시작 즉시 첫 결과를 보여주면 앱다운 즉각성이 좋아짐
    if (state.members.length > 0) {
      generateTeams();
    }
  }

  init();
})();
