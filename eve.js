// Tennis evenings (fair rounds for whoever came), the manager code and restoring deleted matches.
window.Eve = A => {
const { S, D, docs, esc, get, set, av, avs, team, teamT, name, players, matches, winner, put, id, iso, day, go, swap, draw, back, share, toast, bar, card, api } = A;
const evening = i => docs[i]?.p && !docs[i].x ? docs[i] : null;
const evenings = () => Object.keys(docs).filter(i => i[0] === 'e' && evening(i)).sort().reverse();
const mid = (e, r, c) => 'm_' + e.slice(2) + 'r' + String(r).padStart(2, '0') + 'c' + c;
const here = e => e.p.map((_, i) => i).filter(i => !(e.o || []).includes(i));
const played = i => matches().filter(m => m.e === i && !m.live);
const head = (t, b) => `<div style="display:flex;justify-content:space-between;align-items:center"><button class="back" data-do="back">${b}</button><h2>${t}</h2></div>`;

// ---- rounds ----
// Four on a court play doubles; two play singles. Three players share one court and take turns.
const sides = g => g.length === 4 ? [g.slice(0, 2), g.slice(2)] : [[g[0]], [g[1]]];
const fit = n => Math.max(1, Math.min(4, Math.floor(n / 4) + (n % 4 > 1)));
const courts = (n, c) => { const r = []; while (r.length < c && n > 1) { r.push(n > 3 ? 4 : 2); n -= r.at(-1); } return r; };
const sum = a => a.reduce((x, y) => x + y, 0);
const count = e => { const n = e.p.map((_, i) => e.b?.[i] || 0); e.r.forEach(r => r.forEach(g => g.forEach(i => n[i]++))); return n; };
// Whoever played least goes on first. Then the draw with the fewest repeated partners and opponents, and the closest teams.
function next(e) {
  const n = count(e), on = here(e), K = courts(on.length, e.c), P = {}, O = {}, solo = e.p.map(() => 0), last = e.p.map(() => -1), key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
  e.r.forEach((r, j) => r.forEach(g => { const [A1, B1] = sides(g); g.forEach(i => { last[i] = j; if (g.length === 2) solo[i]++; }); if (A1[1] !== undefined) [A1, B1].forEach(x => P[key(...x)] = (P[key(...x)] || 0) + 1); A1.forEach(a => B1.forEach(b => O[key(a, b)] = (O[key(a, b)] || 0) + 1)); }));
  const W = {}; matches().filter(m => !m.live).forEach(m => { const w = winner(m); [m.a, m.b].forEach((t, s) => t.forEach(i => { const q = W[i] ??= [1, 2]; q[1]++; q[0] += w === s; })); });
  const skill = i => { const q = W[e.p[i]] || [1, 2]; return q[0] / q[1]; };
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const set = mix([...on]).sort((a, b) => n[a] - n[b] || last[a] - last[b]).slice(0, sum(K));
  let best, low = Infinity;
  for (let t = 0; t < 2500; t++) {
    mix(set); let cost = 0, at = 0; const r = [];
    for (const q of K) { const g = set.slice(at, at += q), [x, y] = sides(g); if (q === 4) cost += [x, y].reduce((s, t) => s + (P[key(...t)] || 0) ** 2 * 20, 0); else cost += sum(g.map(i => solo[i] ** 2 * 6)); x.forEach(a => y.forEach(b => cost += (O[key(a, b)] || 0) ** 2 * 4)); cost += Math.abs(sum(x.map(skill)) - sum(y.map(skill))) * 3; r.push(g); }
    if (cost < low) { low = cost; best = r; }
  }
  return best;
}
function table(i) {
  const e = docs[i], T = {}; e.p.forEach(p => T[p] = { p, n: 0, w: 0, g: 0 });
  played(i).forEach(m => { const w = winner(m), g = m.s.reduce((a, s) => a + s[0] - s[1], 0); [m.a, m.b].forEach((t, k) => t.forEach(p => { const r = T[p]; if (r) { r.n++; r.w += w === k; r.g += k ? -g : g; } })); });
  return Object.values(T).filter(r => r.n).sort((a, b) => b.w - a.w || b.g - a.g || a.n - b.n);
}
const wins = n => n === 1 ? 'ניצחון אחד' : n ? n + ' ניצחונות' : 'בלי ניצחון';

// ---- screens ----
S.eset = () => {
  const v = A.view(), t = v.t, max = fit(t.length), c = Math.min(v.c, max), on = sum(courts(t.length, c)), off = t.length - on;
  return `<main class="full pick">${head('מי הגיע?', 'ביטול')}<p class="big">${t.length === 1 ? 'שחקן אחד' : t.length ? t.length + ' שחקנים' : 'סמנו את מי שהגיע'}</p>
<div class="chips">${players().map(p => `<button class="chip who1" data-do="eat" data-p="${esc(p.id)}" aria-pressed="${t.includes(p.id)}">${av(p.id)}${esc(p.n)}</button>`).join('')}</div>
<form class="addp" data-form="guest"><input name="n" maxlength="24" autocomplete="off" placeholder="שם של שחקן חדש" aria-label="שם של שחקן חדש"><button class="b">הוספה</button></form>
<div><p style="font-weight:700;margin-bottom:8px">כמה מגרשים?</p><div class="seg">${[1, 2, 3, 4].map(x => `<button data-do="ecourts" data-c="${x}" aria-pressed="${c === x}" ${x > max ? 'disabled' : ''}>${x}</button>`).join('')}</div></div>
<div style="flex:1"></div><p class="hint">${t.length < 2 ? 'צריך לפחות 2 שחקנים' : `${courts(t.length, c).map(q => q === 4 ? 'זוגות' : 'יחידים').join(', ')}${off === 1 ? '. אחד נח בכל סבב, ומתחלפים' : off ? `. ${off} נחים בכל סבב, ומתחלפים` : ''}`}</p>
<button class="b go" data-do="ego" ${t.length < 2 ? 'disabled' : ''}>${v.id ? 'שמירה' : 'מתחילים את הערב'}</button></main>`;
};
S.eve = () => {
  const i = A.view().id, e = evening(i); if (!e) return `<main class="form"><button class="back" data-do="back">חזרה</button><p>הערב הזה נמחק.</p></main>`;
  const T = table(i), on = here(e), ms = e.r.map((r, j) => r.map((_, c) => { const m = docs[mid(i, j, c)]; return m && !m.x ? { ...m, id: mid(i, j, c) } : null; }));
  const free = !e.done && ms.every(r => r.every(m => m && !m.live)), lastNew = !e.done && ms.at(-1).every(m => !m);
  const pod = [1, 0, 2].filter(j => T[j]).map(j => `<button class="p${j + 1}" data-player="${esc(T[j].p)}">${av(T[j].p)}<span class="nm">${esc(name(T[j].p))}</span><span class="bl"><em>${T[j].w}</em><small>${T[j].w === 1 ? 'ניצחון' : 'ניצחונות'}</small></span></button>`).join('');
  const court = (g, j, c) => {
    const m = ms[j][c], [a, b] = sides(g).map(t => t.map(i => e.p[i]));
    if (m) return `<div class="ctn">מגרש ${c + 1}</div>` + card(m);
    return `<div class="ctn">מגרש ${c + 1}</div><div class="ct"><div class="vs"><span>${avs(a)}${teamT(a)}</span><i>נגד</i><span>${avs(b)}${teamT(b)}</span></div>${e.done ? '' : `<div class="row"><button class="b go" data-do="em" data-r="${j}" data-c="${c}" data-l="1">מתחילים</button><button class="b" data-do="em" data-r="${j}" data-c="${c}" data-l="0">רק תוצאה</button></div>`}</div>`;
  };
  const rounds = e.r.map((r, j) => { const rest = on.filter(x => !r.flat().includes(x)); return `<section><div class="day rd"><span>סבב ${j + 1}</span>${lastNew && j === e.r.length - 1 ? '<button data-do="eshuffle">ערבוב מחדש</button>' : ''}</div>${r.map((g, c) => court(g, j, c)).join('')}${j === e.r.length - 1 && rest.length && !e.done ? `<p class="rest">נחים בסבב הזה: ${rest.map(x => esc(name(e.p[x]))).join(', ')}</p>` : ''}</section>`; }).reverse().join('');
  return `<header class="stage"><button class="back" data-do="ehome">חזרה</button><h1>${e.done ? 'סיכום הערב' : 'ערב טניס'}</h1><p class="sub">${day(e.d)}, ${on.length} שחקנים, ${e.c === 1 ? 'מגרש אחד' : e.c + ' מגרשים'}</p>${pod ? `<div class="pod">${pod}</div>` : ''}</header><main class="list sheet">
${e.done ? `<div class="pad stack"><button class="b go" data-do="eshare">שליחת הסיכום לקבוצה</button><button class="b" data-do="ereopen">ממשיכים לשחק</button></div>` : free ? `<div class="pad stack"><button class="b go" data-do="enext">הסבב הבא</button></div>` : ''}
${rounds}${T.length > 3 ? `<p class="day">טבלת הערב</p>${T.slice(3).map((r, j) => `<button class="k" style="--w:${100 * r.w / r.n}%" data-player="${esc(r.p)}"><b>${j + 4}</b>${av(r.p)}<span>${esc(name(r.p))}</span><small>${r.w} מתוך ${r.n}</small><em>${r.w}</em></button>`).join('')}` : ''}
<div class="pad stack" style="padding-top:26px">${e.done ? '' : `${free ? '' : '<button class="b" data-do="enext">עוד סבב, בלי לחכות</button>'}<button class="b" data-do="ewho">מי הגיע ומי הלך</button><button class="b" data-do="eend" ${T.length ? '' : 'disabled'}>סיום הערב</button>`}${may() ? `<button class="bad" data-do="edel">${A.view().sure ? 'בטוח? המשחקים עצמם יישארו' : 'מחיקת הערב'}</button>` : ''}</div></main>` + bar();
};
S.adm = () => {
  const gone = Object.entries(docs).filter(([i, d]) => i[0] === 'm' && d.x && d.a?.length && d.s).map(([i, d]) => ({ ...d, id: i })).sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id)).slice(0, 40);
  const form = (h, p, b) => `<div class="set"><p style="font-weight:700">${h}</p><p class="hint" style="margin:4px 0 12px;text-align:start">${p}</p><form class="addp" data-form="code"><input class="code" name="n" minlength="4" maxlength="12" autocomplete="off" autocapitalize="off" placeholder="קוד מנהל" aria-label="קוד מנהל"><button class="b">${b}</button></form></div>`;
  return `<main class="form">${head('ניהול', 'חזרה')}
${get('code', '') ? `<div class="set"><p style="font-weight:700">הטלפון הזה מחובר כמנהל</p><p class="hint" style="margin:4px 0 12px;text-align:start">רק מי שיש לו את הקוד יכול למחוק משחקים.</p><button class="b" data-do="admout" style="width:100%">יציאה ממצב מנהל</button></div>` : get('lock', false) ? form('כניסת מנהל', 'רק מי שיש לו את הקוד יכול למחוק משחקים.', 'כניסה') : form('קביעת קוד מנהל', 'בחרו קוד של 4 עד 12 תווים, לא סיסמה שמשמשת אתכם במקום אחר. מרגע שיש קוד, רק מי שיש לו אותו יכול למחוק.', 'קביעה')}
<h2 style="font-size:34px;margin-top:10px">משחקים שנמחקו</h2>
${gone.length ? gone.map(m => `<div class="gone"><p class="hint" style="text-align:start">${day(m.d)}</p>${card(m).replace('<button class="live"', '<button class="m"').replace('data-match', 'disabled data-off')}<button class="b" data-do="restore" data-i="${esc(m.id)}">שחזור</button></div>`).join('') : '<p class="hint" style="text-align:start">אין משחקים שנמחקו. משחק שיימחק יופיע כאן, ואפשר יהיה להחזיר אותו.</p>'}</main>`;
};
const may = () => !get('lock', false) || !!get('code', '');

// ---- actions ----
const upd = (i, ch) => put(i, { ...docs[i], ...ch });
Object.assign(D, {
  enew() { const l = evenings()[0], t = l ? here(docs[l]).map(x => docs[l].p[x]).filter(p => docs[p] && !docs[p].x) : []; go({ n: 'eset', t, c: l ? docs[l].c : 1 }); },
  eopen(x) { go({ n: 'eve', id: x.i }); },
  ehome() { go({ n: 'home' }, true); },
  eat(x) { const v = A.view(), t = v.t.includes(x.p) ? v.t.filter(p => p !== x.p) : [...v.t, x.p]; FX.pock(.35); swap({ ...v, t }); },
  ecourts(x) { swap({ ...A.view(), c: +x.c }); },
  ego() {
    const v = A.view(), c = Math.min(v.c, fit(v.t.length));
    if (!v.id) { const i = id('e'), e = { d: iso(new Date()), p: v.t, o: [], b: {}, c, r: [] }; e.r = [next(e)]; put(i, e); return go({ n: 'eve', id: i }, true); }
    const e = structuredClone(docs[v.id]), n = count(e), low = Math.min(...here(e).map(i => n[i])), was = here(e).map(i => e.p[i]);
    e.p.push(...v.t.filter(p => !e.p.includes(p))); e.o = e.p.map((p, i) => v.t.includes(p) ? -1 : i).filter(i => i >= 0); e.c = c;
    v.t.filter(p => !was.includes(p)).forEach(p => { const i = e.p.indexOf(p); e.b = { ...e.b, [i]: (e.b?.[i] || 0) + Math.max(0, low - (n[i] || 0)) }; });
    put(v.id, e); toast('עודכן. השינוי ייכנס בסבב הבא'); back();
  },
  ewho() { const i = A.view().id, e = docs[i]; go({ n: 'eset', id: i, t: here(e).map(x => e.p[x]), c: e.c }); },
  enext() { const i = A.view().id, e = docs[i]; if (here(e).length < 2) return toast('צריך לפחות 2 שחקנים'); if (e.r.length > 30) return toast('הגעתם ל-31 סבבים. אפשר לפתוח ערב חדש'); upd(i, { r: [...e.r, next(e)] }); FX.pock(); draw(); scrollTo({ top: 0, behavior: 'smooth' }); },
  eshuffle() { const i = A.view().id, e = docs[i], r = e.r.slice(0, -1); upd(i, { r: [...r, next({ ...e, r })] }); FX.pock(); draw(); },
  em(x) {
    const i = A.view().id, e = docs[i], g = e.r[x.r][x.c], n = mid(i, x.r, x.c), was = docs[n]; if (was && !was.x) return go({ n: 'match', id: n });
    const [a, b] = sides(g).map(t => t.map(i => e.p[i])), m = { d: e.d, a, b, s: [], live: x.l === '1', e: i };
    if (m.live) { put(n, m); go({ n: 'match', id: n }); } else go({ n: 'edit', nid: n, m: { ...m, s: [[0, 0]] } });
  },
  eend() { const i = A.view().id, w = table(i)[0]; upd(i, { done: true }); draw(); scrollTo(0, 0); FX.boom('אלוף הערב', name(w.p)); FX.burst(['#ecd6a2', '#dcf046', '#fff', '#b98d3e'], 150); },
  ereopen() { upd(A.view().id, { done: false }); draw(); },
  eshare() { const i = A.view().id, T = table(i); share(`ערב טניס, ${new Date(docs[i].d + 'T12:00').toLocaleDateString('he-IL')}\nאלוף הערב: ${name(T[0].p)}\n\n${T.map((r, j) => `${j + 1}. ${name(r.p)}, ${wins(r.w)} מתוך ${r.n}`).join('\n')}`); },
  edel() { const v = A.view(); if (!v.sure) return swap({ ...v, sure: 1 }); upd(v.id, { x: 1 }); go({ n: 'home' }, true); },
  adm() { go({ n: 'adm' }); },
  admout() { localStorage.removeItem('tennis.code'); draw(); },
  restore(x) { const { x: _, ...m } = docs[x.i]; put(x.i, m); toast('המשחק חזר'); draw(); }
});
const forms = {
  guest(n) { const v = A.view(); if (players().some(p => p.n === n)) return toast('כבר יש שחקן בשם הזה'); const i = id('p'); put(i, { n }); swap({ ...v, t: [...v.t, i] }); },
  async code(n) {
    if (n.length < 4) return toast('הקוד צריך להיות באורך 4 תווים לפחות');
    try {
      const j = await api(get('lock', false) ? { since: 1e12, code: n } : { since: 1e12, setCode: n }); set('lock', j.locked);
      if (j.admin) { set('code', n); toast('הטלפון הזה מחובר כמנהל'); } else toast(j.locked ? 'הקוד לא נכון. אחרי 10 טעויות צריך לחכות 10 דקות' : 'הקוד לא נשמר. נסו שוב');
      draw();
    } catch { toast('צריך חיבור לאינטרנט בשביל זה'); }
  }
};
// The evening card on the home screen, and the link to a past evening next to its date.
const banner = () => {
  const i = evenings().find(i => !docs[i].done && Date.now() - new Date(docs[i].d + 'T12:00') < 1.5 * 864e5), T = i && table(i)[0];
  return i ? `<button class="evb on" data-do="eopen" data-i="${esc(i)}"><span class="ball"></span><span><b>ערב הטניס בעיצומו</b><small>סבב ${docs[i].r.length}${T ? ', מוביל: ' + esc(name(T.p)) : ''}</small></span></button>`
    : `<button class="evb" data-do="enew"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 20c0-4 2-6.500 5-6.500s5 2.500 5 6.500M12 20c0-4 2-6.500 5-6.500s5 2.500 5 6.500"/></svg><span><b>ערב טניס חדש</b><small>סבבים מסודרים לכל מי שהגיע</small></span></button>`;
};
const link = d => { const i = evenings().find(i => docs[i].d === d && docs[i].done); return i ? `<button data-do="eopen" data-i="${esc(i)}">סיכום הערב</button>` : ''; };
return { banner, link, forms, may };
};
