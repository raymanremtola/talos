// Clichy en 3D réelle (Google Maps 3D) : bureaux de vote, panneaux, Street View. Aucune image Google n'est copiée.
const $ = i => document.getElementById(i), rad = Math.PI / 180;
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) n.startsWith('on') ? e.addEventListener(n.slice(2), v) : n === 'cl' ? e.className = v : n in e ? e[n] = v : e.setAttribute(n, v); e.append(...k.flat(9).filter(x => x != null && x !== false)); return e; };
const bt = (t, f, a = {}) => el('button', { type: 'button', onclick: f, ...a }, t);
const nz = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch { return false; } } };
const D = await (await fetch('donnees.json')).json();
// déplacement en mètres : e vers l'est, n vers le nord
const MLA = 1 / 111195, bouge = ([la, lo], e, n) => [la + n * MLA, lo + e / (111320 * Math.cos(la * rad))];

/* ---------- données : valeurs de départ + modifications gardées dans ce navigateur ---------- */
let M; try { M = JSON.parse(LS.get('elections3d')) || {}; } catch { M = {}; } M.pan ||= {}; M.candidats ||= 12;
const DEP = new Map(D.panneaux.map(p => [p.id, p])), annul = [];
const pan = i => { const m = M.pan[i]; return m === null ? null : m ? { ...DEP.get(i), ...m } : DEP.get(i); };
const listeP = () => [...new Set([...DEP.keys(), ...Object.keys(M.pan)])].filter(pan);
function garder(suivi = true, avant) { if (suivi) { annul.push(avant); if (annul.length > 100) annul.shift(); } $('etat').textContent = LS.set('elections3d', JSON.stringify(M)) ? 'Enregistré dans ce navigateur' : 'Non enregistré : ce navigateur refuse'; outils(); }
function changer(i, p) { const a = JSON.stringify(M); M.pan[i] = p === null ? (DEP.has(i) ? null : undefined) : { ...(M.pan[i] || {}), ...p }; if (M.pan[i] === undefined) delete M.pan[i]; garder(true, a); dessiner(i); panneau(); }
function annuler() { const a = annul.pop(); if (!a) return; M = JSON.parse(a); garder(false); if (sel?.t === 'p' && !pan(sel.i)) sel = null; tout(); panneau(); }

/* ---------- carte Google ---------- */
let carte = null, L3 = null, sel = null, onglet = 'bureaux', attend = null; const poses = new Map(), pins = new Map();
const LL = ([lat, lng], altitude = 0) => ({ lat, lng, altitude });
window.gm_authFailure = () => echec('Google refuse cette clé. Vérifie que tu l’as copiée en entier.');
function echec(t) { carte?.remove(); carte = null; $('cle').hidden = false; $('k-err').textContent = t; $('k-err').hidden = false; $('outils').replaceChildren(); aide(); }
function charger(cle) {
  return new Promise((ok, ko) => { if (window.google?.maps?.importLibrary) return ok(); window.__pret = ok; const s = el('script', { src: 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(cle) + '&v=weekly&libraries=maps3d&loading=async&language=fr&region=FR&callback=__pret', async: true, onerror: () => ko(Error('reseau')) }); document.head.append(s); });
}
async function demarrer(cle) {
  $('cle').hidden = true; aide('Clichy se charge depuis Google…');
  try { await charger(cle); L3 = await google.maps.importLibrary('maps3d'); } catch { return echec('Google Maps ne répond pas. Vérifie la connexion, ou que le réseau de la mairie autorise maps.googleapis.com.'); }
  if (!$('cle').hidden) return;
  carte = new L3.Map3DElement({ center: LL([48.9035, 2.3045], 35), range: 1500, tilt: 60, heading: 20, mode: 'HYBRID', bounds: { south: 48.885, west: 2.275, north: 48.922, east: 2.335 }, description: 'Clichy en 3D' });
  carte.addEventListener('gmp-error', () => echec('La carte 3D n’a pas pu démarrer : clé refusée, ou les 100 ouvertures gratuites du jour sont utilisées.'));
  carte.addEventListener('gmp-click', clicCarte); $('carte').replaceChildren(carte); LS.set('cleGoogle', cle);
  tout(); limite(); outils(); aide();
}
function clicCarte(e) {
  if (!attend) return; const p = e.position; if (!p) return; e.preventDefault?.(); const c = [+p.lat.toFixed(6), +p.lng.toFixed(6)], a = attend; attend = null; aide(); outils();
  if (a.t === 'rue') streetView(c, carte.heading);
  else if (a.t === 'p') changer(a.i, { p: c, verif: true });
  else if (a.t === 'neuf') { const n = Math.max(0, ...listeP().map(i => +pan(i).num || 0)) + 1, i = 'x' + Date.now().toString(36); changer(i, { id: i, num: String(n).padStart(2, '0'), nom: 'Nouvel emplacement', adr: proche(c), bv: [], cons: '', p: c, cap: Math.round((carte.heading + 180) % 360), verif: true }); choisir({ t: 'p', i }, true); }
}
// un panneau = une plaque de 1 m sur 2 m posée au sol ; cap = direction que regardent les affiches (0 = nord)
function plaques(o) {
  const n = o.n || M.candidats, c = Math.cos(o.cap * rad), s = Math.sin(o.cap * rad), r = [];
  for (let k = 0; k < n; k++) { const m = (k - (n - 1) / 2) * 1.08; r.push([[-.5, -.05], [.5, -.05], [.5, .05], [-.5, .05]].map(([x, y]) => LL(bouge(o.p, (m + x) * c + y * s, -(m + x) * s + y * c), 2))); }
  return r;
}
function dessiner(i) {
  for (const x of poses.get(i) || []) x.remove(); poses.delete(i); pins.get(i)?.remove(); pins.delete(i); if (!carte) return; const o = pan(i); if (!o) return; const s = sel?.i === i;
  const l = plaques(o).map(path => { const g = new L3.Polygon3DInteractiveElement({ path, extruded: true, altitudeMode: 'RELATIVE_TO_GROUND', fillColor: s ? '#ffd9db' : '#f4f5f6', strokeColor: s ? '#c9050f' : '#59646d', strokeWidth: s ? 3 : 1 }); g.addEventListener('gmp-click', e => { if (attend) return clicCarte(e); choisir({ t: 'p', i }, true); }); return g; });
  poses.set(i, l); carte.append(...l); epingle(i, o.p, 4.5, 'P' + o.num, 'pa' + (s ? ' s' : ''), o.nom, () => choisir({ t: 'p', i }));
}
function epingle(k, p, alt, texte, cl, titre, f) { pins.get(k)?.remove(); const m = new L3.MarkerInteractiveElement({ position: LL(p, alt), altitudeMode: 'RELATIVE_TO_GROUND', title: titre }); m.append(el('div', { cl: 'pin ' + cl }, texte)); m.addEventListener('gmp-click', e => { e.stopPropagation?.(); f(); }); pins.set(k, m); carte.append(m); }
function dessinerLieux() { if (carte) for (const l of D.lieux) epingle('L' + l.id, l.p, 22, l.bv.join(' · '), sel?.t === 'l' && sel.i === l.id ? 's' : '', l.nom, () => choisir({ t: 'l', i: l.id })); }
function tout() { if (!carte) return; for (const i of new Set([...poses.keys(), ...listeP()])) dessiner(i); dessinerLieux(); }
function limite() { carte.append(new L3.Polyline3DElement({ path: [...D.commune, D.commune[0]].map(p => LL(p)), altitudeMode: 'CLAMP_TO_GROUND', strokeColor: '#c9050f', strokeWidth: 4 })); }
const voler = (p, range, tilt, heading) => carte?.flyCameraTo({ endCamera: { center: LL(p, 33), range, tilt, heading: heading ?? carte.heading ?? 0 }, durationMillis: 1500 });

/* ---------- Street View : lien officiel de Google, sans clé ---------- */
function streetView(p, cap = 0) { window.open(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p[0].toFixed(6)},${p[1].toFixed(6)}&heading=${Math.round(((cap + 180) % 360 + 360) % 360 - 180)}`, 'streetview'); }
const vueRue = o => o.cap == null ? streetView(o.p, carte?.heading || 0) : streetView(bouge(o.p, Math.sin(o.cap * rad) * 9, Math.cos(o.cap * rad) * 9), o.cap + 180);

/* ---------- choisir ---------- */
function choisir(s, sansVol) {
  const a = sel; sel = s; attend = null; aide(); if (a?.t === 'p') dessiner(a.i); if (s?.t === 'p') dessiner(s.i); dessinerLieux(); outils();
  if (s) { onglet = s.t === 'p' ? 'panneaux' : 'bureaux'; if (!sansVol) s.t === 'p' ? voler(pan(s.i).p, 45, 68, (pan(s.i).cap + 180 + 25) % 360) : voler(D.lieux.find(l => l.id === s.i).p, 220, 62); }
  $('corps').scrollTop = 0; panneau();
}
function proche(c) { let b = null, d = 1e9; for (const a of D.adr) { const q = ((a[2] - c[0]) / MLA) ** 2 + ((a[3] - c[1]) * 73200) ** 2; if (q < d) { d = q; b = a; } } return d < 6400 ? b[1] + ' ' + D.rues[b[0]] : ''; }
function aide(t) { $('aide').hidden = !t; $('aide').textContent = t || ''; }
const demander = (a, t) => { attend = a; aide(t); outils(); };
function outils() {
  $('outils').replaceChildren(...(!carte ? [] : attend ? [bt('Ne rien faire', () => { attend = null; aide(); outils(); })] : [bt('Street View', () => demander({ t: 'rue' }, 'Clique sur une rue : Street View s’ouvre à cet endroit.'), { cl: 'p' }), bt('Toute la ville', () => { choisir(null); voler([48.9035, 2.3045], 1700, 58, 20); }), bt('Vue de dessus', () => { const c = carte.center; voler([c.lat, c.lng], Math.max(80, carte.range), 0); }), bt('Ajouter des panneaux', () => demander({ t: 'neuf' }, 'Clique à l’endroit où poser les panneaux.')), bt('Annuler', annuler, { disabled: !annul.length })]));
}

/* ---------- panneau de gauche ---------- */
for (const o of ['bureaux', 'panneaux', 'reglages']) $('o-' + o).onclick = () => { onglet = o; choisir(null, true); };
function panneau() {
  for (const o of ['bureaux', 'panneaux', 'reglages']) $('o-' + o).setAttribute('aria-pressed', String(o === onglet));
  const f = document.activeElement?.id; if (f && $('corps').contains(document.activeElement) && document.activeElement.matches('input,textarea')) return;
  $('corps').replaceChildren(...(sel?.t === 'p' ? vPan(sel.i) : sel?.t === 'l' ? vLieu(sel.i) : onglet === 'bureaux' ? D.lieux.map(ligneL) : onglet === 'panneaux' ? [el('p', { cl: 'doux' }, `${listeP().length} emplacements, ${listeP().reduce((a, i) => a + (pan(i).n || M.candidats), 0)} panneaux.`), listeP().map(ligneP)] : vRegl()).flat(9).filter(Boolean));
}
const ligneL = l => el('button', { cl: 'l', onclick: () => choisir({ t: 'l', i: l.id }) }, el('span', { cl: 'n' }, l.bv.join(' · ')), el('span', {}, el('b', {}, l.nom), el('small', {}, l.adr)));
const ligneP = i => { const o = pan(i); return el('button', { cl: 'l', onclick: () => choisir({ t: 'p', i }) }, el('span', { cl: 'n pa' }, 'P' + o.num), el('span', {}, el('b', {}, o.nom), el('small', {}, `${o.adr} · ${o.n || M.candidats} panneaux${o.verif ? '' : ' · position à vérifier'}`))); };
function vLieu(i) { const l = D.lieux.find(x => x.id === i); return [bt('Tous les bureaux', () => choisir(null)), el('h2', {}, l.nom), el('p', { cl: 'doux' }, `${l.adr} · bureau${l.bv.length > 1 ? 'x' : ''} ${l.bv.join(', ')}`), el('div', { cl: 'g' }, bt('Voir en Street View', () => vueRue({ p: (listeP().map(pan).find(p => p.bv?.some(b => l.bv.includes(b))) || l).p }), { cl: 'p' })), el('h3', {}, 'Panneaux de ce lieu'), listeP().filter(k => pan(k).bv?.some(b => l.bv.includes(b))).map(ligneP)]; }
function champ(id, lab, v, f, a = {}) { return [el('label', { htmlFor: id }, lab), el('input', { id, value: v ?? '', onchange: e => { const x = e.target.value; e.target.blur(); f(x); }, ...a })]; }
function vPan(i) {
  const o = pan(i); if (!o) return []; const pas = (av, dr) => () => { const h = (carte?.heading || 0) * rad; changer(i, { p: bouge(pan(i).p, Math.sin(h) * av + Math.cos(h) * dr, Math.cos(h) * av - Math.sin(h) * dr).map(x => +x.toFixed(7)), verif: true }); };
  return [bt('Tous les panneaux', () => choisir(null)), el('h2', {}, `P${o.num} · ${o.nom}`), el('p', { cl: 'doux' }, o.adr), o.cons && el('p', {}, el('b', {}, 'Consigne : '), o.cons),
    !o.verif && el('div', { cl: 'g' }, bt('La position est bonne', () => changer(i, { verif: true }))),
    el('div', { cl: 'g' }, bt('Déplacer', () => demander({ t: 'p', i }, 'Clique sur la carte à l’endroit voulu.'), { cl: 'p' }), bt('Voir en Street View', () => vueRue(o))),
    el('h3', {}, 'Ajuster de 50 cm'), el('div', { cl: 'croix' }, el('span'), bt('↑', pas(.5, 0), { 'aria-label': 'Avancer' }), el('span'), bt('←', pas(0, -.5), { 'aria-label': 'À gauche' }), bt('↓', pas(-.5, 0), { 'aria-label': 'Reculer' }), bt('→', pas(0, .5), { 'aria-label': 'À droite' })),
    el('div', { cl: 'g' }, bt('Tourner à gauche', () => changer(i, { cap: (pan(i).cap + 350) % 360 })), bt('Tourner à droite', () => changer(i, { cap: (pan(i).cap + 10) % 360 }))),
    champ('nom', 'Lieu', o.nom, v => changer(i, { nom: v })), champ('nb', `Nombre de panneaux (vide : ${M.candidats})`, o.n, v => changer(i, { n: v ? Math.min(40, Math.max(1, Math.round(+v) || 1)) : null }), { type: 'number', min: 1, max: 40 }), champ('note', 'Remarque', o.note, v => changer(i, { note: v })),
    el('div', { cl: 'g' }, bt('Supprimer', () => { sel = null; changer(i, null); }, { cl: 'r' }))];
}
function vRegl() {
  return [champ('cand', 'Nombre de candidats', M.candidats, v => { const a = JSON.stringify(M); M.candidats = Math.min(40, Math.max(1, Math.round(+v) || 12)); garder(true, a); tout(); panneau(); }, { type: 'number', min: 1, max: 40 }), el('p', { cl: 'doux' }, '12 est une hypothèse, à remplacer quand la liste officielle sera connue.'),
    el('h3', {}, 'Version d’essai'), el('p', {}, 'Tes modifications sont gardées dans ce navigateur seulement. La clé d’essai de Google permet 100 ouvertures par jour et ne sert qu’aux tests.'),
    el('div', { cl: 'g' }, bt('Changer de clé Google', () => { LS.set('cleGoogle', null); location.reload(); })), el('p', { cl: 'doux' }, 'Images et bâtiments : Google. Panneaux : liste municipale 2026, positions calculées à vérifier. Bureaux : arrêté préfectoral 2026-379. Adresses : Base adresse nationale.')];
}

/* ---------- recherche ---------- */
const RU = D.rues.map(nz); let rI = 0;
function chercher() {
  const q = nz($('q').value), R = $('res'); if (!q) { R.hidden = true; return; } const o = [], m = q.match(/^(\d+)\s?(bis|ter|quater|[a-d])?(?:\s+(.+))?$/), nb = q.match(/^(?:bureau |bv ?)?(\d+)$/);
  if (nb) for (const l of D.lieux) if (l.bv.includes(+nb[1])) o.push(['Bureau ' + nb[1], l.nom, () => choisir({ t: 'l', i: l.id })]);
  if (!m) for (const l of D.lieux) if (nz(l.nom + ' ' + l.adr).includes(q)) o.push([l.nom, 'Bureau ' + l.bv.join(', '), () => choisir({ t: 'l', i: l.id })]);
  const mots = (m ? m[3] || '' : q).split(' ').filter(Boolean);
  if (mots.length && !nb) RU.forEach((r, i) => { if (o.length > 12 || !mots.every(w => r.includes(w))) return; const A = D.adr.filter(a => a[0] === i); if (m) { for (const a of A) { const x = nz(a[1]).replace(/ /g, ''); if (x === m[1] + (m[2] || '')) o.push([a[1] + ' ' + D.rues[i], a[5] ? `Cité dans deux bureaux de l’arrêté : ${a[4]} et ${a[5]}` : a[4] ? 'Bureau ' + a[4] : 'Bureau non trouvé dans l’arrêté', () => adresse(a)]); } } else if (A.length) o.push([D.rues[i], 'Bureau ' + ([...new Set(A.map(a => a[4]).filter(Boolean))].join(', ') || 'non trouvé'), () => { const a = A[A.length >> 1]; choisir(null); voler([a[2], a[3]], 350, 60); }]); });
  rI = 0; R.replaceChildren(...(o.length ? o.slice(0, 10).map(([a, s, f], i) => el('button', { cl: i ? '' : 'a', onclick: () => { R.hidden = true; f(); } }, el('b', {}, a), el('span', { cl: 'doux' }, s))) : [el('p', { cl: 'doux', style: 'padding:8px 12px' }, 'Aucun résultat à Clichy.')])); R.hidden = false;
}
$('q').addEventListener('input', chercher); $('q').addEventListener('focus', chercher);
$('q').addEventListener('keydown', e => { const l = [...$('res').querySelectorAll('button')]; if (e.key === 'Enter') { e.preventDefault(); l[rI]?.click(); } else if (e.key === 'Escape') $('res').hidden = true; else if (/Arrow(Up|Down)/.test(e.key) && l.length) { e.preventDefault(); l[rI].classList.remove('a'); rI = (rI + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l[rI].classList.add('a'); } });
addEventListener('pointerdown', e => { if (!$('cherche').contains(e.target)) $('res').hidden = true; });
function adresse(a) { choisir(null); if (!carte) return; epingle('adresse', [a[2], a[3]], 12, `${a[1]} ${D.rues[a[0]]} · ${a[4] ? 'bureau ' + a[4] + (a[5] ? ' ou ' + a[5] : '') : 'bureau non trouvé'}`, 'ad', 'Ouvrir Street View', () => streetView([a[2], a[3]])); voler([a[2], a[3]], 160, 62); }
addEventListener('keydown', e => { if (e.key === 'Escape' && attend) { attend = null; aide(); outils(); } if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.target.matches('input,textarea')) { e.preventDefault(); annuler(); } });

/* ---------- départ ---------- */
$('cle').querySelector('form').addEventListener('submit', e => { e.preventDefault(); const k = $('k').value.trim(); if (!/^[\w-]{20,80}$/.test(k)) { $('k-err').textContent = 'Cette clé a l’air incomplète. Elle commence en général par « AIza ».'; $('k-err').hidden = false; return; } if (window.google?.maps) { LS.set('cleGoogle', k); location.reload(); return; } $('k-err').hidden = true; demarrer(k); });
panneau(); const cle = LS.get('cleGoogle'); if (cle) demarrer(cle); else $('cle').hidden = false;
