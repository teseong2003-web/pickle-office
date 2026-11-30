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
  };
  const tpl = $('team-tpl');

  const LABEL = { done: '완료', running: '진행중', waiting: '대기', failed: '실패' };
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  let lastLoad = 0;
  let busy = false;

  /* ── 유틸 ───────────────────────────── */

  const escapeHtml = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  // data.json 의 **강조** 표기를 <strong> 으로 (이스케이프 후)
  const rich = (s) => escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  const normStatus = (s) => (LABEL[s] ? s : 'waiting');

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

  /* ── 렌더 ───────────────────────────── */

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
    if (data.boss) frag.appendChild(bossCard(data.boss));
    teams.forEach((t) => frag.appendChild(teamCard(t)));

    el.content.replaceChildren(frag);
    document.title = `${el.title.textContent} · ${data.updated_at || ''}`.trim();
    if (data.footer) el.footer.textContent = data.footer;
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
    if (!force && el.content.querySelector('.card')) return; // 이미 그려져 있으면 유지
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

  // 앱을 다시 열 때(홈 화면 아이콘 → 복귀) 1분 이상 지났으면 조용히 갱신
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastLoad > 60_000) {
      load({ force: true });
    }
  });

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
    // 안드로이드 크롬: 설치 배너가 안 뜨는 경우를 위해 수동 안내를 남긴다.
    setTimeout(() => { if (!deferredPrompt) el.installHint.hidden = false; }, 2500);
  }

  /* ── 서비스 워커 ─────────────────────── */

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  load({ force: true });
})();
