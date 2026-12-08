/* 피클 AI 사무실 · 모바일 웹앱
   data.json 만 갱신하면 화면이 따라온다. (민감정보는 sync_data.py 가 걸러낸다) */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const el = {
    title: $('title'), date: $('date'), stamp: $('stamp'),
    done: $('done-count'), total: $('total-count'), mix: $('mix'),
    bar: $('bar'), barFill: $('bar-fill'),
    content: $('content'), skeleton: $('skeleton'),
    refresh: $('refresh'), footer: $('footer'),
    install: $('install'), installHint: $('install-hint'),
    map: $('map'), actors: $('actors'), toast: $('toast'),
    officeState: $('office-state'),
    actMeeting: $('act-meeting'), actCafe: $('act-cafe'), actWork: $('act-work'),
    metrics: $('metrics'), metricsTitle: $('metrics-title'), metricsAsOf: $('metrics-asof'),
    metricsYt: $('metrics-yt'), metricsMini: $('metrics-mini'), metricsNote: $('metrics-note'),
  };
  const tpl = $('team-tpl');

  const LABEL = { done: '완료', running: '진행중', waiting: '대기', failed: '실패' };
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  let lastLoad = 0;
  let busy = false;
  const cards = new Map();

  /* ── 유틸 ───────────────────────────── */

  const escapeHtml = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const rich = (s) => escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const normStatus = (s) => (LABEL[s] ? s : 'waiting');
  const mk = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };

  function dateLabel(d) {
    if (!d) return '';
    if (d.date_label) return d.date_label;
    const dt = new Date(`${d.date_iso}T00:00:00`);
    if (isNaN(dt)) return '';
    return `${dt.getFullYear()}년 ${dt.getMonth() + 1}월 ${dt.getDate()}일 ${WEEK[dt.getDay()]}요일`;
  }

  function timeStamp(t) {
    if (!t) return '';
    const m = String(t).match(/^(\d{2}:\d{2})/);
    return m ? `${m[1]} 기준` : String(t);
  }

  /* ── 카드 렌더 ───────────────────────── */

  function fillAvatar(node, src, ringColor) {
    const box = node.querySelector('.avatar');
    if (ringColor) box.style.setProperty('--ring', ringColor);
    const img = box.querySelector('img');
    img.src = src || '';
    img.alt = '';
    img.addEventListener('error', () => { box.style.visibility = 'hidden'; }, { once: true });
  }

  function bossCard(boss) {
    const card = tpl.content.firstElementChild.cloneNode(true);
    card.classList.add('boss');
    card.dataset.no = boss.no || '01';
    card.style.setProperty('--ring', '#78f0be');
    card.querySelector('.no').textContent = boss.no || '01';
    card.querySelector('.name').textContent = boss.name || '피클 총괄';
    card.querySelector('.role').textContent = boss.role || '';
    const pill = card.querySelector('.pill');
    const st = normStatus(boss.status);
    pill.className = `pill ${st}`;
    pill.textContent = LABEL[st];
    card.querySelector('.kicker').textContent = boss.tagline ? '업무' : '오늘 결과';
    const ul = card.querySelector('.result');
    (boss.notes || []).forEach((line) => {
      const li = document.createElement('li');
      li.innerHTML = rich(line);
      ul.appendChild(li);
    });
    if (!ul.children.length) card.querySelector('.kicker').remove();
    fillAvatar(card, boss.avatar, 'rgba(120,240,190,.45)');
    card.querySelector('.next').hidden = true;
    return card;
  }

  function teamCard(team) {
    const card = tpl.content.firstElementChild.cloneNode(true);
    const accent = team.accent || '#1ac182';
    card.style.setProperty('--ring', accent);
    card.dataset.no = team.no || '';
    card.querySelector('.no').textContent = team.no || '';
    card.querySelector('.no').style.color = accent;
    card.querySelector('.name').textContent = team.name || '';
    card.querySelector('.role').textContent = team.role || '';

    const pill = card.querySelector('.pill');
    const st = normStatus(team.status);
    pill.className = `pill ${st}`;
    pill.textContent = LABEL[st];

    const ul = card.querySelector('.result');
    (team.bullets || []).forEach((line) => {
      const li = document.createElement('li');
      li.innerHTML = rich(line);
      ul.appendChild(li);
    });
    if (!ul.children.length) card.querySelector('.kicker').remove();

    const next = card.querySelector('.next');
    if (team.next) {
      next.querySelector('i').style.background = accent;
      next.querySelector('span').textContent = team.next;
    } else {
      next.hidden = true;
    }

    fillAvatar(card, team.avatar, accent);
    return card;
  }

  /* ── 실적 한눈에 (data.json 의 metrics) ─── */

  const nf = new Intl.NumberFormat('ko-KR');
  const fmtNum = (v) => (typeof v === 'number' && isFinite(v) ? nf.format(v) : '—');
  const smooth = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

  function jumpToCard(no) {
    const card = cards.get(String(no));
    if (!card) return;
    card.scrollIntoView({ behavior: smooth(), block: 'center' });
    card.classList.remove('hit');
    void card.offsetWidth;
    card.classList.add('hit');
    setTimeout(() => card.classList.remove('hit'), 1700);
  }

  function ytRow(c) {
    const row = mk('button', 'yt-row');
    row.type = 'button';
    row.style.setProperty('--c', c.accent || '#1ac182');
    row.setAttribute('aria-label',
      `${c.name || '채널'} · 구독자 ${fmtNum(c.subs)} · 영상 ${fmtNum(c.videos)} · 조회수 ${fmtNum(c.views)}`);

    const nm = mk('span', 'nm');
    nm.appendChild(mk('i'));
    const label = mk('span');
    label.textContent = c.name || '';
    nm.appendChild(label);
    row.appendChild(nm);

    [c.subs, c.videos, c.views].forEach((v) => {
      const cell = mk('span', 'num');
      if (typeof v !== 'number' || !isFinite(v)) cell.classList.add('is-empty');
      const b = mk('b');
      b.textContent = fmtNum(v);
      cell.appendChild(b);
      row.appendChild(cell);
    });

    if (c.no) row.addEventListener('click', () => jumpToCard(c.no));
    return row;
  }

  function miniCard(it) {
    const card = mk('button', 'mc');
    card.type = 'button';
    card.style.setProperty('--c', it.accent || '#1ac182');
    card.setAttribute('aria-label', `${it.label || ''} ${it.value || ''}${it.sub ? ` ${it.sub}` : ''}`);

    const lb = mk('span', 'lb');
    lb.appendChild(mk('i'));
    const lbTxt = mk('span');
    lbTxt.textContent = it.label || '';
    lb.appendChild(lbTxt);

    const vl = mk('span', 'vl');
    vl.textContent = it.value || '—';

    card.append(lb, vl);
    if (it.sub) {
      const sb = mk('span', 'sb');
      sb.textContent = it.sub;
      card.appendChild(sb);
    }
    if (it.no) card.addEventListener('click', () => jumpToCard(it.no));
    return card;
  }

  function renderMetrics(m) {
    if (!el.metrics) return;
    const chans = (m && m.youtube && Array.isArray(m.youtube.channels)) ? m.youtube.channels : [];
    const items = (m && Array.isArray(m.items)) ? m.items : [];
    if (!m || (!chans.length && !items.length)) { el.metrics.hidden = true; return; }

    el.metrics.hidden = false;
    if (el.metricsTitle && m.title) el.metricsTitle.textContent = m.title;
    const asOf = m.as_of ? `${m.as_of} 기준` : '';
    el.metricsAsOf.textContent = asOf;

    el.metricsYt.replaceChildren();
    el.metricsYt.hidden = !chans.length;
    if (chans.length) {
      const sum = (k) => chans.reduce((a, c) => a + (typeof c[k] === 'number' ? c[k] : 0), 0);

      const top = mk('div', 'yt-top');
      const label = mk('span', 'yt-label');
      label.textContent = (m.youtube && m.youtube.label) || `유튜브 ${chans.length}채널`;
      const tot = mk('span', 'yt-tot');
      [['subs', '구독'], ['videos', '영상'], ['views', '조회']].forEach(([k, word], i) => {
        if (i) tot.appendChild(mk('i'));
        const b = mk('b');
        b.textContent = fmtNum(sum(k));
        tot.append(b, document.createTextNode(word));
      });
      top.append(label, tot);

      const cols = mk('div', 'yt-cols');
      ['채널', '구독', '영상', '조회'].forEach((t) => {
        const s = mk('span');
        s.textContent = t;
        cols.appendChild(s);
      });

      const ul = mk('ul', 'yt-list');
      chans.forEach((c) => {
        const li = mk('li');
        li.appendChild(ytRow(c));
        ul.appendChild(li);
      });

      el.metricsYt.append(top, cols, ul);
    }

    el.metricsMini.replaceChildren();
    el.metricsMini.hidden = !items.length;
    items.forEach((it) => el.metricsMini.appendChild(miniCard(it)));

    el.metricsNote.textContent = m.note || '';
    el.metricsNote.hidden = !m.note;
  }

  function render(data) {
    const teams = Array.isArray(data.teams) ? data.teams : [];
    const all = data.boss ? [data.boss, ...teams] : teams;
    const counts = { done: 0, running: 0, waiting: 0, failed: 0 };
    all.forEach((t) => { counts[normStatus(t.status)] += 1; });

    el.title.textContent = data.title || '피클 AI 사무실';
    el.date.textContent = dateLabel(data);
    el.stamp.textContent = timeStamp(data.updated_at);
    el.done.textContent = counts.done;
    el.total.textContent = ` / ${all.length}`;

    const pct = all.length ? Math.round((counts.done / all.length) * 100) : 0;
    el.barFill.style.width = `${pct}%`;
    el.bar.setAttribute('aria-valuenow', String(pct));

    const parts = [];
    if (counts.running) parts.push(`진행 ${counts.running}`);
    if (counts.waiting) parts.push(`대기 ${counts.waiting}`);
    if (counts.failed) parts.push(`실패 ${counts.failed}`);
    el.mix.textContent = parts.join(' · ') || '오늘 작업 모두 마무리';

    const frag = document.createDocumentFragment();
    cards.clear();
    if (data.boss) {
      const c = bossCard(data.boss);
      cards.set(c.dataset.no, c);
      frag.appendChild(c);
    }
    teams.forEach((t) => {
      const c = teamCard(t);
      cards.set(c.dataset.no, c);
      frag.appendChild(c);
    });

    el.content.replaceChildren(frag);
    document.title = `${el.title.textContent} · ${data.updated_at || ''}`.trim();
    if (data.footer) el.footer.textContent = data.footer;

    renderMetrics(data.metrics);
    office.build(data);
  }

  function renderError(err) {
    const box = document.createElement('div');
    box.className = 'error';
    box.innerHTML = `
      <h2>현황판을 불러오지 못했어요</h2>
      <p>${escapeHtml(err && err.message ? err.message : '네트워크 상태를 확인해 주세요.')}<br>
      저장된 마지막 화면이 있으면 새로고침하면 다시 보여요.</p>
      <button type="button">다시 시도</button>`;
    box.querySelector('button').addEventListener('click', () => load({ force: true }));
    el.content.replaceChildren(box);
  }

  /* ── 데이터 ─────────────────────────── */

  async function load({ force = false } = {}) {
    if (busy) return;
    if (!force && el.content.querySelector('.card')) return;
    busy = true;
    el.refresh.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(`data.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`서버 응답 ${res.status}`);
      const data = await res.json();
      render(data);
      lastLoad = Date.now();
    } catch (e) {
      if (!el.content.querySelector('.card')) renderError(e);
    } finally {
      busy = false;
      el.refresh.removeAttribute('aria-busy');
    }
  }

  el.refresh.addEventListener('click', () => {
    el.content.replaceChildren(el.skeleton);
    load({ force: true });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastLoad > 60_000) {
      load({ force: true });
    }
  });

  /* ══════════════════════════════════════════════
     탑뷰 사무실 시뮬레이션
     ══════════════════════════════════════════════ */

  const WORLD = 360;                        // map.svg viewBox 폭
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SEATS = {
    desk: [
      { id: 'desk0', x: 60, y: 94 }, { id: 'desk1', x: 140, y: 94 },
      { id: 'desk2', x: 220, y: 94 }, { id: 'desk3', x: 300, y: 94 },
    ],
    meet: [
      { id: 'meet0', x: 104, y: 184 }, { id: 'meet1', x: 68.7, y: 189.5, bly: 20 },
      { id: 'meet2', x: 41.5, y: 204.7 }, { id: 'meet3', x: 28.6, y: 226.2, bly: 20 },
      { id: 'meet4', x: 32.9, y: 249 }, { id: 'meet5', x: 53.6, y: 267.9, bly: 20 },
      { id: 'meet6', x: 85.8, y: 278.6 }, { id: 'meet7', x: 122.2, y: 278.6, bly: 20 },
      { id: 'meet8', x: 154.4, y: 267.9 }, { id: 'meet9', x: 175.1, y: 249, bly: 20 },
      { id: 'meet10', x: 179.4, y: 226.2 }, { id: 'meet11', x: 166.5, y: 204.7, bly: 20 },
      { id: 'meet12', x: 139.3, y: 189.5 },
    ],
    cafe: [
      // 가운데(cafe1)는 말풍선이 붙으므로 마지막 순서 (세 명일 때만 쓴다)
      { id: 'cafe0', x: 230, y: 192 }, { id: 'cafe2', x: 306, y: 192 },
      { id: 'cafe1', x: 268, y: 192, bly: 22 },
    ],
    lounge: [
      { id: 'sofa0', x: 50, y: 364 }, { id: 'sofa1', x: 92, y: 364, bly: 18 },
      { id: 'arm0', x: 162, y: 362 }, { id: 'pouf0', x: 162, y: 400 },
      { id: 'cush0', x: 62, y: 406 },
    ],
    play: [
      { id: 'arcade0', x: 228, y: 296 }, { id: 'shelf0', x: 321, y: 294 },
      { id: 'bean0', x: 272, y: 300, bly: 20 },
    ],
    guest: [{ id: 'guest0', x: 302, y: 380 }],
  };
  const ZONES = ['desk', 'meet', 'cafe', 'lounge', 'play', 'guest'];
  const ZONE_OF = {};
  const SEAT_BY_ID = {};
  ZONES.forEach((z) => SEATS[z].forEach((s) => { ZONE_OF[s.id] = z; SEAT_BY_ID[s.id] = s; }));

  // 팀별 말풍선 낱말 (data.json 상태에 맞춰 조합)
  const WORDS = {
    '01': { work: '일감 배분', done: '결산 완료', wait: '대기' },
    '02': { work: '뮤비 작업', done: '공개 완료', wait: '업로드 대기' },
    '03': { work: 'BGM 작업', done: '업로드 완료', wait: '20:00 대기' },
    '04': { work: '쇼츠 제작', done: '업로드 완료', wait: '제작 대기' },
    '05': { work: '글 작성', done: '글 발행 완료', wait: '18:30 대기' },
    '06': { work: '특가 스캔', done: '스캔 완료', wait: '스캔 대기' },
    '07': { work: '적립 확인', done: '적립 완료', wait: '적립 대기' },
    '08': { work: '밈 쇼츠 편집', done: '쇼츠 공개 완료', wait: '19:00 대기' },
  };
  const SHORT = {
    '01': '피클 총괄', '02': 'NOCTURA', '03': 'Human Cues', '04': 'Seoul Snap',
    '05': '티스토리', '06': '쿠팡 특가', '07': '네이버페이', '08': 'K-Twist',
    '09': '오싹실화',
  };

  // AI 동료 캐릭터 (사무실 컨셉 멤버 · 실제 모델 정보와 무관한 UI 캐릭터)
  const AI_PEOPLE = [
    {
      key: 'claude', name: 'Claude Code', role: 'AI 동료 · 코드',
      accent: '#D97757', soft: '#FBEEE7', dark: '#B85B3C', home: 'desk',
      zone: { desk: '코드 짜는 중 💻', cafe: '커피 충전 중 ☕', lounge: '설계 구상 중 💡', play: '한 판만 🎮' },
      glyph: '<path d="M42.8 41.8l3.2 3-3.2 3"/><path d="M47.6 48.4h4.2"/>',
    },
    {
      key: 'gemini', name: 'Gemini', role: 'AI 동료 · 리서치',
      accent: '#5B7CFA', soft: '#EDF0FE', dark: '#3E56C4', home: 'cafe',
      zone: { desk: '자료 찾는 중 🔎', cafe: '커피 한 잔 ☕', lounge: '리서치 정리 중 📚', play: '한 판만 🎮' },
      glyph: '<path d="M46 39.4l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="#fffdf8" stroke="none"/>',
    },
    {
      key: 'codex', name: 'Codex', role: 'AI 동료 · 자동화',
      accent: '#14A37F', soft: '#E6F6F0', dark: '#0C7C60', home: 'lounge',
      zone: { desk: '자동화 점검 중 ⚙️', cafe: '커피 충전 중 ☕', lounge: '스크립트 정리 중 🧩', play: '한 판만 🎮' },
      glyph: '<path d="M43.4 41.8l-3 3.2 3 3.2"/><path d="M48.6 41.8l3 3.2-3 3.2"/>',
    },
  ];

  const GUEST = {
    name: '혜린 피클',
    tag: '혜린 피클 · 대충 마련한 자리',
    bubble: '자리만 빌려 쓰는 중 💌',
    accent: '#96917F',
  };

  const REST = [
    '커피 한 잔 ☕', '쉬는 중 🍃', '디저트 🍪', '담소 중 💬',
    '음악 🎧', '낮잠 각 😴', '독서 📖', '한숨 돌리기 😌',
    '충전 중 ☕', '창밖 보기 🌤', '구경 중 👀',
  ];

  const MEET_CHATTER = ['🗣', '💬', '📊', '📝', '🗓', '🤝', '💡', '✅'];

  function aiSvg(p) {
    return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <ellipse cx="32" cy="59" rx="13" ry="3.2" fill="#6b4e2c" opacity=".16"/>
      <path d="M32 14V7.4" stroke="${p.dark}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="32" cy="5.6" r="2.7" fill="${p.accent}"/>
      <rect x="13" y="13" width="38" height="37" rx="13" fill="${p.soft}" stroke="${p.dark}" stroke-width="2.2"/>
      <circle cx="25" cy="29" r="2.7" fill="#3b3226"/>
      <circle cx="39" cy="29" r="2.7" fill="#3b3226"/>
      <path d="M27.6 35.4q4.4 3.8 8.8 0" stroke="${p.dark}" stroke-width="1.7" fill="none" stroke-linecap="round"/>
      <circle cx="20.4" cy="34.6" r="3" fill="${p.accent}" opacity=".22"/>
      <circle cx="43.6" cy="34.6" r="3" fill="${p.accent}" opacity=".22"/>
      <ellipse cx="24" cy="52" rx="4.2" ry="2.4" fill="${p.dark}" opacity=".5"/>
      <ellipse cx="40" cy="52" rx="4.2" ry="2.4" fill="${p.dark}" opacity=".5"/>
      <circle cx="46" cy="45" r="8.8" fill="${p.accent}" stroke="#fffdf8" stroke-width="1.9"/>
      <g stroke="#fffdf8" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round">${p.glyph}</g>
    </svg>`;
  }

  const GUEST_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <circle cx="32" cy="37" r="21" fill="none" stroke="#B9A98C" stroke-width="1.5" stroke-dasharray="4 3.6" opacity=".8"/>
    <ellipse cx="32" cy="58" rx="12" ry="3" fill="#6b4e2c" opacity=".14"/>
    <path d="M32 27c-7.4 0-12 5.8-12 12.6 0 6.3 4.9 10.2 12 10.2s12-3.9 12-10.2C44 32.8 39.4 27 32 27z" fill="#EDF3E7" stroke="#93A98A" stroke-width="1.8"/>
    <path d="M32 27c0-4 1.5-6.3 0-8.1M32 27c2.5-2.5 4.5-2.7 5.4-5.4" stroke="#93A98A" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <circle cx="27.4" cy="37.6" r="1.9" fill="#67765C"/>
    <circle cx="36.6" cy="37.6" r="1.9" fill="#67765C"/>
    <path d="M29.5 42q2.5 2.2 5 0" stroke="#67765C" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <circle cx="23.6" cy="41" r="2.2" fill="#E8A79C" opacity=".45"/>
    <circle cx="40.4" cy="41" r="2.2" fill="#E8A79C" opacity=".45"/>
    <rect x="24" y="44.5" width="16" height="11" rx="2" fill="#FFFCF2" stroke="#C0AE8C" stroke-width="1.3"/>
    <path d="M24 46l8 5.4 8-5.4" fill="none" stroke="#C0AE8C" stroke-width="1.3"/>
  </svg>`;

  const office = (() => {
    const actors = [];
    const aiActors = [];
    let teams = [];
    let boss = null;
    let guest = null;
    let mode = 'work';
    let unit = 1;
    let built = false;
    const used = new Set();

    /* 좌석 배정 */
    function reset() { used.clear(); }
    function take(zone) {
      const s = SEATS[zone].find((x) => !used.has(x.id));
      if (s) used.add(s.id);
      return s || null;
    }
    function anyFree() {
      for (const z of ['desk', 'cafe', 'lounge', 'play', 'meet']) {
        const s = SEATS[z].find((x) => !used.has(x.id));
        if (s) { used.add(s.id); return s; }
      }
      return null;
    }

    function planWork() {
      reset();
      if (boss) boss.seat = take('desk');
      const doneTurn = ['cafe', 'play', 'play', 'cafe', 'cafe'];
      teams.forEach((a) => {
        let s = null;
        if (a.status === 'running' || a.status === 'failed') s = take('desk');
        else if (a.status === 'waiting') s = take('lounge');
        else s = take(doneTurn.shift() || 'cafe');
        a.seat = s || anyFree();
      });
      aiActors.forEach((a) => { a.seat = take(a.home) || anyFree(); });
      if (guest) guest.seat = take('guest');
    }

    function planMeeting() {
      reset();
      actors.forEach((a, i) => { a.seat = SEATS.meet[i % SEATS.meet.length]; used.add(a.seat.id); });
    }

    function planCafe() {
      reset();
      // 12명이 흩어진다: 카페 3 · 사랑방 5 · 놀이공간 3 · 게스트 1 (말풍선이 겹치는 가운데 스툴 cafe1은 마지막)
      const order = ['cafe0', 'cafe2', 'sofa0', 'sofa1', 'arm0', 'pouf0', 'cush0',
                     'arcade0', 'bean0', 'shelf0', 'cafe1', 'guest0'];
      actors.forEach((a, i) => {
        const id = order[i];
        let seat = null;
        if (id && !used.has(id)) { used.add(id); seat = SEAT_BY_ID[id]; }
        a.seat = seat || anyFree();
      });
    }

    /* 말풍선 */
    function bubbleFor(a) {
      if (mode === 'meeting') {
        if (a === boss) return '📣';
        if (a.guest) return '👀';
        return a.meta || '🗣';
      }
      if (mode === 'cafe') return a.guest ? '구경 중 👀' : a.restText;
      if (a.kind === 'ai') return (a.zone && a.zoneText[a.zone]) || a.zoneText.desk;
      if (a.guest) return GUEST.bubble;
      const w = WORDS[a.no] || { work: '작업', done: '완료', wait: '대기' };
      if (a.status === 'running') return `${w.work} 중 💻`;
      if (a.status === 'done') return `${w.done} ☕`;
      if (a.status === 'failed') return '재시도 대기 ⚠️';
      return `${w.wait} ⏳`;
    }

    /* 배치 */
    function place(a, seat, { animate = true } = {}) {
      if (!seat) return;
      const dist = Math.hypot(seat.x - a.x, seat.y - a.y);
      const moving = animate && !reduceMotion && dist > 2;
      const dur = moving ? Math.min(1.9, 0.55 + dist / 135) : 0;
      a.el.style.transitionDuration = `${dur}s`;
      if (moving) a.body.classList.toggle('flip', seat.x < a.x - 1.5);
      a.el.style.transform = `translate3d(${seat.x * unit}px, ${seat.y * unit}px, 0)`;
      a.el.style.zIndex = String(200 + Math.round(seat.y));
      a.el.classList.add('is-ready');
      if (moving) {
        a.el.classList.add('walking');
        clearTimeout(a.walkT);
        a.walkT = setTimeout(() => a.el.classList.remove('walking'), dur * 1000 + 80);
      }
      a.x = seat.x; a.y = seat.y; a.seat = seat;
      a.zone = ZONE_OF[seat.id];
      a.el.style.setProperty('--bly', String(seat.bly || 0));
      a.moving = moving;
      requestAnimationFrame(() => clampBubble(a));
    }

    function say(a, text) {
      if (a.bubble.textContent !== text) a.bubble.textContent = text;
      a.bubble.hidden = !text;
      requestAnimationFrame(() => clampBubble(a));
    }

    // 지도 가장자리에서 말풍선이 잘리지 않게 살짝 밀어 준다
    function clampBubble(a) {
      const b = a.bubble;
      if (!a.seat || b.hidden || !b.textContent) return;
      const mapW = el.map.clientWidth || 0;
      const half = b.offsetWidth / 2;
      if (!mapW || !half) return;
      const cx = a.seat.x * unit;
      const pad = 5;
      let shift = 0;
      if (cx - half < pad) shift = pad - (cx - half);
      else if (cx + half > mapW - pad) shift = (mapW - pad) - (cx + half);
      b.style.setProperty('--bx', `${shift.toFixed(1)}px`);
    }

    function applySeats({ animate = true, stagger = true } = {}) {
      actors.forEach((a, i) => {
        const run = () => { place(a, a.seat, { animate }); say(a, bubbleFor(a)); };
        if (animate && stagger && !reduceMotion) setTimeout(run, i * 55);
        else run();
      });
    }

    /* 모드 */
    function setMode(next, opts = {}) {
      mode = next;
      if (next === 'meeting') planMeeting();
      else if (next === 'cafe') planCafe();
      else planWork();

      actors.forEach((a, i) => {
        a.restText = REST[i % REST.length];
        a.meta = MEET_CHATTER[i % MEET_CHATTER.length];
      });
      applySeats(opts);
      syncButtons();
    }

    function syncButtons() {
      el.map.classList.toggle('crowd', mode === 'meeting');
      const pair = [[el.actMeeting, 'meeting'], [el.actCafe, 'cafe'], [el.actWork, 'work']];
      pair.forEach(([btn, m]) => {
        const on = mode === m;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', String(on));
      });
      el.officeState.classList.toggle('meet', mode === 'meeting');
      el.officeState.classList.toggle('rest', mode === 'cafe');
      const label = el.officeState.querySelector('span');
      if (mode === 'meeting') label.textContent = `회의 중 · ${actors.length}명`;
      else if (mode === 'cafe') label.textContent = '휴식 중';
      else label.textContent = '근무 중';
    }

    /* 캐릭터 */
    function addActor(cfg) {
      const root = mk('button', 'actor' + (cfg.guest ? ' actor--guest' : ''));
      root.type = 'button';
      root.style.setProperty('--tagc', cfg.accent || '#8a6e48');
      root.setAttribute('aria-label', cfg.aria || cfg.tag);
      const bubble = mk('span', 'actor__bubble');
      const body = mk('span', 'actor__body');
      const bob = mk('span', 'actor__bob');
      if (cfg.svg) bob.innerHTML = cfg.svg;
      else {
        const img = mk('img');
        img.src = cfg.avatar || '';
        img.alt = '';
        img.decoding = 'async';
        img.addEventListener('error', () => { root.style.display = 'none'; }, { once: true });
        bob.appendChild(img);
      }
      const tag = mk('span', 'actor__tag');
      tag.textContent = cfg.tag;
      body.appendChild(bob);
      root.append(bubble, body, tag);
      if (cfg.onTap) root.addEventListener('click', cfg.onTap);

      const a = {
        el: root, bubble, body, tag, x: 0, y: 0, seat: null, zone: null,
        kind: cfg.kind, no: cfg.no, status: cfg.status, guest: !!cfg.guest,
        home: cfg.home, zoneText: cfg.zone || null, restText: REST[0],
        walkT: 0, moving: false,
      };
      actors.push(a);
      el.actors.appendChild(root);
      return a;
    }

    function highlight(a) {
      actors.forEach((x) => x.el.classList.toggle('is-hot', x === a));
      setTimeout(() => a.el.classList.remove('is-hot'), 1900);
    }

    function focusCard(no) {
      const card = cards.get(String(no));
      if (!card) return;
      card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      card.classList.remove('hit');
      void card.offsetWidth;
      card.classList.add('hit');
      setTimeout(() => card.classList.remove('hit'), 1700);
    }

    let toastT = 0;
    function toast(msg) {
      el.toast.textContent = msg;
      el.toast.classList.add('show');
      clearTimeout(toastT);
      toastT = setTimeout(() => el.toast.classList.remove('show'), 2400);
    }

    /* 데이터 → 캐릭터 */
    function build(data) {
      if (!el.map || !el.actors) return;
      const list = Array.isArray(data.teams) ? data.teams : [];
      const prevMode = built ? mode : 'work';

      actors.length = 0;
      aiActors.length = 0;
      boss = null;
      guest = null;
      el.actors.replaceChildren();
      used.clear();

      if (data.boss) {
        boss = addActor({
          kind: 'boss', no: data.boss.no || '01', status: normStatus(data.boss.status),
          tag: SHORT[data.boss.no] || '피클 총괄', avatar: data.boss.avatar,
          accent: '#1f9c6d',
          aria: `${data.boss.name || '피클 총괄'} · ${LABEL[normStatus(data.boss.status)]} · 카드로 이동`,
          onTap: () => { highlight(boss); focusCard(data.boss.no); },
        });
      }

      teams = list.map((t) => addActor({
        kind: 'team', no: t.no, status: normStatus(t.status),
        tag: SHORT[t.no] || (t.name || '').replace(/\s*팀$/, ''), avatar: t.avatar,
        accent: t.accent || '#1ac182',
        aria: `${t.name || '팀'} · ${LABEL[normStatus(t.status)]} · 카드로 이동`,
        onTap: () => {
          const self = actors.find((x) => x.no === t.no);
          if (self) highlight(self);
          focusCard(t.no);
        },
      }));

      AI_PEOPLE.forEach((p) => {
        const a = addActor({
          kind: 'ai', no: `ai-${p.key}`, tag: p.name, accent: p.accent,
          svg: aiSvg(p), home: p.home, zone: p.zone,
          aria: `${p.name} · ${p.role}`,
          onTap: () => {
            highlight(a);
            toast(`${p.name} · ${p.role} · ${(a.zone && p.zone[a.zone]) || p.zone.desk}`);
          },
        });
        aiActors.push(a);
      });

      guest = addActor({
        kind: 'guest', guest: true, tag: GUEST.tag, accent: GUEST.accent,
        svg: GUEST_SVG,
        aria: `${GUEST.name} · 게스트 · ${GUEST.bubble}`,
        onTap: () => { highlight(guest); toast(`${GUEST.name} · 게스트 · ${GUEST.bubble}`); },
      });

      measure();
      built = true;
      setMode(prevMode, { animate: false, stagger: false });
    }

    /* 화면 크기에 맞춰 좌표 스케일 */
    function measure() {
      if (!el.map) return;
      const w = el.map.clientWidth || 0;
      unit = w > 0 ? w / WORLD : 1;
      el.map.style.setProperty('--u', `${unit}px`);
      actors.forEach((a) => {
        if (!a.seat) return;
        const keep = a.el.style.transitionDuration;
        a.el.style.transitionDuration = '0s';
        a.el.style.transform = `translate3d(${a.seat.x * unit}px, ${a.seat.y * unit}px, 0)`;
        a.el.style.transitionDuration = keep;
      });
      requestAnimationFrame(() => actors.forEach(clampBubble));
    }

    /* AI 동료는 가끔 다른 자리로 총총 */
    let roamT = 0;
    function roam() {
      if (mode !== 'work' || document.hidden || reduceMotion || !built) return;
      const spare = [];
      ['desk', 'cafe', 'lounge', 'play'].forEach((z) => {
        SEATS[z].forEach((s) => { if (!used.has(s.id)) spare.push(s); });
      });
      if (!spare.length) return;
      const free = aiActors.filter((a) => !a.moving);
      if (!free.length) return;
      const a = free[Math.floor(Math.random() * free.length)];
      const seat = spare[Math.floor(Math.random() * spare.length)];
      if (a.seat && used.has(a.seat.id)) used.delete(a.seat.id);
      used.add(seat.id);
      a.seat = seat;
      place(a, seat);
      say(a, bubbleFor(a));
      setTimeout(() => { a.moving = false; }, 2200);
    }

    /* 초기화 */
    function init() {
      if (!el.map) return;
      if (window.ResizeObserver) new ResizeObserver(() => measure()).observe(el.map);
      else window.addEventListener('resize', measure);
      measure();

      el.actMeeting.addEventListener('click', () => setMode('meeting'));
      el.actCafe.addEventListener('click', () => setMode('cafe'));
      el.actWork.addEventListener('click', () => setMode('work'));

      if (!reduceMotion) roamT = window.setInterval(roam, 5200);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) clearInterval(roamT);
        else if (!reduceMotion) { clearInterval(roamT); roamT = window.setInterval(roam, 5200); }
      });
    }

    return { init, build, measure, setMode };
  })();

  office.init();

  /* ── 설치 안내 ───────────────────────── */

  let deferredPrompt = null;
  const standalone = matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    el.install.hidden = false;
    el.installHint.hidden = true;
  });

  el.install.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    el.install.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    el.install.hidden = true;
    el.installHint.hidden = true;
  });

  if (!standalone && /Android/i.test(navigator.userAgent)) {
    setTimeout(() => { if (!deferredPrompt) el.installHint.hidden = false; }, 2500);
  }

  /* ── 서비스 워커 ─────────────────────── */

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    });
  }

  load({ force: true });
})();
