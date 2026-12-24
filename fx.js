// Everything that moves: the court on the home screen, the flying ball, confetti and sound.
window.FX = (() => {
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('tennis.' + k); localStorage.setItem('tennis.' + k, v); } catch {} };
// Phones and computers that ask for less motion start still; one tap on the court turns motion on.
let calm = matchMedia('(prefers-reduced-motion:reduce)').matches && store('motion') !== '1';
document.documentElement.classList.toggle('calm', calm);
const make = (c, t) => { const e = document.createElement('div'); e.className = c; if (t) e.textContent = t; return e; };

// ---- sound ----
let mute = store('mute') === '1', ac;
function pock(v = 1) {
  if (mute) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(130, t + .07);
    g.gain.setValueAtTime(.45 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .13);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .14);
  } catch {}
}

// ---- match effects ----
function hit(from, to) {
  if (calm) return pock();
  const b = make('fball'), r = make('fring'); document.body.append(b);
  const at = (p, s) => `translate(${p.x}px,${p.y}px) scale(${s}) rotate(${s * 200}deg)`, mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  b.animate([{ transform: at(from, .7) }, { transform: at(mid, 2.3) }, { transform: at(to, 1) }], { duration: 300, easing: 'ease-in' }).onfinish = () => {
    pock(); r.style.left = to.x + 'px'; r.style.top = to.y + 'px'; document.body.append(r); setTimeout(() => r.remove(), 600);
    const up = { x: to.x + (to.x - from.x) * .25, y: to.y + (to.y - from.y) * .22 };
    b.animate([{ transform: at(to, 1) }, { transform: at(up, 1.5), opacity: 0 }], { duration: 320, easing: 'ease-out' }).onfinish = () => b.remove();
  };
}
function burst(colors, n = 90) {
  if (calm) return;
  const box = make('confetti'); document.body.append(box);
  for (let i = 0; i < n; i++) {
    const e = make(i % 4 ? '' : 'round'), a = Math.random() * 6.3, d = 120 + Math.random() * innerHeight * .5, x = Math.cos(a) * d * .7, y = Math.sin(a) * d - 120;
    e.style.background = colors[i % colors.length]; box.append(e);
    e.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${x}px,${y}px) rotate(${a * 200}deg)`, offset: .35, easing: 'ease-in' }, { transform: `translate(${x * 1.25}px,${y + innerHeight}px) rotate(${a * 700}deg)` }], { duration: 1700 + Math.random() * 1100, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
  }
  setTimeout(() => box.remove(), 2900);
}
function boom(title, sub) {
  document.querySelector('.boom')?.remove();
  const e = make('boom'); e.append(make('t', title), make('s', sub)); e.setAttribute('role', 'status'); document.body.append(e);
  setTimeout(() => e.remove(), 2200);
}
const clear = () => document.querySelectorAll('.boom,.confetti').forEach(e => e.remove());
const pop = e => calm || e?.animate([{ transform: 'translateY(-55%) scaleY(1.3)', opacity: 0 }, { transform: 'translateY(9%) scaleY(.86)', opacity: 1, offset: .55 }, { transform: 'none' }], { duration: 420, delay: 180, fill: 'backwards', easing: 'ease-out' });
// Things marked data-f glide from where they were to where the new screen puts them.
function flip(draw) {
  const was = {}; document.querySelectorAll('[data-f]').forEach(e => { was[e.dataset.f] = e.getBoundingClientRect(); });
  draw(); if (calm) return;
  document.querySelectorAll('[data-f]').forEach(e => {
    const a = was[e.dataset.f], b = e.getBoundingClientRect(); if (!a || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 3) return;
    const x = a.x + a.width / 2 - b.x - b.width / 2, y = a.y + a.height / 2 - b.y - b.height / 2;
    e.animate([{ transform: `translate(${x}px,${y}px) scale(${a.width / b.width})` }, { transform: `translate(${x * .35}px,${y * .35 - 26}px) scale(1.25)`, offset: .55 }, { transform: 'none' }], { duration: 430, easing: 'cubic-bezier(.3,.7,.3,1)' });
  });
}

// ---- the court on the home screen ----
const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'מגרש טניס. הקישו כדי לחבוט בכדור');
let W = 0, H = 0, back, f = 1, hz = 0, say, raf = 0, last = 0, trail = [], marks = [], flash = [];
let ball, play = false, count = 0, speed = 1, over = 0, near = 0, far = 0, swing = [0, 0];
const L = 23.77, N = L / 2, X = 5.485, S1 = 4.115;
const P = (x, y, z = 0) => { const d = y + 9, k = f / d; return [W / 2 + x * k, hz + (6.5 - z) * k, k]; };
const shoot = (toNear, x0, x1) => { ball = { n: toNear, x0, x1, t: 0, h: 1.6 + Math.random(), T: (toNear ? 1.25 : 1.15) / speed }; };
const spot = t => { const b = ball, tb = .7, y = b.n ? L - (L + 1.2) * t : L * t - 1.2 * (1 - t), x = b.x0 + (b.x1 - b.x0) * t; let z; if (t < tb) { const u = t / tb; z = (1 - u) + 4 * b.h * u * (1 - u); } else { const v = (t - tb) / (1 - tb); z = 4 * .8 * v * (1 - v) + v; } return [x, y, Math.max(0, z)]; };
function size() {
  const r = cv.parentNode.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1); if (!r.width) return;
  W = r.width; H = r.height; cv.width = W * q; cv.height = H * q; f = Math.min(290, W * .73); hz = H - 28 - f * .8;
  back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height; g.setTransform(q, 0, 0, q, 0, 0); scene(back.getContext('2d'), q);
}
function scene(c, q) {
  c.scale(q, q);
  const grad = (y0, y1, ...s) => { const a = c.createLinearGradient(0, y0, 0, y1); s.forEach((k, i) => a.addColorStop(i / (s.length - 1), k)); return a; };
  const poly = (p, fill) => { c.beginPath(); p.forEach(v => c.lineTo(...v)); c.closePath(); c.fillStyle = fill; c.fill(); };
  const top = hz + f * 6.5 / 47;
  c.fillStyle = grad(0, hz, '#050f24', '#173f7c', '#d99a6c'); c.fillRect(0, 0, W, H);
  poly([[0, hz - 42], [W * .22, hz - 20], [W * .78, hz - 20], [W, hz - 42], [W, top + 2], [0, top + 2]], '#122a4f');
  const cols = ['#e8b48c', '#d6e0ee', '#e5484d', '#dcf046', '#5b86c4', '#0b8173'];
  for (let i = 0; i < W * 1.3; i++) { const x = Math.random() * W, e = Math.max(0, Math.abs(x / W - .5) - .28) / .22, y0 = hz - 16 - e * 22; c.globalAlpha = .35 + Math.random() * .5; c.fillStyle = cols[i % 6]; c.beginPath(); c.arc(x, y0 + Math.random() * (top - y0 - 7), 1.3, 0, 7); c.fill(); }
  c.globalAlpha = 1; c.fillStyle = '#0c1f3d'; c.fillRect(0, top - 5, W, 8);
  [.08, .4].forEach(k => { const x = W * k, y = hz - 64; c.fillStyle = '#0c1f3d'; c.fillRect(x - 2, y, 4, 60); c.fillRect(x - 17, y - 9, 34, 13); for (let i = 0; i < 4; i++) { c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(x - 12 + i * 8, y - 2.5, 3, 0, 7); c.fill(); } const r = c.createRadialGradient(x, y, 2, x, y, 95); r.addColorStop(0, 'rgba(255,249,214,.65)'); r.addColorStop(1, 'rgba(255,249,214,0)'); c.fillStyle = r; c.fillRect(x - 95, y - 95, 190, 190); });
  c.fillStyle = grad(top, H, '#0f3a35', '#236a58'); c.fillRect(0, top, W, H - top);
  poly([P(-X, 0), P(X, 0), P(X, L), P(-X, L)], grad(P(0, L)[1], P(0, 0)[1], '#1b4c92', '#3778cf'));
  const glow = c.createRadialGradient(W / 2, P(0, 6)[1], 5, W / 2, P(0, 6)[1], W * .5); glow.addColorStop(0, 'rgba(255,255,255,.2)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = glow; c.fillRect(0, top, W, H - top);
  const line = (x0, y0, x1, y1, w = .07) => x0 === x1 ? poly([P(x0 - w, y0), P(x0 + w, y0), P(x1 + w, y1), P(x1 - w, y1)], '#fff') : poly([P(x0, y0 - w), P(x1, y0 - w), P(x1, y0 + w), P(x0, y0 + w)], '#fff');
  [-X, X, -S1, S1].forEach(x => line(x, 0, x, L)); line(-X, 0, X, 0, .1); line(-X, L, X, L, .13); line(-S1, N - 6.4, S1, N - 6.4); line(-S1, N + 6.4, S1, N + 6.4, .1); line(0, N - 6.4, 0, N + 6.4);
}
function netting() {
  const a = P(-X - .9, N), b = P(X + .9, N), h = a[2] * 1.02; g.fillStyle = 'rgba(12,31,61,.42)'; g.fillRect(a[0], a[1] - h, b[0] - a[0], h);
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = .6; g.beginPath(); for (let x = a[0]; x < b[0]; x += 5) { g.moveTo(x, a[1]); g.lineTo(x, a[1] - h); } for (let y = 0; y < h; y += 4) { g.moveTo(a[0], a[1] - y); g.lineTo(b[0], a[1] - y); } g.stroke();
  g.fillStyle = '#fff'; g.fillRect(a[0], a[1] - h - 1.5, b[0] - a[0], 3.5); g.fillStyle = '#0c1f3d'; g.fillRect(a[0] - 2, a[1] - h - 3, 3, h + 3); g.fillRect(b[0] - 1, a[1] - h - 3, 3, h + 3);
}
function racket(x, y, c, s, lit) {
  const p = P(x + .35, y, 1), r = p[2] * .52; g.save(); g.translate(p[0], p[1]); g.rotate(.5 - s * 1.5); g.scale(1, 1.22);
  if (lit) { g.shadowColor = '#dcf046'; g.shadowBlur = 24; }
  g.strokeStyle = '#0c1f3d'; g.lineWidth = r * .24; g.beginPath(); g.moveTo(0, r); g.lineTo(0, r * 2.2); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(.4, r * .03); g.beginPath();
  for (let i = -3; i < 4; i++) { const k = i * r / 4, m = Math.sqrt(r * r - k * k); g.moveTo(k, -m); g.lineTo(k, m); g.moveTo(-m, k); g.lineTo(m, k); } g.stroke();
  g.strokeStyle = c; g.lineWidth = r * .17; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.restore();
}
function tell(t) { if (say && say.textContent !== t) say.textContent = t; }
function frame(now) {
  raf = 0; if (!cv.isConnected || document.hidden) return;
  const dt = Math.min(.04, (now - last) / 1000 || 0); last = now;
  if (over > 0) { over -= dt; if (over <= 0) { play = false; speed = 1; tell('הקישו כדי לשחק'); shoot(true, 0, 1); } }
  else {
    const was = ball.t; ball.t += dt / ball.T;
    if (was < .7 && ball.t >= .7) { const s = spot(.7); marks.push([s[0], s[1], 1]); }
    if (!ball.n && ball.t >= 1) { swing[1] = 1; if (play) flash.push([Math.random() * W, hz - 6 - Math.random() * 14, 1]); shoot(true, ball.x1, (Math.random() - .5) * 7); }
    else if (ball.n && !play && ball.t >= 1) ret((Math.random() - .5) * 6);
    else if (ball.n && play && ball.t > 1.16) { over = 2; const best = +store('best') || 0; if (count > best) store('best', count); tell(count > best && count > 1 ? `שיא חדש: ${count} חבטות!` : count ? `${count} חבטות. השיא: ${Math.max(best, count)}` : 'פספוס! מקישים כשהכדור מגיע למחבט'); }
  }
  const s = spot(Math.min(ball.t, 1.16)), k = Math.min(1, dt * 7);
  near += ((ball.n ? ball.x1 : 0) - near) * k; far += ((ball.n ? 0 : ball.x1) - far) * k; swing = swing.map(v => Math.max(0, v - dt * 4));
  g.drawImage(back, 0, 0, W, H);
  flash = flash.filter(a => (a[2] -= dt * 3) > 0); flash.forEach(a => { g.fillStyle = `rgba(255,255,255,${a[2]})`; g.beginPath(); g.arc(a[0], a[1], 5 * a[2], 0, 7); g.fill(); });
  marks = marks.filter(a => (a[2] -= dt * 1.4) > 0); marks.forEach(a => { const p = P(a[0], a[1]); g.strokeStyle = `rgba(255,255,255,${a[2]})`; g.lineWidth = 2; g.beginPath(); g.ellipse(p[0], p[1], p[2] * (1.5 - a[2]) * .8, p[2] * (1.5 - a[2]) * .3, 0, 0, 7); g.stroke(); });
  racket(far, L, '#e5484d', swing[1]);
  const b = () => { if (over > 0) return; const p = P(...s), q = P(s[0], s[1]), r = Math.max(3, p[2] * .17); g.fillStyle = 'rgba(8,24,52,.35)'; g.beginPath(); g.ellipse(q[0], q[1], r * 1.1, r * .45, 0, 0, 7); g.fill();
    trail.push(p); if (trail.length > 9) trail.shift(); trail.forEach((a, i) => { g.fillStyle = `rgba(220,240,70,${i / 26})`; g.beginPath(); g.arc(a[0], a[1], r * (.4 + i / 15), 0, 7); g.fill(); });
    g.fillStyle = '#dcf046'; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * .16; g.beginPath(); g.arc(p[0] - r * 1.1, p[1], r, -.8, .8); g.stroke(); };
  if (s[1] > N) { b(); netting(); } else { netting(); b(); }
  racket(near, .2, '#fff', swing[0], play && !over && ball.n && ball.t > .74);
  if (!calm) raf = requestAnimationFrame(frame);
}
function ret(x) { swing[0] = 1; shoot(false, ball.x1, Math.max(-4, Math.min(4, x))); }
cv.addEventListener('pointerdown', e => {
  if (calm) { calm = false; store('motion', '1'); document.documentElement.classList.remove('calm'); tell('הקישו כדי לשחק'); last = performance.now(); raf ||= requestAnimationFrame(frame); return; }
  if (over > 0) return;
  if (!play) { play = true; count = 0; speed = .85; tell('עכשיו אתם! מקישים כשהמחבט נדלק'); pock(.4); if (!ball.n) return; if (ball.t < .74) return; }
  if (ball.n && ball.t > .74) { count++; speed = Math.min(2, .85 + count * .05); const r = cv.getBoundingClientRect(); ret(((e.clientX - r.left) / W - .5) * 9); pock(.8); tell(count === 1 ? 'חבטה ראשונה!' : `${count} ברצף`); }
  else swing[0] = 1;
});
function mount(el, label) {
  if (!el) return; say = label; el.prepend(cv); clear(); if (!ball) shoot(false, 0, 2);
  if (play && !over) tell(`${count} ברצף`); else if (!over) tell(calm ? 'הקישו להפעלת אנימציות' : 'הקישו כדי לשחק');
  const r = el.getBoundingClientRect(); if (r.width !== W || r.height !== H) size(); say.style.top = hz - 10 + 'px';
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}
addEventListener('resize', () => { if (cv.isConnected) { size(); raf ||= requestAnimationFrame(frame); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && cv.isConnected) raf ||= requestAnimationFrame(frame); });
return { hit, burst, boom, clear, pop, flip, mount, pock, get calm() { return calm; }, get mute() { return mute; }, toggle() { mute = !mute; store('mute', mute ? '1' : '0'); pock(); } };
})();
