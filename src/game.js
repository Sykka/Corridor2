// Mini Corridor 2 — affichage, interface et commandes.
// Les règles du jeu sont dans src/core.js (partagé avec le serveur) ; ce fichier ne fait que les afficher.
(function () {
'use strict';
const C = window.Corridor2Core, F = window.CORRIDOR2_FONT, R = C.R;

// ---------- points d'intégration (voir README) : à définir avant de charger ce script ----------
const CFG = Object.assign({ container: '#mini-corridor-2', seed: null, getSeed: null, submitScore: null,
  canPlay: null, onCannotPlay: null, onGameStart: null, onGameEnd: null }, window.MiniCorridor2Config || {});
const root = typeof CFG.container === 'string' ? document.querySelector(CFG.container) : CFG.container;
if (!root) { console.error('[MiniCorridor2] conteneur introuvable :', CFG.container); return; }
root.classList.add('mc2'); if (window.CORRIDOR2_BG) root.classList.add('mc2-space'); // fond étoilé : habillage « espace »

const DEFAULT_SEED = 'mini-corridor-2', CORAL = '#e3756a';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = 'ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Quicksand,Nunito,system-ui,-apple-system,"Segoe UI",sans-serif';
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

// ---------- réglages du joueur (purement visuels : sans effet sur la partie ni sur le replay) ----------
// Mêmes teintes que Mini Corridor 1. fond = parois, tunnel = intérieur, edge = liseré lumineux des parois.
const PALETTES = [
  { n: 'Vert', fond: '#8ed64e', tunnel: '#73b134', edge: '#ffffff' }, { n: 'Bleu', fond: '#86cdf2', tunnel: '#4fa3dc', edge: '#ffffff' },
  { n: 'Violet', fond: '#bfa6ec', tunnel: '#8f6fd4', edge: '#ffffff' }, { n: 'Orange', fond: '#ffbd70', tunnel: '#f08c2e', edge: '#ffffff' },
  { n: 'Rose', fond: '#ffb0cb', tunnel: '#e6789f', edge: '#ffffff' }, { n: 'Gris', fond: '#c9c9c9', tunnel: '#9b9b9b', edge: '#ffffff' },
  { n: 'Vert sombre', fond: '#1c3311', tunnel: '#3e6b21', edge: '#8ed64e', dark: 1 }, { n: 'Bleu sombre', fond: '#10223a', tunnel: '#25507c', edge: '#86cdf2', dark: 1 },
  { n: 'Violet sombre', fond: '#221838', tunnel: '#4a3479', edge: '#bfa6ec', dark: 1 }, { n: 'Orange sombre', fond: '#3a2210', tunnel: '#7c4816', edge: '#ffbd70', dark: 1 },
  { n: 'Rose sombre', fond: '#3a1324', tunnel: '#7c2b4e', edge: '#ffb0cb', dark: 1 }, { n: 'Gris sombre', fond: '#1b1b1b', tunnel: '#3c3c3c', edge: '#c9c9c9', dark: 1 }];
const SIZES = [['Petite', 9], ['Moyenne', 12], ['Grande', 16]];
const DEFAULT_SET = { pal: 'Vert sombre', score: 'entier', pos: 'haut', taille: 12, sens: 'droite', masque: 0 }; // score : 'entier' (1234) ou 'reduit' (1.2K) ; pos : 'haut' (à côté des contacts restants) ou 'vaisseau' (derrière la flamme)
let SET = Object.assign({}, DEFAULT_SET, load('mini-corridor-2-settings', {}));
// opacité du tunnel : part du fond étoilé masquée à l'intérieur du tunnel, en % (0 = fond visible, réglage d'origine ; 100 = fond caché). Purement visuel
const mask = () => `rgba(15,0,84,${(Math.min(Math.max(+SET.masque || 0, 0), 100) / 100).toFixed(3)})`;
// Avec le fond étoilé (src/bg.js) : un seul habillage, blanc sur le violet nuit du fond ; le choix de couleur est masqué.
const SPACE = window.CORRIDOR2_BG ? { n: 'Espace', fond: '#0f0054', tunnel: '#2a1c7a', edge: '#ffffff', dark: true } : null;
const pal = () => SPACE || PALETTES.find(p => p.n === SET.pal) || PALETTES[6];
const rgb = h => h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number); // '#rrggbb' ou 'rgb(r,g,b)'
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };

const DEFAULT_KEYS = { up: 'ArrowUp', down: 'ArrowDown', boost: ' ', shield: 'Shift', pause: 'Escape', restart: 'r' };
let BIND = Object.assign({}, DEFAULT_KEYS, load('mini-corridor-2-keys', {})), waiting = null;
const normKey = k => k.length === 1 ? k.toLowerCase() : k;
const KEYNAME = { ' ': 'Espace', Enter: 'Entrée', Escape: 'Échap', ArrowUp: 'Flèche haut', ArrowDown: 'Flèche bas', ArrowLeft: 'Flèche gauche',
  ArrowRight: 'Flèche droite', Shift: 'Maj', Control: 'Ctrl', Alt: 'Alt', AltGraph: 'Alt Gr', Backspace: 'Retour arrière',
  CapsLock: 'Verr. maj', Delete: 'Suppr', Insert: 'Inser', Home: 'Début', End: 'Fin', PageUp: 'Page haut', PageDown: 'Page bas' };
const keyName = k => KEYNAME[k] || (k.length === 1 ? k.toUpperCase() : k);

// ---------- lettres « Alba » (police d'origine du jeu) ----------
// La police n'a ni « K » ni « V » : dessinés dans son style (traits arrondis, même épaisseur).
const FI = {}; F.c.forEach((c, i) => { FI[String.fromCharCode(c)] = i; });
const XG = { K: { adv: 33, d: 'M6.2 -32.65L6.2 -3.45M27 -32.65L9.5 -18L27 -3.45' }, V: { adv: 36, d: 'M5 -32.65L17.2 -3.45L29.4 -32.65' } };
const EM = 51.2, advU = ch => XG[ch] ? XG[ch].adv : FI[ch] === undefined ? EM * 0.3 : F.adv[FI[ch]];
const albaWidth = (str, size) => { let w = 0; for (const ch of str) w += advU(ch); return w * size / EM; };
const P2D = {}, path2d = d => P2D[d] || (P2D[d] = new Path2D(d));
function albaDraw(str, x, y, size, color, align) { // align : 'left' (défaut), 'right', 'center'
  const s = size / EM, w = albaWidth(str, size);
  x -= align === 'right' ? w : align === 'center' ? w / 2 : 0;
  for (const ch of str) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    if (XG[ch]) { ctx.strokeStyle = color; ctx.lineWidth = 6.9; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(path2d(XG[ch].d)); }
    else if (FI[ch] !== undefined) { ctx.fillStyle = color; ctx.fill(path2d(F.g[FI[ch]]), 'evenodd'); }
    ctx.restore(); x += advU(ch) * s;
  }
}
function albaSVG(str) { // même lettrage en SVG, pour l'interface ; couleur = « color » CSS du parent
  let x = 0, g = '';
  for (const ch of str) {
    if (XG[ch]) g += `<path transform="translate(${x} 0)" d="${XG[ch].d}" fill="none" stroke="currentColor" stroke-width="6.9" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if (FI[ch] !== undefined) g += `<path transform="translate(${x} 0)" d="${F.g[FI[ch]]}" fill="currentColor" fill-rule="evenodd"/>`;
    x += advU(ch);
  }
  return `<svg class="mc2-alba" viewBox="0 -44 ${x.toFixed(1)} 62" style="aspect-ratio:${x.toFixed(1)}/62" aria-hidden="true"><g transform="translate(0 4)" style="color:rgba(0,0,0,.28)">${g}</g><g>${g}</g></svg>`;
}
const fmtScore = v => SET.score === 'entier' ? String(v) : (Math.floor(Math.max(v, 0) / 100) / 10).toFixed(1) + 'K';

// ---------- interface (HTML) ----------
root.innerHTML = `<canvas aria-label="Mini Corridor 2"></canvas>
<div class="mc2-ui mc2-home">
  <div class="mc2-logo" role="img" aria-label="Mini Corridor"><div class="l">${albaSVG('Mini')}</div><div class="l">${albaSVG('Corridor')}</div></div>
  <p class="mc2-tag">Pilotez, accélérez, ne touchez pas les parois.</p>
  <div class="mc2-row"><button class="mc2-btn primary" data-act="play">Jouer</button><button class="mc2-btn" data-act="options">Options</button></div>
</div>
<div class="mc2-ui mc2-options" hidden>
  <div class="mc2-tabs" role="tablist">
    <button class="mc2-tab" role="tab" data-tab="regles">Règles</button><button class="mc2-tab" role="tab" data-tab="controles">Contrôles</button><button class="mc2-tab" role="tab" data-tab="affichage">Affichage</button>
  </div>
  <div class="mc2-pane" data-pane="regles"><ul class="mc2-rules">
    <li><i>–</i><span>Guidez le vaisseau dans le tunnel et accélérez pour marquer des points. Rester immobile rapporte moins.</span></li>
    <li><i>–</i><span>Par moments, quand vous accélérez, une ligne apparaît au centre du tunnel : suivez-la pour augmenter votre multiplicateur de points.</span></li>
    <li><i>–</i><span>Le bouclier rend invincible aux chocs. Il ne sert qu'une fois par partie.</span></li>
    <li class="hot"><i>!</i><span>Un contact fait perdre des points. Au troisième, le vaisseau est détruit : la partie s'arrête et votre score est enregistré.</span></li>
    <li class="hot"><i>!</i><span>Régulièrement, le tunnel se resserre jusqu'à la zone claire ou se divise en deux, de plus en plus longtemps.</span></li>
    <li class="mc2-credit"><b></b><span>Jeu non officiel imaginé par Sykka pour Frutiparc Revival, inspiré d'un jeu de Frutiparc 1</span></li>
  </ul></div>
  <div class="mc2-pane" data-pane="controles"><div class="mc2-keys">
    <label><span>Monter</span><button class="mc2-key" data-key="up"></button></label><label><span>Accélérer</span><button class="mc2-key" data-key="boost"></button></label>
    <label><span>Descendre</span><button class="mc2-key" data-key="down"></button></label><label><span>Bouclier</span><button class="mc2-key" data-key="shield"></button></label>
    <label><span>Pause</span><button class="mc2-key" data-key="pause"></button></label><label><span>Recommencer</span><button class="mc2-key" data-key="restart"></button></label>
  </div></div>
  <div class="mc2-pane" data-pane="affichage"><div class="mc2-disp"><div class="mc2-form">
    <span>Score</span><div class="mc2-seg"><button data-set="score" data-v="entier">Entier (1234)</button><button data-set="score" data-v="reduit">Réduit (1.2K)</button></div>
    <span>Position du score</span><div class="mc2-seg"><button data-set="pos" data-v="haut">En haut</button><button data-set="pos" data-v="vaisseau">Derrière le vaisseau</button></div>
    <span data-if="vaisseau">Taille du score</span><div class="mc2-seg" data-if="vaisseau">${SIZES.map(([l, v]) => `<button data-set="taille" data-v="${v}">${l}</button>`).join('')}</div>
    <span>Sens du jeu</span><div class="mc2-seg"><button data-set="sens" data-v="droite">Vers la droite →</button><button data-set="sens" data-v="gauche">← Vers la gauche</button></div>
    <span${SPACE ? '' : ' hidden'}>Opacité du tunnel</span><input class="mc2-range" type="range" min="0" max="100" step="5" data-range="masque" aria-label="Opacité du tunnel"${SPACE ? '' : ' hidden'}>
    <span${SPACE ? ' hidden' : ''}>Couleur</span><div class="mc2-sws"${SPACE ? ' hidden' : ''}>${PALETTES.map(p => `<button class="mc2-sw" data-set="pal" data-v="${p.n}" title="${p.n}" aria-label="${p.n}" style="background:${p.fond};--t:${p.tunnel}"></button>`).join('')}</div>
  </div><canvas class="mc2-prev" aria-label="Aperçu de l'affichage choisi"></canvas></div></div>
  <div class="mc2-foot"><button class="mc2-btn" data-act="defaults">Par défaut</button><button class="mc2-btn primary" data-act="back">Retour</button></div>
</div>
<div class="mc2-ui mc2-pause" hidden><div class="mc2-card">
  <div class="mc2-title"></div>
  <div class="mc2-col"><button class="mc2-btn primary" data-act="resume">Reprendre</button><button class="mc2-btn" data-act="restart">Recommencer</button><button class="mc2-btn" data-act="menu">Menu principal</button></div>
</div></div>
<div class="mc2-ui mc2-end" hidden><div class="mc2-card">
  <div class="mc2-title"></div>
  <div class="mc2-score"><span class="num"></span><span class="unit">points</span></div>
  <div class="mc2-row"><button class="mc2-btn primary" data-act="play">Rejouer</button><button class="mc2-btn" data-act="menu">Menu</button></div>
</div></div>`;
const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
const cv = $('canvas'); let ctx = cv.getContext('2d'); // ctx change le temps de dessiner l'aperçu des options
const UI = { home: $('.mc2-home'), options: $('.mc2-options'), end: $('.mc2-end') }, PAUSE_UI = $('.mc2-pause');
$('.mc2-pause .mc2-title').innerHTML = albaSVG('Pause');

let screen = 'home', tab = 'regles', dirty = true;
function setScreen(s) {
  screen = s; waiting = null;
  for (const k in UI) UI[k].hidden = k !== s;
  PAUSE_UI.hidden = true;
  if (s === 'options') renderOptions();
  if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
  dirty = true;
}
function applyTheme() {
  const p = pal(), ink = p.dark ? '#f3f6ee' : '#18201a', st = root.style;
  st.setProperty('--mc2-fond', p.fond); st.setProperty('--mc2-fond-rgb', rgb(p.fond).join(','));
  st.setProperty('--mc2-edge', p.edge); st.setProperty('--mc2-edge-rgb', rgb(p.edge).join(','));
  st.setProperty('--mc2-on-edge', p.dark ? p.fond : mix(p.tunnel, '#000000', 0.45)); // texte du bouton principal
  st.setProperty('--mc2-ink', ink); st.setProperty('--mc2-ink-rgb', rgb(ink).join(','));
  dirty = true;
}
function renderOptions() {
  $$('.mc2-tab').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  $$('.mc2-pane').forEach(p => { p.hidden = p.dataset.pane !== tab; });
  $$('.mc2-key').forEach(b => { const w = waiting === b.dataset.key; b.textContent = w ? 'Appuyez sur une touche…' : keyName(BIND[b.dataset.key]); b.classList.toggle('wait', w); });
  $$('[data-set]').forEach(b => b.setAttribute('aria-pressed', String(SET[b.dataset.set]) === b.dataset.v));
  $$('[data-range]').forEach(i => { i.value = SET[i.dataset.range]; i.style.setProperty('--p', (100 * i.value / i.max) + '%'); });
  $$('[data-if]').forEach(e => { e.hidden = SET.pos !== e.dataset.if; }); drawPreview(); // la taille ne se règle que pour le score derrière le vaisseau
  $('[data-act=defaults]').hidden = tab === 'regles';
}
root.addEventListener('input', e => { // curseurs : réglage en direct, sans reconstruire le panneau
  const i = e.target; if (!i.dataset || !i.dataset.range) return;
  SET[i.dataset.range] = +i.value; i.style.setProperty('--p', (100 * i.value / i.max) + '%'); save('mini-corridor-2-settings', SET); dirty = true; drawPreview();
});
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
  const d = b.dataset;
  if (d.act === 'play' || d.act === 'restart') start();
  else if (d.act === 'resume') resume();
  else if (d.act === 'options') { tab = 'regles'; setScreen('options'); }
  else if (d.act === 'back' || d.act === 'menu') goHome();
  else if (d.act === 'defaults') {
    if (tab === 'controles') { BIND = Object.assign({}, DEFAULT_KEYS); save('mini-corridor-2-keys', BIND); }
    else { SET = Object.assign({}, DEFAULT_SET); save('mini-corridor-2-settings', SET); applyTheme(); }
    waiting = null; renderOptions();
  }
  else if (d.tab) { tab = d.tab; waiting = null; renderOptions(); }
  else if (d.key) { waiting = waiting === d.key ? null : d.key; renderOptions(); }
  else if (d.set) { SET[d.set] = d.set === 'taille' ? +d.v : d.v; save('mini-corridor-2-settings', SET); applyTheme(); renderOptions(); }
});

// ---------- partie en cours ----------
let run = null, frameMs = 1000 / 60;
let scores = load('mini-corridor-2-scores25', []);
function goHome() { run = null; setScreen('home'); }
// Pause : le jeu est figé mais reste visible derrière la fenêtre. À la reprise, compte à rebours de 3 s, jeu toujours figé.
// Le temps passé en pause (compte à rebours compris) est déclaré dans les statistiques : pauses, pauseTime.
function pause() {
  const r = run; if (!r || screen !== 'game' || r.S.done || r.paused || r.resumeLeft > 0) return;
  r.paused = true; r.pauses++; r.pauseAt = performance.now(); keys = {}; PAUSE_UI.hidden = false; dirty = true;
}
function resume() {
  const r = run; if (!r || !r.paused) return;
  r.paused = false; r.resumeLeft = 3; PAUSE_UI.hidden = true; keys = {}; dirty = true;
  if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
}
async function start() { // boutons « Jouer » et « Rejouer »
  if (CFG.canPlay) { let ok = true; try { ok = await CFG.canPlay(); } catch (e) { ok = false; }
    if (!ok) { CFG.onCannotPlay && CFG.onCannotPlay(); return; } }
  let seed = CFG.seed != null ? CFG.seed : DEFAULT_SEED;
  if (CFG.getSeed) { try { const s2 = await CFG.getSeed(); if (s2 != null) seed = s2; } catch (e) { console.error('[MiniCorridor2] getSeed', e); } }
  run = { S: C.create(seed), seed, tm: [], inp: [], oldTimer: performance.now(), lag: frameMs, clientMs: 0, maxDt: 0,
    frozen: false, freezeAt: 0, paused: false, resumeLeft: 0, pauses: 0, pauseMs: 0, pauseAt: 0 };
  keys = {}; resetFx(); setScreen('game');
  CFG.onGameStart && CFG.onGameStart({ seed });
}
// Statistiques envoyées avec le score (contrôle de vitesse + replay, voir README)
function stats(r) {
  let sum = 0; for (const t of r.tm) sum += t;
  return { game: R.GAME, rules: R.RULES, seed: r.seed, hits: r.S.hits, frames: r.tm.length, simTime: +(sum / 1e4 / 24).toFixed(3),
    clientTime: +(r.clientMs / 1000).toFixed(3), maxDt: Math.round(r.maxDt), pauses: r.pauses, pauseTime: +(r.pauseMs / 1000).toFixed(3), replay: { tm: r.tm.slice(), inp: r.inp.join('') } };
}
function localRank(sc) {
  scores.push(sc); scores.sort((a, b) => b - a); scores = scores.slice(0, 50); save('mini-corridor-2-scores25', scores);
  return scores.indexOf(sc) + 1;
}
async function onFin(r) { // vaisseau détruit : fin de partie, le score est pris en l'état et envoyé, puis panneau de fin
  const sc = r.S.finalScore, st = stats(r), t0 = performance.now(); let pos;
  if (CFG.submitScore) { try { pos = await CFG.submitScore(sc, st); } catch (e) { console.error('[MiniCorridor2] submitScore', e); } }
  if (pos === undefined || pos === null) pos = localRank(sc);
  CFG.onGameEnd && CFG.onGameEnd({ result: 'fin', score: sc, position: pos, stats: st });
  setTimeout(() => { if (run === r) showEnd({ score: sc }); }, Math.max(0, 750 - (performance.now() - t0))); // on laisse voir l'explosion
}
function showEnd(e) {
  $('.mc2-end .mc2-title').innerHTML = albaSVG('Fin de partie'); // (le titre de la carte de fin, pas celui de la fenêtre de pause)
  $('.mc2-end .mc2-score .num').innerHTML = albaSVG(String(e.score));
  setScreen('end');
}

// Une image : mesure du temps (comme l'original : retard lissé, rattrapé sur les images suivantes), puis core.step
function advance(now) {
  const r = run, S = r.S;
  const clag = now - r.oldTimer; r.oldTimer = now; r.lag = r.lag * 0.95 + clag * 0.05;
  const tmInt = Math.round(r.lag * 24 / 1000 * 1e4);
  const playing = !S.gameover;
  const inp = playing ? (keys[BIND.up] ? 1 : 0) | (keys[BIND.down] ? 2 : 0) | (keys[BIND.boost] ? 4 : 0) | (keys[BIND.shield] ? 16 : 0) : 0;
  if (!S.done) { r.tm.push(tmInt); r.inp.push(inp.toString(32)); r.clientMs += clag; if (clag > r.maxDt) r.maxDt = clag; }
  C.step(S, tmInt, inp);
  for (const ev of S.ev) {
    if (ev === 'hit') { fx.shake = 4; fx.flash = 1; burst(S.ship.x + 6, S.ship.y, 12); }
    else if (ev === 'dead') { fx.shake = 7; fx.flash = 1; burst(S.ship.x + 6, S.ship.y, 30); r.freezeAt = now + 900; onFin(r); }
    else if (ev === 'line_up') fx.up = 1; // jauge de ligne pleine : les bords du tunnel passent brièvement au blanc
  }
  if (S.done && now >= r.freezeAt) r.frozen = true;
}

// ---------- effets visuels (hors règles : n'utilisent jamais le générateur aléatoire du jeu) ----------
let fx;
function resetFx() {
  fx = { t: 0, shake: 0, flash: 0, up: 0, parts: [], trail: [], streaks: [] };
  for (let i = 0; i < 26; i++) fx.streaks.push({ x: Math.random() * R.W, u: Math.random() * 2 - 1, v: 0.5 + Math.random() * 0.8 });
}
resetFx();
function burst(x, y, n) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 5, life = 350 + Math.random() * 450;
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, r: 0.8 + Math.random() * 1.6, c: Math.random() < 0.5 ? CORAL : '#ffffff' }); }
}
function updateFx(dt, S) {
  const fr = dt * 24 / 1000, speed = S.scrollSpeed + S.vitx;
  fx.t += dt / 1000; fx.shake *= Math.exp(-dt / 90); fx.flash = Math.max(0, fx.flash - dt / 380); fx.up = Math.max(0, fx.up - dt / 600);
  for (const s of fx.streaks) { s.x -= speed * s.v * fr; if (s.x < -40) { s.x = R.W + Math.random() * 60; s.u = Math.random() * 2 - 1; s.v = 0.5 + Math.random() * 0.8; } }
  for (const p of fx.trail) p.x -= speed * fr;
  if (S.ship.alive && !S.gameover) { fx.trail.push({ x: S.ship.x + 1, y: S.ship.y }); if (fx.trail.length > 16) fx.trail.shift(); } else fx.trail.shift();
  for (const p of fx.parts) { p.x += (p.vx - speed * 0.35) * fr; p.y += p.vy * fr; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; }
  fx.parts = fx.parts.filter(p => p.life > 0);
}

// ---------- dessin ----------
// Visuel du vaisseau : image de src/ship.js si elle est là, sinon la flèche blanche. Dessiné nez à droite (x = 13,5), dans une boîte de 16 px de long sur 15 de haut quelle que soit sa forme.
const SHIP = window.CORRIDOR2_SHIP ? Object.assign(new Image(), { src: window.CORRIDOR2_SHIP }) : null, SHIP_L = 16, SHIP_H = 15;
function shipBody() {
  if (SHIP && SHIP.complete && SHIP.naturalWidth) { const sc = Math.min(SHIP_L / SHIP.naturalWidth, SHIP_H / SHIP.naturalHeight), len = SHIP.naturalWidth * sc, hh = SHIP.naturalHeight * sc;
    ctx.drawImage(SHIP, 13.5 - len, -hh / 2, len, hh); return; }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(12.5, 0); ctx.lineTo(-0.5, -6); ctx.lineTo(2.6, 0); ctx.lineTo(-0.5, 6); ctx.closePath(); ctx.fill();
}
function drawShip(x, y, rot, alpha, flame, scale, boost) { // boost (0 à 1) : la flamme s'allonge un court instant
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180); if (scale) ctx.scale(scale, scale); ctx.globalAlpha = alpha;
  if (flame) { // réacteur ; boost : la flamme triple de longueur et s'élargit un bref instant
    const bo = boost || 0, l = (SHIP ? 9 + Math.random() * 6 : 7 + Math.random() * 4) * (1 + 5 * bo), w = 1 + 0.9 * bo; // avec l'image : flamme plus longue et plus vive
    ctx.fillStyle = SHIP ? 'rgba(70,238,232,.85)' : 'rgba(255,255,255,.5)'; if (SHIP) ctx.translate(-2.2, 0); // turquoise, comme la verrière du vaisseau
    ctx.beginPath(); ctx.moveTo(2.6, 0); ctx.lineTo(0.9, (SHIP ? -3.9 : -3.3) * w); ctx.lineTo(-l, 0); ctx.lineTo(0.9, (SHIP ? 3.9 : 3.3) * w); ctx.fill(); // part du creux arrière du vaisseau, sans vide
    ctx.fillStyle = SHIP ? '#e2fffd' : '#ffffff'; ctx.beginPath(); ctx.moveTo(2.6, 0); ctx.lineTo(1.67, -1.8 * w); ctx.lineTo(-l * (0.5 + 0.2 * bo), 0); ctx.lineTo(1.67, 1.8 * w); ctx.fill(); if (SHIP) ctx.translate(2.2, 0);
  }
  ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 3 * cv.width / R.W; ctx.shadowOffsetY = cv.width / R.W;
  shipBody();
  ctx.restore();
}
// Fond étoilé de src/bg.js s'il est là (sinon fond uni du thème). Il défile lentement, plus lentement que le tunnel.
const BG = window.CORRIDOR2_BG ? Object.assign(new Image(), { src: window.CORRIDOR2_BG }) : null;
const DECOR = (window.CORRIDOR2_DECOR || []).map(e => Object.assign(new Image(), { src: e.src, hh: e.h }));
const DECOR_GAP = 700; // un élément tous les 700 px de fond (≈ 9 s à pleine vitesse)
const dhash = (k, s) => { let t = Math.imul(k + 1, 0x9e3779b1) ^ Math.imul(s + 7, 0x85ebca6b); t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d); t ^= t >>> 13; return (t >>> 0) / 4294967296; };
let homeT = 0; // horloge de l'accueil, en secondes
// Accueil : l'illustration et le fond sont fixes. Deux choses vivent, lentement :
// - les traits lumineux peints du tunnel, dont l'éclat oscille (six calques « lueur » de src/home.js, chacun à son rythme : bords du tunnel et traits de l'intérieur) ;
// - un panache qui ondule sur chaque flamme des réacteurs.
const HOME_GLOW = (window.CORRIDOR2_HOME_GLOW || []).map(src => Object.assign(new Image(), { src }));
function homeLife(t, w, h) { // dans le repère de l'illustration (son centre, axe du vaisseau vers le haut)
  ctx.globalCompositeOperation = 'lighter';
  HOME_GLOW.forEach((im, i) => { if (!(im.complete && im.naturalWidth)) return;
    const o = 0.5 + 0.5 * Math.sin(t * [0.9, 1.25, 0.7, 1.05, 0.8, 1.4][i % 6] + i * 2.1), a = (i < 3 ? 1.5 : 1.3) * o * o; // bords : effet marqué ; intérieur : turquoise et violets
    ctx.globalAlpha = Math.min(a, 1); ctx.drawImage(im, -w / 2, -h / 2, w, h);
    if (a > 1) { ctx.globalAlpha = a - 1; ctx.drawImage(im, -w / 2, -h / 2, w, h); } }); // au-delà de 100 % : une seconde passe
  ctx.save(); ctx.scale(w / 560, w / 560); // (positions des réacteurs mesurées pour une illustration de 560 de large)
  for (const ex of [-17.6, 17.6]) { // panache lent : longueur et ondulation, plus un halo à la sortie de la tuyère
    const f = 0.5 + 0.5 * Math.sin(t * 5.2 + ex) * Math.sin(t * 2.1 + ex * 2), y0 = 109, len = 24 + 10 * f + 2.5 * Math.sin(t * 8.5 + ex), wob = 1.7 * Math.sin(t * 3.1 + ex);
    const gr = ctx.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, `rgba(${TURQ},.75)`); gr.addColorStop(0.5, `rgba(${TURQ},.3)`); gr.addColorStop(1, `rgba(${TURQ},0)`);
    ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(ex - 5, y0); ctx.quadraticCurveTo(ex - 3.8 + wob, y0 + len * 0.6, ex + wob * 1.6, y0 + len);
    ctx.quadraticCurveTo(ex + 3.8 + wob, y0 + len * 0.6, ex + 5, y0); ctx.closePath(); ctx.fill();
    const hl = ctx.createRadialGradient(ex, y0 + 2, 0, ex, y0 + 2, 10 + 3 * f); hl.addColorStop(0, `rgba(210,255,252,${(0.4 + 0.3 * f).toFixed(3)})`); hl.addColorStop(1, 'rgba(70,238,232,0)');
    ctx.fillStyle = hl; ctx.fillRect(ex - 14, y0 - 12, 28, 28);
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
const HOMEIMG = window.CORRIDOR2_HOME ? Object.assign(new Image(), { src: window.CORRIDOR2_HOME, onload: () => { dirty = true; } }) : null;
function drawBg(S, live, plain) { // plain : étoiles seules, sans galaxies ni planètes
  if (!(BG && BG.complete && BG.naturalWidth)) return false;
  const w = R.H * BG.naturalWidth / BG.naturalHeight, off = live ? (S.dist * 0.08) % w : 0;
  for (let x = -off; x < R.W; x += w - 0.5) ctx.drawImage(BG, x, 0, w, R.H);
  if (DECOR.length && !plain) { // galaxies et planètes : un peu plus proches que les étoiles (elles défilent un peu plus vite), purement décoratives
    const o = live ? S.dist * 0.11 : (0.3 + 0.5 * dhash(0, 3)) * DECOR_GAP - 320; // accueil : le premier élément est visible, à droite
    for (let k = Math.floor((o - 160) / DECOR_GAP), k1 = Math.floor((o + R.W + 160) / DECOR_GAP); k <= k1; k++) { if (k < 0) continue;
      const im = DECOR[(k + Math.floor(k / DECOR.length)) % DECOR.length]; // ordre varié, jamais deux fois de suite le même if (!(im.complete && im.naturalWidth)) continue;
      const h = im.hh * (0.85 + 0.3 * dhash(k, 2)), wd = h * im.naturalWidth / im.naturalHeight;
      const x = (k + 0.3 + 0.5 * dhash(k, 3)) * DECOR_GAP - o, y = 8 + dhash(k, 4) * (R.H - 16 - h);
      ctx.drawImage(im, x - wd / 2, y, wd, h); } // opaques (les étoiles ne ressortent pas à travers), mais teintés dans le violet du fond
  }
  return true;
}
// Texte dessiné dans la scène : en sens « vers la gauche » la scène est en miroir, on remet le texte à l'endroit autour de x
function unflip(flip, x, fn) { if (!flip) return fn(); ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); fn(); ctx.restore(); }
function drawScene(S, live) {
  const k = cv.width / R.W, P = pal(), flip = live && SET.sens === 'gauche'; // sens du jeu : simple miroir de l'affichage, le jeu est le même
  const baseT = () => { ctx.setTransform(k, 0, 0, k, 0, 0); if (flip) { ctx.translate(R.W, 0); ctx.scale(-1, 1); } };
  baseT(); ctx.globalAlpha = 1;
  ctx.fillStyle = P.fond; ctx.fillRect(0, 0, R.W, R.H);
  const homeArt = !live && HOMEIMG && HOMEIMG.complete && HOMEIMG.naturalWidth;
  const starry = drawBg(S, live, homeArt);
  if (homeArt) { // accueil et options : l'illustration, légèrement de biais, à droite du titre
    const w = 420, h = w * HOMEIMG.naturalHeight / HOMEIMG.naturalWidth; // presque toute l'illustration est visible
    const t = homeT, anim = screen === 'home' && !REDUCED;
    ctx.save(); ctx.translate(268, 94); ctx.rotate(6 * Math.PI / 180); ctx.drawImage(HOMEIMG, -w / 2, -h / 2, w, h);
    if (anim) homeLife(t, w, h);
    ctx.restore();
    return;
  }
  const shade = ctx.createLinearGradient(0, 0, 0, R.H), dk = P.dark ? 0.3 : 0.12; // parois plus sombres vers les bords
  shade.addColorStop(0, `rgba(0,0,0,${dk})`); shade.addColorStop(0.5, 'rgba(0,0,0,0)'); shade.addColorStop(1, `rgba(0,0,0,${dk})`);
  if (!starry) { ctx.fillStyle = shade; ctx.fillRect(0, 0, R.W, R.H); }

  ctx.save();
  if (live && fx.shake > 0.05 && !REDUCED) ctx.translate((Math.random() - 0.5) * 2 * fx.shake, (Math.random() - 0.5) * 2 * fx.shake);
  // dézoom pendant une bifurcation : la vue s'élargit (ancrée à gauche, centrée en hauteur) pour montrer le tunnel élargi
  const wf = live ? S.wq * S.wq * (3 - 2 * S.wq) : 0, zoom = 1 - (1 - R.FORK_ZOOM) * wf, XR = R.W / zoom + 12;
  if (zoom < 1) { ctx.translate(0, R.H / 2); ctx.scale(zoom, zoom); ctx.translate(0, -R.H / 2); }
  // tunnel : exactement la bande utilisée pour les contacts (centre ± demi-largeur)
  const half = Math.max(C.width(S), 0) / 2, xs = [], ys = [];
  for (let x = -12; x <= XR; x += 4) { xs.push(x); ys.push(C.centerY(S, x)); }
  const band = hw => { ctx.beginPath(); for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i], ys[i] - hw);
    for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], ys[i] + hw); ctx.closePath(); };
  band(half); if (starry && SET.masque > 0) { ctx.fillStyle = mask(); ctx.fill(); } // le fond étoilé s'efface dans le tunnel, selon le réglage du joueur
  ctx.fillStyle = starry ? 'rgba(255,255,255,.13)' : P.tunnel; ctx.fill(); // sur fond étoilé : voile blanc transparent, les étoiles restent visibles
  // zone plus claire = largeur du tunnel pendant un resserrement ; les bords plus sombres sont ceux qui se referment
  if (wf < 1) { band(Math.max(C.narrow(S), 0) / 2); ctx.globalAlpha = 1 - wf; // (elle s'efface pendant une bifurcation : une seule teinte dans les deux voies)
    ctx.fillStyle = starry ? 'rgba(255,255,255,.09)' : P.dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.13)'; ctx.fill(); ctx.globalAlpha = 1; }
  const playing = !S.gameover;
  if (live && !REDUCED) { // filets de vitesse
    ctx.beginPath();
    for (const s of fx.streaks) { const len = 5 + (S.scrollSpeed + S.vitx) * s.v * 0.7, o = s.u * half * 0.82;
      ctx.moveTo(s.x, C.centerY(S, s.x) + o); ctx.lineTo(s.x + len, C.centerY(S, s.x + len) + o); }
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.stroke();
  }
  // liseré des parois : vire au corail à l'approche et pendant un resserrement, et à chaque contact
  const ph = C.phase(S), pulse = 0.5 + 0.5 * Math.sin(fx.t * 9);
  const hot = live ? Math.max(fx.flash, S.q, S.fork && playing ? 1 : 0, ph.warn && playing ? pulse * 0.85 : 0) : 0, ec = mix(mix(P.edge, CORAL, hot), '#ffffff', live ? 0.85 * fx.up * (2 - fx.up) : 0); // + flash blanc doux quand le multiplicateur de ligne monte
  ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.strokeStyle = ec; ctx.shadowColor = ec; ctx.shadowBlur = (P.dark ? 7 : 3) * k;
  for (const sg of [-1, 1]) { ctx.beginPath(); for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i], ys[i] + sg * half); ctx.stroke(); }
  ctx.shadowBlur = 0;
  if (live) { // bifurcation : îlot central, de la couleur de l'extérieur du tunnel, avec le même liseré que les parois
    const ix = [], it = [], ib = [];
    for (let x = -4; x <= XR; x += 4) { const h = C.island(S, x, -1); if (h > 0) { const c = C.centerY(S, x); ix.push(x); it.push(c - h); ib.push(c + C.island(S, x, 1)); } }
    if (ix.length > 1) {
      ctx.beginPath(); for (let i = 0; i < ix.length; i++) ctx.lineTo(ix[i], it[i]);
      for (let i = ix.length - 1; i >= 0; i--) ctx.lineTo(ix[i], ib[i]); ctx.closePath();
      if (starry) { ctx.save(); ctx.clip(); baseT(); drawBg(S, live); ctx.restore(); } // l'îlot laisse voir le fond étoilé
      else { ctx.fillStyle = P.fond; ctx.fill(); ctx.fillStyle = `rgba(0,0,0,${P.dark ? 0.12 : 0.05})`; ctx.fill(); }
      ctx.strokeStyle = ec; ctx.shadowColor = ec; ctx.shadowBlur = (P.dark ? 7 : 3) * k; ctx.stroke(); ctx.shadowBlur = 0;
    }
  }

  const sh = S.ship, shown = sh.alive && !S.gameover;
  if (live && sh.flamme && playing) { // ligne du multiplicateur, visible seulement quand on accélère : une file de chevrons turquoise
    // (rien à voir avec une paroi : pas de trait continu ni de blanc). Plus vive quand le vaisseau est dessus.
    const on = C.onLine(S), step = 13, x0 = step - (S.dist % step);
    ctx.beginPath();
    for (let x = x0; x <= XR; x += step) { if (!C.lineAt(S, x)) continue;
      const c = C.centerY(S, x), b = C.centerY(S, x - 3.2); ctx.moveTo(x - 3.2, b - 3); ctx.lineTo(x, c); ctx.lineTo(x - 3.2, b + 3); }
    ctx.strokeStyle = `rgba(${TURQ},${on ? 1 : 0.6})`; ctx.lineWidth = on ? 1.9 : 1.4; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
  }
  if (live && fx.trail.length > 1) { // sillage
    ctx.lineCap = 'butt';
    for (let i = 1; i < fx.trail.length; i++) { const a = i / fx.trail.length, p0 = fx.trail[i - 1], p1 = fx.trail[i];
      ctx.strokeStyle = `rgba(255,255,255,${(0.34 * a).toFixed(3)})`; ctx.lineWidth = 0.8 + 2.6 * a;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
  }
  const scoreCol = () => fx.flash > 0 ? `rgba(240,90,70,${(0.75 + 0.25 * fx.flash).toFixed(3)})` : C.idle(S) && playing ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.85)';
  if (live && shown && playing && !(S.count > 0)) { // score derrière le vaisseau si le joueur l'a choisi (dessous s'il n'y a pas la place), et multiplicateur au-dessus
    const sz = SET.taille, txt = fmtScore(Math.round(S.score)), wd = albaWidth(txt, sz);
    let x = sh.x - 20, y = sh.y + sz * 0.36; // un peu en retrait, derrière la flamme if (x - wd < 2) { x = Math.max(sh.x + 6, wd + 2); y = sh.y + 8 + sz * 0.75; }
    const slow = C.idle(S) && !S.gameover; // malus d'immobilité : score terni
    const fac = slow ? R.IDLE_MULT : 1; // « ×0.5 » au-dessus du vaisseau quand le malus d'immobilité s'applique
    if (SET.pos === 'vaisseau') unflip(flip, x, () => albaDraw(txt, x, y, sz, fx.flash > 0 ? `rgba(240,90,70,${(0.75 + 0.25 * fx.flash).toFixed(3)})` : slow ? 'rgba(255,255,255,.38)' : 'rgba(255,255,255,.75)', flip ? 'left' : 'right')); // en miroir, le texte part dans l'autre sens
    if (fac !== 1) unflip(flip, sh.x + 4, () => { ctx.font = `800 9px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = fac < 1 ? CORAL : P.edge; ctx.fillText('×' + fac, sh.x + 4, sh.y - 11); ctx.textAlign = 'left'; });
  }
  if (live && shown && S.shield > 0 && !(S.shield < 24 && Math.floor(S.shield / 3) % 2 === 0)) { // bouclier actif (clignote la dernière seconde)
    ctx.beginPath(); ctx.arc(sh.x + 5.5, sh.y, 11.5, 0, 6.3); ctx.fillStyle = `rgba(${TURQ},.14)`; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(${TURQ},.9)`; ctx.stroke(); }
  if (shown) drawShip(sh.x, sh.y, sh.rot, live && playing && S.inv > 0 && Math.floor(S.inv / 2.5) % 2 === 0 ? 0.3 : 1, sh.flamme, sh.scale, live ? Math.pow(Math.max(0, (fx.up - 0.25) / 0.75), 1.5) : 0); // coup de boost (≈ 0,45 s, très marqué au départ) quand le multiplicateur de ligne monte
  for (const p of fx.parts) { ctx.globalAlpha = Math.max(p.life / p.max, 0); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore(); ctx.setTransform(k, 0, 0, k, 0, 0); // les repères du haut ne sont jamais en miroir

  if (live && !S.done) { // repères : contacts restants, jauge du prochain resserrement
    hudLeft(S, Math.round(S.score), scoreCol());
    const gx = 150, gw = 100, gy = 8.5, gh = 4, gc = ph.squeezed ? CORAL : ph.warn ? mix(P.edge, CORAL, pulse) : P.edge;
    ctx.fillStyle = P.dark ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, gh / 2); ctx.fill();
    const g = Math.min(Math.max(ph.gauge, 0), 1);
    if (g > 0.01) { ctx.fillStyle = gc; ctx.beginPath(); ctx.roundRect(gx, gy, Math.max(gw * g, gh), gh, gh / 2); ctx.fill(); }
    ctx.fillStyle = gc; ctx.beginPath();
    if (ph.fork) { // pictogramme « deux voies » : deux triangles vers la droite, l'un au-dessus de l'autre
      for (const y of [gy - 0.6, gy + gh + 0.6]) { ctx.moveTo(gx - 11.5, y - 2.4); ctx.lineTo(gx - 5.5, y); ctx.lineTo(gx - 11.5, y + 2.4); ctx.closePath(); }
    } else { // pictogramme « les parois se rapprochent »
      ctx.moveTo(gx - 12, gy - 2.5); ctx.lineTo(gx - 5, gy - 2.5); ctx.lineTo(gx - 8.5, gy + 1.3); ctx.closePath();
      ctx.moveTo(gx - 12, gy + gh + 2.5); ctx.lineTo(gx - 5, gy + gh + 2.5); ctx.lineTo(gx - 8.5, gy + gh - 1.3); ctx.closePath();
    }
    ctx.fill();
    { // jauge du multiplicateur de ligne, en haut à droite : se remplit quand on est sur la ligne
      const lx = 318, lw = 50, on = C.onLine(S), f = S.lineFill / R.LINE_FILL;
      ctx.fillStyle = P.dark ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.roundRect(lx, gy, lw, gh, gh / 2); ctx.fill();
      ctx.globalAlpha = on ? 1 : 0.7;
      if (f > 0.01) { ctx.fillStyle = `rgb(${TURQ})`; ctx.beginPath(); ctx.roundRect(lx, gy, Math.max(lw * f, gh), gh, gh / 2); ctx.fill(); } // turquoise, comme la ligne
      ctx.font = `800 9px ${FONT}`; ctx.fillStyle = `rgb(${TURQ})`; ctx.fillText('×' + S.lineMult, lx + lw + 6, gy + gh + 1.2); ctx.globalAlpha = 1;
    }
    const cd = run && run.S === S && run.resumeLeft > 0 ? run.resumeLeft * 24 : S.count; // compte à rebours de départ, ou de reprise après une pause
    if (cd > 0) {
      const n = Math.ceil(cd / 24) || 1, fr = cd / 24 - (n - 1);
      ctx.globalAlpha = Math.min(1, 0.35 + fr); albaDraw(String(n), R.W / 2, 118, 58 * (1 + 0.25 * fr), '#ffffff', 'center'); ctx.globalAlpha = 1;
    }
  }
}
// Décor fixe de l'accueil et des options : un tunnel en courbe, le vaisseau lancé
const HOME = (() => {
  const S = C.create('accueil'), x = 252; S.tunnel = [118, 150, 124, 70, 92, 80]; S.scMod = -40; S.base = 92;
  S.ship.x = x; S.ship.y = C.centerY(S, x); S.ship.flamme = true; S.ship.scale = 1.7;
  S.ship.rot = Math.atan2(C.centerY(S, x + 9) - C.centerY(S, x + 3), 6) * 180 / Math.PI;
  return S;
})();
function draw() {
  if (screen === 'home' || screen === 'options' || !run) drawScene(HOME, false);
  else drawScene(run.S, true);
}
// Aperçu de l'affichage choisi (onglet Affichage) : même échelle que le jeu, score d'exemple 1234
const TURQ = '70,238,232';
function hudLeft(S, score, col) { // en haut à gauche : contacts restants, bouclier, puis le score s'il est placé en haut
  for (let i = 0; i < R.MAX_HITS; i++) { ctx.save(); ctx.translate(9 + i * 15, 10.5); ctx.scale(0.8, 0.8);
    ctx.globalAlpha = i < R.MAX_HITS - S.hits ? 0.92 : 0.22; shipBody(); ctx.restore(); }
  const bx = 14 + R.MAX_HITS * 15, by = 10.5; // bouclier : anneau plein = disponible, arc = temps restant, pâle = utilisé
  ctx.lineWidth = 1.6; ctx.strokeStyle = `rgba(${TURQ},${S.shieldUsed && !(S.shield > 0) ? 0.25 : 1})`;
  ctx.beginPath(); ctx.arc(bx, by, 4.3, -1.571, -1.571 + 6.283 * (S.shield > 0 ? S.shield / R.SHIELD : 1)); ctx.stroke();
  if (!S.shieldUsed) { ctx.fillStyle = `rgba(${TURQ},.35)`; ctx.beginPath(); ctx.arc(bx, by, 4.3, 0, 6.3); ctx.fill(); }
  if (SET.pos !== 'vaisseau') albaDraw(fmtScore(score), bx + 10, 14.6, 11.5, col, 'left');
}
function drawPreview() {
  const pc = $('.mc2-prev'); if (!pc || !cv.width) return;
  const k = cv.width / R.W, W = 104, H = 56, P = pal(), main = ctx;
  pc.width = Math.round(W * k); pc.height = Math.round(H * k); ctx = pc.getContext('2d'); ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = P.fond; ctx.fillRect(0, 0, W, H);
  const starry = BG && BG.complete && BG.naturalWidth; if (starry) ctx.drawImage(BG, -40, -70, R.H * BG.naturalWidth / BG.naturalHeight, R.H);
  const flip = SET.sens === 'gauche'; ctx.save(); if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  if (starry && SET.masque > 0) { ctx.fillStyle = mask(); ctx.fillRect(0, 20, W, 30); }
  ctx.fillStyle = starry ? 'rgba(255,255,255,.13)' : P.tunnel; ctx.fillRect(0, 20, W, 30);
  ctx.strokeStyle = P.edge; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(W, 20); ctx.moveTo(0, 50); ctx.lineTo(W, 50); ctx.stroke();
  if (SET.pos === 'vaisseau') unflip(flip, 84 - 20, () => albaDraw(fmtScore(1234), 84 - 20, 35 + SET.taille * 0.36, SET.taille, 'rgba(255,255,255,.75)', flip ? 'left' : 'right'));
  drawShip(84, 35, 0, 1, true); ctx.restore();
  hudLeft({ hits: 0, shield: 0, shieldUsed: false }, 1234, 'rgba(255,255,255,.85)');
  ctx = main;
}
function resize() {
  const w = root.clientWidth, d = window.devicePixelRatio || 1;
  root.style.fontSize = (w / 50) + 'px';
  const cw = Math.round(w * d), ch = Math.round(w / 2 * d);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  dirty = true; drawPreview();
}
new ResizeObserver(resize).observe(root);

// ---------- boucle : à la fréquence de l'écran ; le temps de jeu suit le temps réel ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(now - last, 250); last = now; frameMs = frameMs * 0.9 + dt * 0.1;
  if (run && (run.paused || run.resumeLeft > 0)) { // en pause ou en compte à rebours de reprise : rien n'avance
    if (run.resumeLeft > 0) { run.resumeLeft -= dt / 1000; dirty = true;
      if (run.resumeLeft <= 0) { run.resumeLeft = 0; run.pauseMs += now - run.pauseAt; run.oldTimer = now; run.lag = frameMs; } } // reprise : l'horloge du jeu repart d'ici
  } else if (run && !run.frozen && (screen === 'game' || screen === 'end')) { advance(now); updateFx(dt, run.S); dirty = true; }
  if (screen === 'home' && HOMEIMG && !REDUCED && now / 1000 - homeT > 0.03) { homeT = now / 1000; dirty = true; } // accueil : lueurs du tunnel et flammes vivantes (30 images/s suffisent, c'est lent)
  if (dirty) { dirty = false; draw(); }
  requestAnimationFrame(loop);
}

// ---------- clavier ----------
let keys = {};
const NOBIND = ['Escape', 'Tab', 'Meta', 'Dead', 'Unidentified', 'OS', 'ContextMenu'];
addEventListener('keydown', e => {
  const k = normKey(e.key);
  if (waiting && screen === 'options') { // capture d'une nouvelle touche
    e.preventDefault();
    if ((k !== 'Escape' || waiting === 'pause') && !NOBIND.filter(n => n !== 'Escape' || waiting !== 'pause').includes(k)) { // Échap annule la saisie, sauf pour la touche Pause, où c'est un choix valable
      const other = Object.keys(BIND).find(a => a !== waiting && BIND[a] === k);
      if (other) BIND[other] = BIND[waiting]; // échange si la touche était déjà utilisée
      BIND[waiting] = k; save('mini-corridor-2-keys', BIND);
    }
    waiting = null; if (document.activeElement) document.activeElement.blur(); renderOptions(); return;
  }
  if (screen === 'game' && run && Object.values(BIND).includes(k)) {
    e.preventDefault();
    if (k === BIND.pause) { if (!e.repeat) { if (run.paused) resume(); else pause(); } return; }
    if (k === BIND.restart) { if (!e.repeat) start(); return; }
    if (run.paused || run.resumeLeft > 0) return;
    keys[k] = true;
  }
});
addEventListener('keyup', e => { keys[normKey(e.key)] = false; });
// Pas de pause : si la fenêtre perd le focus, les touches sont relâchées et la partie continue.
addEventListener('blur', () => { keys = {}; });

applyTheme(); resize(); requestAnimationFrame(loop);
window.MiniCorridor2 = { start, menu: goHome };
})();
