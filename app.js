// Tennis scores for a group of friends. No data lives here: the part after # in the link says which Google Sheet to use.
(() => {
const $ = s => document.querySelector(s), app = $('#app');
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('tennis.' + k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem('tennis.' + k, JSON.stringify(v)); } catch {} };
const okKey = k => /^AKfy[\w-]{40,120}$/.test(k || '');

// ---- link ----
const fromLink = location.hash.slice(1), key = okKey(fromLink) ? fromLink : get('key', '');
if (okKey(key) && get('key', '') !== key) { ['docs', 'out', 'rev'].forEach(k => localStorage.removeItem('tennis.' + k)); set('key', key); }
if (okKey(key) && fromLink !== key) history.replaceState(null, '', '#' + key);

// ---- data and sync ----
let docs = get('docs', {}), out = get('out', {}), rev = get('rev', 0), net = 'wait', busy = false, timer;
const id = k => k + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function put(i, d) { docs[i] = d; out[i] = d; set('docs', docs); set('out', out); clearTimeout(timer); timer = setTimeout(sync, 250); }
async function api(body) {
  const j = await (await fetch('https://script.google.com/macros/s/' + key + '/exec', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) })).json();
  if (j.error) throw Error(j.error);
  return j;
}
async function sync() {
  clearTimeout(timer);
  if (busy || !okKey(key)) return;
  busy = true;
  const sent = Object.entries(out).slice(0, 200);
  let changed = false;
  const was = net;
  try {
    const code = get('code', ''), j = await api({ since: rev, put: sent, code });
    set('lock', !!j.locked); if (code && !j.admin) localStorage.removeItem('tennis.code');
    if (j.denied?.length) toast('רק המנהל יכול למחוק');
    sent.forEach(([i, d]) => { if (out[i] === d) delete out[i]; });
    j.docs.forEach(([i, d]) => { if (!out[i] && JSON.stringify(docs[i]) !== JSON.stringify(d)) { docs[i] = d; changed = true; } });
    rev = j.rev; net = 'ok';
    set('docs', docs); set('out', out); set('rev', rev);
  } catch { net = 'off'; }
  busy = false;
  if ((changed || was !== net) && ['home', 'rank', 'match', 'eve'].includes(view.n)) draw();
  const live = matches().some(m => m.live);
  timer = setTimeout(sync, net === 'ok' && Object.keys(out).length ? 300 : document.hidden ? 60000 : live ? 5000 : 8000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sync(); awake(); } });
addEventListener('online', sync);

// ---- tennis ----
const all = k => Object.entries(docs).filter(([i, d]) => i[0] === k && !d.x).map(([i, d]) => ({ ...d, id: i }));
const matches = () => all('m').sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id));
const players = () => all('p').sort((a, b) => a.n.localeCompare(b.n, 'he'));
const name = i => docs[i]?.n ?? '?';
const team = t => t.map(name).join(' ו');
const teamT = t => esc(t.map(name).join(' + '));
const done = s => { const h = Math.max(...s), l = Math.min(...s); return h >= 6 && h - l >= 2 || h === 7; };
// more sets wins; level on sets, more games wins; otherwise a draw (-1)
function winner(m) {
  let a = 0, b = 0, x = 0, y = 0;
  m.s.forEach(([p, q]) => { a += p > q; b += q > p; x += p; y += q; });
  return a !== b ? +(b > a) : x !== y ? +(y > x) : -1;
}
const day = d => { const n = new Date(), t = new Date(d + 'T12:00'), k = Math.round((new Date(iso(n) + 'T12:00') - t) / 864e5); return k === 0 ? 'היום' : k === 1 ? 'אתמול' : t.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', ...(t.getFullYear() !== n.getFullYear() && { year: 'numeric' }) }); };
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

// ---- screens ----
let view = { n: 'home' }, undo = {}, lock;
function go(v, replace) { history[replace ? 'replaceState' : 'pushState'](v, ''); view = v; FX.clear(); draw(); scrollTo(0, 0); awake(); if (!FX.calm) $('main')?.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); }
const back = () => history.state?.n && history.state.n !== 'home' ? history.back() : go({ n: 'home' }, true);
addEventListener('popstate', e => { view = e.state?.n ? e.state : { n: 'home' }; draw(); awake(); });
async function awake() { const on = view.n === 'match' && docs[view.id]?.live && !document.hidden; try { if (on && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); else if (!on) { lock?.release(); lock = null; } } catch {} }
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => e.className = '', 3200); };

const PAL = ['#d93a40', '#0b8173', '#7c4dde', '#c2600a', '#c4318b', '#1172ad', '#4c7a12', '#8a5a34'];
const tone = i => Math.abs(+(docs[i]?.c ?? Object.keys(docs).filter(k => k[0] === 'p').sort().indexOf(i)) || 0) % 8;
const av = (i, f) => `<span class="av" ${f ? `data-f="${esc(i)}"` : ''} style="--c:${PAL[tone(i)]}" aria-hidden="true">${esc([...name(i)].slice(0, 2).join(''))}</span>`;
const avs = t => `<span class="avs">${t.map(i => av(i)).join('')}</span>`;
const status = () => net === 'off' ? 'אין חיבור, נשמר בטלפון' : net === 'wait' ? 'מתעדכן…' : 'מעודכן אצל כולם';
const cup = (h, t) => `<div class="cup"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="au" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff3cf"/><stop offset=".45" stop-color="#e6c987"/><stop offset="1" stop-color="#a87b30"/></linearGradient></defs><g fill="none" stroke="url(#au)" stroke-width="6"><path d="M36 26H18c0 20 8 30 24 32M84 26h18c0 20-8 30-24 32"/></g><path fill="url(#au)" d="M32 14h56c0 34-6 54-22 60v14h12v8h8v10H34V96h8v-8h12V74C38 68 32 48 32 14z"/><path d="M42 22c1 20 4 32 11 40" stroke="#fff" stroke-opacity=".65" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="66" cy="38" r="12" fill="#dcf046"/><path d="M57 30q8 8 1 17M75 30q-8 8-1 17" stroke="#fff" stroke-width="2" fill="none"/></svg><h2>${h}</h2><p>${t}</p></div>`;
const top = t => `<header class="scene"><div><h1>${t}</h1><p class="st">${status()}</p></div><p class="rally"></p></header>`;
const bar = () => `<nav><div><button data-go="home" ${view.n === 'home' ? 'aria-current="page"' : ''}>משחקים</button><button class="add" data-do="new">משחק חדש</button><button data-go="rank" ${view.n === 'rank' ? 'aria-current="page"' : ''}>דירוג</button></div></nav>`;
const line = (m, k, w) => `<div class="r ${w === k ? 'w' : ''}">${avs(k ? m.b : m.a)}<span class="n">${teamT(k ? m.b : m.a)}</span>${m.s.map(s => `<b class="${s[k] > s[1 - k] ? 's' : ''}">${+s[k]}</b>`).join('')}</div>`;
const card = m => { const w = m.live ? -2 : winner(m); return `<button class="${m.live ? 'live' : 'm'}" data-match="${esc(m.id)}">${m.live ? '<p><span class="ball"></span>משחקים עכשיו</p>' : ''}${line(m, 0, w)}${line(m, 1, w)}</button>`; };

const S = {
  home() {
    const ms = matches(), live = ms.filter(m => m.live); let d = '';
    return top('טניס') + '<main class="list sheet">' + (ms.length ? E.banner() : '') + live.map(card).join('') + ms.filter(m => !m.live).map(m => (d !== m.d ? `<div class="day dl"><span>${day(d = m.d)}</span>${E.link(m.d)}</div>` : '') + card(m)).join('')
      + (ms.length ? '' : cup('המגרש מחכה לכם', 'הקישו על הכדור, בחרו שחקנים ותתחילו לשחק. אפשר גם להזין רק את התוצאה בסוף.') + E.banner()) + '</main>' + bar();
  },
  rank() {
    const pairs = view.pairs, T = {}, min = pairs ? 2 : 3;
    matches().filter(m => !m.live).forEach(m => { const w = winner(m); [m.a, m.b].forEach((t, k) => (pairs ? t.length === 2 ? [[...t].sort().join()] : [] : t).forEach(i => { const r = T[i] ??= { i, n: 0, w: 0 }; r.n++; r.w += w === k; })); });
    const sort = (a, b) => b.w / b.n - a.w / a.n || b.w - a.w, L = Object.values(T).sort(sort), main = L.filter(r => r.n >= min), rest = L.filter(r => r.n < min);
    const go1 = r => pairs ? 'disabled' : `data-player="${esc(r.i)}"`, pct = r => Math.round(100 * r.w / r.n);
    const row = (r, j) => `<button class="k" style="--w:${pct(r)}%" ${go1(r)}><b>${j}</b>${avs(r.i.split(','))}<span>${teamT(r.i.split(','))}</span><small>${r.w} מתוך ${r.n}</small><em>${pct(r)}%</em></button>`;
    const pod = [1, 0, 2].filter(j => main[j]).map(j => { const r = main[j]; return `<button class="p${j + 1}" ${go1(r)}>${avs(r.i.split(','))}<span class="nm">${teamT(r.i.split(','))}</span><span class="bl"><em>${pct(r)}%</em><small>${r.w} מתוך ${r.n}</small></span></button>`; }).join('');
    const idle = pairs ? [] : players().filter(p => !T[p.id]);
    return `<header class="stage"><h1>דירוג</h1><div class="seg"><button data-pairs="" aria-pressed="${!pairs}">שחקנים</button><button data-pairs="1" aria-pressed="${!!pairs}">זוגות</button></div>${pod ? `<div class="pod">${pod}</div>` : ''}</header><main class="list sheet">`
      + main.slice(3).map((r, j) => row(r, j + 4)).join('') + (rest.length ? `<p class="day">פחות מ-${min} משחקים</p>${rest.map(r => row(r, '')).join('')}` : '')
      + (idle.length ? `<p class="day">עוד לא שיחקו</p><div class="pad chips">${idle.map(p => `<button class="chip" data-player="${esc(p.id)}">${av(p.id)}${esc(p.n)}</button>`).join('')}</div>` : '')
      + (L.length ? '' : cup('הגביע עוד פנוי', 'הדירוג יופיע אחרי המשחק הראשון שיסתיים.'))
      + '<div class="pad" style="padding-top:28px"><button class="b" data-do="invite" style="width:100%">שליחת הקישור לחברים</button><button class="b" data-do="adm" style="width:100%;margin-top:10px">ניהול ושחזור משחקים</button></div></main>' + bar();
  },
  new() {
    const n = view.size, t = view.t, full = t.filter(Boolean).length === n * 2;
    const slots = o => `<div class="slots">${t.slice(o, o + n).map((p, j) => `<button class="slot ${p ? 'on' : ''}" data-slot="${o + j}" ${p ? '' : 'disabled'}>${p ? av(p, 1) + `<span>${esc(name(p))}</span>` : '<span class="hole"></span><span>שחקן</span>'}</button>`).join('')}</div>`;
    return `<main class="full pick"><div style="display:flex;justify-content:space-between;align-items:center"><button class="back" data-do="back">ביטול</button><h2>מי משחק?</h2></div>
<div class="seg" style="background:#fff;color:var(--ink)"><button data-size="2" aria-pressed="${n === 2}">זוגות</button><button data-size="1" aria-pressed="${n === 1}">יחידים</button></div>
<div class="court ${n === 2 ? 'd' : ''}">${slots(0)}<div class="net"></div>${slots(n)}</div>
<div class="chips">${players().map(p => { const on = t.includes(p.id); return `<button class="chip" data-pick="${esc(p.id)}" aria-pressed="${on}">${on ? '<span class="hole"></span>' : av(p.id, 1)}${esc(p.n)}</button>`; }).join('')}</div>
<form class="addp" data-form="player"><input name="n" maxlength="24" autocomplete="off" placeholder="שם של שחקן חדש" aria-label="שם של שחקן חדש"><button class="b">הוספה</button></form>
<div style="flex:1"></div>${full && n === 2 ? '<button class="b" data-do="mix">ערבוב זוגות</button>' : ''}
<div class="row"><button class="b go" data-start="1" ${full ? '' : 'disabled'}>מתחילים לשחק</button><button class="b" data-start="0" ${full ? '' : 'disabled'}>רק להזין תוצאה</button></div></main>`;
  },
  match() {
    const m = docs[view.id]; if (!m || m.x) return '<main class="form"><button class="back" data-do="back">חזרה</button><p>המשחק הזה נמחק.</p></main>';
    const cur = m.s.at(-1) || [0, 0], w = m.live ? -2 : winner(m), won = k => m.s.filter(s => s[k] > s[1 - k]).length;
    const half = k => `<button class="half ${w === k ? 'won' : ''}" data-game="${k}" ${m.live ? '' : 'disabled'} aria-label="${m.live ? 'משחקון ל' : ''}${esc(team(k ? m.b : m.a))}, ${m.live ? +cur[k] : won(k)}">${avs(k ? m.b : m.a)}<strong>${teamT(k ? m.b : m.a)}</strong><em>${m.live ? +cur[k] : won(k)}</em><small>${m.live ? '' : w === k ? 'ניצחון' : w === -1 ? 'תיקו' : ''}</small></button>`;
    const snd = `<button class="snd" data-do="sound" aria-label="${FX.mute ? 'הפעלת צליל' : 'השתקת צליל'}"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${FX.mute ? '<path d="M17 9.5l5 5M22 9.5l-5 5"/>' : '<path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'}</svg></button>`;
    const sets = m.s.map(s => `<span><u class="${s[0] > s[1] ? 's' : ''}">${+s[0]}</u><u>:</u><u class="${s[1] > s[0] ? 's' : ''}">${+s[1]}</u></span>`).join('');
    return `<main class="full"><div style="display:flex;justify-content:space-between;align-items:center"><button class="back" data-do="back">חזרה</button><span style="font-weight:600">${m.live ? net === 'off' ? 'אין חיבור, נשמר בטלפון' : 'כולם רואים בלייב' : day(m.d)}</span>${snd}</div>
<div class="court ${m.a.length === 2 ? 'd' : ''}">${half(0)}<div class="net">${m.s.length ? sets : '<small>הקישו על הצד שלקח את המשחקון</small>'}</div>${half(1)}</div>
${m.live ? `<div class="row"><button class="b" data-do="undo" ${undo[view.id]?.length ? '' : 'disabled'}>ביטול הקשה</button><button class="b" data-do="edit">תיקון</button><button class="b go" data-do="end" ${m.s.length ? '' : 'disabled'}>סיום</button></div>`
  : '<div class="row"><button class="b" data-do="edit">תיקון</button><button class="b" data-do="share">שיתוף</button>' + (m.e && docs[m.e] ? `<button class="b go" data-do="eopen" data-i="${esc(m.e)}">לערב</button>` : '<button class="b go" data-do="again">משחק חוזר</button>') + '</div>'}</main>`;
  },
  edit() {
    const m = view.m, nums = (j, k) => { const v = m.s[j][k]; return `<div class="who">${avs(k ? m.b : m.a)}${teamT(k ? m.b : m.a)}</div><div class="nums">${[0, 1, 2, 3, 4, 5, 6, 7].map(x => `<button data-num="${j},${k},${x}" aria-pressed="${v === x}">${x}</button>`).join('')}<button data-num="${j},${k},+" aria-pressed="${v > 7}" aria-label="8 ומעלה">${v > 7 ? +v : '8+'}</button></div>`; };
    return `<main class="form"><div style="display:flex;justify-content:space-between;align-items:center"><button class="back" data-do="back">ביטול</button><h2>תוצאה</h2></div>
${m.s.map((s, j) => `<section class="set"><div><b>סט ${j + 1}</b>${m.s.length > 1 ? `<button class="bad" data-rmset="${j}">הסרת הסט</button>` : ''}</div>${nums(j, 0)}${nums(j, 1)}</section>`).join('')}
${m.s.length < 5 ? '<button class="b" data-do="addset">עוד סט</button>' : ''}
<label>תאריך<input type="date" name="d" value="${esc(m.d)}" max="${iso(new Date())}"></label>
<button class="b go" data-do="save">שמירת התוצאה</button>${!view.id ? '' : E.may() ? `<button class="bad" data-do="del">${view.sure ? 'בטוח? המשחק יימחק אצל כולם' : 'מחיקת המשחק'}</button>` : '<button class="bad" data-do="adm">רק המנהל יכול למחוק. לכניסת מנהל</button>'}</main>`;
  },
  player() {
    const i = view.id, ms = matches().filter(m => !m.live && [...m.a, ...m.b].includes(i)), P = {}, O = {}; let wins = 0;
    ms.forEach(m => { const k = m.b.includes(i) ? 1 : 0, w = winner(m) === k, l = winner(m) === 1 - k; wins += w; (k ? m.b : m.a).forEach(q => { if (q !== i) (P[q] ??= { q, n: 0, w: 0 }, P[q].n++, P[q].w += w); }); (k ? m.a : m.b).forEach(q => { (O[q] ??= { q, n: 0, w: 0 }, O[q].n++, O[q].w += l); }); });
    const best = o => Object.values(o).filter(r => r.w).sort((a, b) => b.w - a.w || a.n - b.n)[0];
    const p = best(P), o = best(O), used = matches().some(m => [...m.a, ...m.b].includes(i));
    const last = ms.slice(0, 7).map(m => { const w = winner(m); return w < 0 ? 'ת' : w === (m.b.includes(i) ? 1 : 0) ? 'נ' : 'ה'; }), arc = ms.length ? wins / ms.length * 484 : 0;
    return `<main class="form"><div class="hero" style="--c:${PAL[tone(i)]}"><button class="back" data-do="back">חזרה</button><div class="ring"><svg viewBox="0 0 168 168" fill="none" stroke-width="12"><circle cx="84" cy="84" r="77" stroke="rgba(12,31,61,.3)"/>${arc ? `<circle class="arc" cx="84" cy="84" r="77" stroke="#dcf046" stroke-linecap="round" stroke-dasharray="${arc} 500"/>` : ''}</svg>${av(i)}</div>
<h1>${esc(name(i))}</h1><p>${ms.length ? `${wins} ניצחונות מתוך ${ms.length}` : 'עוד בלי משחקים'}</p>${last.length ? `<div class="formline" aria-label="המשחקים האחרונים, החדש ראשון">${last.map(x => `<i class="${x === 'נ' ? 'w' : ''}">${x}</i>`).join('')}</div>` : ''}</div>
<dl>${p ? `<div><dt>הכי הרבה ניצחונות ביחד עם</dt><dd>${esc(name(p.q))}, ${p.w} מתוך ${p.n}</dd></div>` : ''}${o ? `<div><dt>הכי הרבה הפסדים מול</dt><dd>${esc(name(o.q))}, ${o.w} מתוך ${o.n}</dd></div>` : ''}</dl>
<div class="cols" role="group" aria-label="צבע">${PAL.map((c, j) => `<button data-color="${j}" style="--c:${c}" aria-label="צבע ${j + 1}" aria-pressed="${tone(i) === j}"></button>`).join('')}</div>
<form data-form="rename" class="addp"><input name="n" maxlength="24" value="${esc(name(i))}" aria-label="שם"><button class="b">שינוי שם</button></form>${used || !E.may() ? '' : '<button class="bad" data-do="delp">מחיקת השחקן</button>'}
<div style="margin-inline:-20px">${ms.slice(0, 20).map(card).join('')}</div></main>`;
  }
};
let shown, tapAt;
function draw() {
  app.innerHTML = okKey(key) ? S[view.n]() : top('טניס') + '<p class="empty sheet">צריך לפתוח את הקישור המלא שקיבלתם.</p>';
  FX.mount($('.scene'), $('.rally'));
  if (docs.m_credit?.by) $('.list')?.insertAdjacentHTML('beforeend', `<p class="by">${esc(docs.m_credit.by)}</p>`);
  const m = view.n === 'match' && docs[view.id];
  if (m && !m.x) { const was = shown; shown = { id: view.id, s: m.s, live: m.live }; if (was?.id === view.id) moved(was, m); } else shown = null;
}
// Plays what changed since the last draw, whether it was tapped here or on another phone.
function moved(was, m) {
  const sum = (s, k) => s.reduce((a, x) => a + x[k], 0), k = [0, 1].find(k => sum(m.s, k) === sum(was.s, k) + 1 && sum(m.s, 1 - k) === sum(was.s, 1 - k)), t = k ? m.b : m.a;
  if (m.live && k !== undefined) {
    const h = $(`[data-game="${k}"]`), a = h.getBoundingClientRect(), b = $(`[data-game="${1 - k}"]`).getBoundingClientRect();
    FX.hit({ x: b.x + b.width / 2, y: b.y + b.height / 2 }, tapAt || { x: a.x + a.width * .7, y: a.y + a.height * .6 }); FX.pop(h.querySelector('em'));
    if (done(m.s.at(-1))) setTimeout(() => { if (view.n !== 'match') return; FX.boom('סט!', team(t)); FX.burst([...t.map(i => PAL[tone(i)]), '#dcf046', '#fff']); }, 420);
  }
  if (was.live && !m.live) { const w = winner(m), t = w ? m.b : m.a; if (w < 0) FX.boom('תיקו', 'משחק צמוד'); else { FX.boom('ניצחון!', team(t)); FX.burst([...t.map(i => PAL[tone(i)]), '#dcf046', '#fff'], 150); } }
  tapAt = null;
}

// ---- actions ----
const save = (i, ch) => { const { id: _, ...m } = { ...docs[i], ...ch }; put(i, m); };
const share = async text => { try { if (navigator.share) return await navigator.share({ text }); await navigator.clipboard.writeText(text); toast('הועתק'); } catch (e) { if (e.name !== 'AbortError') toast('לא הצלחתי לשתף'); } };
const swap = v => { view = v; history.replaceState(v, ''); FX.flip(draw); };
const fresh = t => ({ n: 'new', size: t ? t.length / 2 : get('size', 2), t: t || Array(get('size', 2) * 2).fill(null) });
const D = {
  back,
  new: () => go(fresh()),
  invite: () => share('רישום המשחקים שלנו בטניס: ' + location.href),
  mix() { const t = [...view.t], was = [t[0], t[1]].sort().join(); do { t.sort(() => Math.random() - .5); } while ([t[0], t[1]].sort().join() === was || [t[2], t[3]].sort().join() === was); swap({ ...view, t }); },
  undo() { const s = undo[view.id]?.pop(); if (s) save(view.id, { s }); draw(); },
  end() { save(view.id, { live: false }); delete undo[view.id]; draw(); awake(); },
  sound() { FX.toggle(); draw(); },
  edit() { const m = structuredClone(docs[view.id]); if (!m.s.length) m.s = [[0, 0]]; go({ n: 'edit', id: view.id, m }); },
  addset() { const m = structuredClone(view.m); m.s.push([0, 0]); swap({ ...view, m }); },
  save() {
    const m = structuredClone(view.m); m.s = m.s.filter(s => s[0] || s[1]);
    if (!m.s.length) return toast('בחרו כמה משחקונים לקח כל צד');
    const i = view.id || view.nid || id('m'); put(i, m); delete undo[i];
    if (view.id || view.nid) back(); else go({ n: 'match', id: i }, true);
  },
  del() { if (!view.sure) return swap({ ...view, sure: 1 }); save(view.id, { x: 1 }); toast('המשחק נמחק. אפשר לשחזר אותו במסך הניהול'); go({ n: 'home' }, true); },
  delp() { save(view.id, { x: 1 }); back(); },
  again() { const m = docs[view.id]; go(fresh([...m.a, ...m.b])); },
  share() { const m = docs[view.id], w = winner(m), f = w === 1; share(`${w < 0 ? team(m.a) + ' סיימו בתיקו עם ' + team(m.b) : (f ? team(m.b) : team(m.a)) + ' ניצחו את ' + (f ? team(m.a) : team(m.b))}\n${m.s.map(s => f ? s[1] + ':' + s[0] : s[0] + ':' + s[1]).join(', ')}`); }
};
const E = Eve({ S, D, docs, esc, get, set, av, avs, team, teamT, name, players, matches, winner, put, id, iso, day, go, swap, draw, back, share, toast, bar, card, api, view: () => view });
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const x = b.dataset;
  if (x.do) D[x.do](x);
  else if (x.go) go({ n: x.go }, view.n !== 'home');
  else if (x.match) go({ n: 'match', id: x.match });
  else if (x.player) go({ n: 'player', id: x.player });
  else if ('pairs' in x) swap({ n: 'rank', pairs: x.pairs });
  else if (x.size) { set('size', +x.size); const t = view.t.filter(Boolean).slice(0, x.size * 2); while (t.length < x.size * 2) t.push(null); swap({ n: 'new', size: +x.size, t }); }
  else if (x.slot) { const t = [...view.t]; t[x.slot] = null; swap({ ...view, t }); }
  else if (x.pick) pick(x.pick);
  else if (x.start) {
    const n = view.size, m = { d: iso(new Date()), a: view.t.slice(0, n), b: view.t.slice(n), s: [], live: x.start === '1' };
    if (m.live) { const i = id('m'); put(i, m); go({ n: 'match', id: i }, true); } else go({ n: 'edit', m: { ...m, s: [[0, 0]] } }, true);
  }
  else if (x.game) {
    const m = docs[view.id], k = +x.game, s = structuredClone(m.s); (undo[view.id] ??= []).push(m.s);
    if (!s.length || done(s.at(-1))) s.push([0, 0]);
    s.at(-1)[k]++; save(view.id, { s }); tapAt = e.clientX ? { x: e.clientX, y: e.clientY } : null; draw(); navigator.vibrate?.(15);
  }
  else if (x.num) { const [j, k, v] = x.num.split(','), m = structuredClone(view.m); m.s[j][k] = v === '+' ? Math.max(8, Math.min(m.s[j][k] + 1, 30)) : +v; swap({ ...view, m }); }
  else if (x.color) { save(view.id, { c: +x.color }); draw(); }
  else if (x.rmset) { const m = structuredClone(view.m); m.s.splice(x.rmset, 1); swap({ ...view, m }); }
});
// Drag a player onto another spot to swap them.
app.addEventListener('pointerdown', e => {
  const b = e.target.closest('.slot.on'); if (!b) return; const from = +b.dataset.slot; let moved = false, over;
  const move = v => { const x = v.clientX - e.clientX, y = v.clientY - e.clientY; if (!moved && Math.hypot(x, y) < 8) return; moved = true; b.classList.add('drag'); b.style.transform = `translate(${x}px,${y}px) scale(1.08)`; b.style.pointerEvents = 'none'; const o = document.elementsFromPoint(v.clientX, v.clientY).map(q => q.closest('.slot')).find(q => q && q !== b); if (o !== over) { over?.classList.remove('over'); (over = o)?.classList.add('over'); } };
  const end = v => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!moved) return;
    app.addEventListener('click', q => q.stopImmediatePropagation(), { capture: true, once: true }); setTimeout(() => app.dispatchEvent(new Event('click')), 0);
    const t = [...view.t]; if (over && v.type === 'pointerup') { const to = +over.dataset.slot; [t[from], t[to]] = [t[to], t[from]]; FX.pock(.6); } swap({ ...view, t });
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
function pick(p) {
  const t = [...view.t], at = t.indexOf(p), free = t.indexOf(null);
  if (at >= 0) t[at] = null; else if (free >= 0) t[free] = p; else return toast('המגרש מלא. הקישו על שחקן כדי להוציא אותו');
  swap({ ...view, t });
}
app.addEventListener('change', e => { if (e.target.name === 'd' && e.target.value) swap({ ...view, m: { ...view.m, d: e.target.value } }); });
app.addEventListener('submit', e => {
  e.preventDefault(); const n = e.target.n.value.trim(), kind = e.target.dataset.form; if (!n) return;
  if (E.forms[kind]) return E.forms[kind](n);
  if (players().some(p => p.n === n && p.id !== view.id)) return toast('כבר יש שחקן בשם הזה');
  if (kind === 'rename') { save(view.id, { n }); draw(); return toast('השם שונה'); }
  const i = id('p'); put(i, { n }); view.t.includes(null) ? pick(i) : draw();
});

// ---- start ----
try { const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'), L = document.createElement('link'); g.fillStyle = '#2862b0'; g.fillRect(0, 0, 180, 180); g.fillStyle = '#fff'; g.fillRect(24, 0, 7, 180); g.fillStyle = '#dcf046'; g.beginPath(); g.arc(100, 90, 54, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(38, 90, 46, -.85, .85); g.stroke(); g.beginPath(); g.arc(162, 90, 46, Math.PI - .85, Math.PI + .85); g.stroke(); L.rel = 'apple-touch-icon'; L.href = c.toDataURL(); document.head.append(L); const F = L.cloneNode(); F.rel = 'icon'; document.head.append(F); } catch {}
if (history.state?.n) view = history.state; else history.replaceState(view, '');
draw(); sync();
navigator.serviceWorker?.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
})();
