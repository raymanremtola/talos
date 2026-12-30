// Clichy en 3D réelle (Google Maps 3D) : bureaux de vote, panneaux, Street View. Aucune image Google n'est copiée.
import { organisation } from './orga.js';
let carte = null, L3 = null, sel = null, onglet = 'bureaux', attend = null;
const $ = i => document.getElementById(i), rad = Math.PI / 180;
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) n.startsWith('on') ? e.addEventListener(n.slice(2), v) : n === 'cl' ? e.className = v : n in e ? e[n] = v : e.setAttribute(n, v); e.append(...k.flat(9).filter(x => x != null && x !== false)); return e; };
const bt = (t, f, a = {}) => el('button', { type: 'button', onclick: f, ...a }, t);
const nz = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch { return false; } } };
const D = await (await fetch('donnees.json')).json();
// déplacement en mètres : e vers l'est, n vers le nord
const MLA = 1 / 111195, bouge = ([la, lo], e, n) => [la + n * MLA, lo + e / (111320 * Math.cos(la * rad))];

/* ---------- données : valeurs de départ + modifications ---------- */
// Avec le lien secret : tout est gardé dans la base protégée. Sans lien : les panneaux seulement, dans ce navigateur.
const CFG = { url: 'https://spjynaifckmkgtsipnvc.supabase.co', cle: 'sb_publishable_VRYG70ygOBsHqLmL2h8KCA_8U2YeWjb' };
const copie = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v)), objet = v => v && typeof v === 'object' && !Array.isArray(v), pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const CO = ['objets', 'reglages', 'orga', 'bureaux'], S = Object.fromEntries(CO.map(c => [c, new Map()])), DEP = Object.fromEntries(CO.map(c => [c, new Map()]));
for (const p of D.panneaux) DEP.objets.set(p.id, { ...p, etat: 'a' }); DEP.reglages.set('general', { candidats: 12 });
const lire = (c, i) => { const m = S[c].get(i); return m === undefined ? DEP[c].get(i) : m.supprime ? undefined : m; };
const pan = i => lire('objets', i), listeP = () => [...new Set([...DEP.objets.keys(), ...S.objets.keys()])].filter(pan).sort((a, b) => (+pan(a).num || 999) - (+pan(b).num || 999)), cand = () => lire('reglages', 'general').candidats;
const ETATS = { a: 'À installer', pose: 'Installé', controle: 'À contrôler' };
let jeton = '', relie = false, OR = null; // OR : organisation, une fois la base ouverte
{ const m = location.hash.match(/lien=([0-9a-f]{64})/); jeton = m ? m[1] : LS.get('elections-lien') || LS.get('talos-gestion') || ''; if (m) { LS.set('elections-lien', jeton); history.replaceState(null, '', location.pathname); } }
addEventListener('hashchange', () => { if (/lien=/.test(location.hash)) location.reload(); });
const etat = (t, e) => { $('etat').textContent = t; $('etat').className = e ? 'err' : ''; };

const annul = [], serveur = new Map(), vers = new Map(), attente = new Map(), enCours = new Set(), minut = new Map(); let vu = 0, moiNom = '';
async function rpc(action, args) {
  const r = await fetch(CFG.url + '/rest/v1/rpc/elections', { method: 'POST', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json', apikey: CFG.cle }, body: JSON.stringify({ jeton, action, args }) });
  const o = await r.json().catch(() => null); if (!r.ok || !o) throw Error('serveur ' + r.status); if (o.erreur) throw Object.assign(Error(o.erreur), { code: o.code }); return o;
}
// reporte sur la version du serveur ce qui a changé ici
function fusionner(base, moi, srv) { if (!objet(moi) || !objet(srv)) return moi; const r = { ...srv }; for (const k of new Set([...Object.keys(base || {}), ...Object.keys(moi)])) if (!pareil(base?.[k], moi[k])) { if (k in moi) r[k] = fusionner(objet(base?.[k]) ? base[k] : {}, moi[k], srv[k]); else delete r[k]; } return r; }
const poser = (c, i, v) => v == null ? S[c].delete(i) : S[c].set(i, v);
function majEtat() { if (relie) etat(attente.size || enCours.size ? 'Enregistrement…' : 'Enregistré'); }
async function pousser(k) {
  if (enCours.has(k) || !attente.has(k)) return; const v = attente.get(k), [c, i] = k.split('/'); attente.delete(k); enCours.add(k); majEtat();
  try {
    const r = await rpc('mettre', { c, i, o: v, vd: vers.get(k) || 0 }); vers.set(k, r.v); enCours.delete(k);
    if (r.conflit) { const ici = attente.has(k) ? attente.get(k) : v, m = ici === null || r.d === null ? ici : fusionner(serveur.get(k), ici, r.d); serveur.set(k, copie(r.d)); poser(c, i, m); attente.set(k, copie(m)); apres(c, i); } else serveur.set(k, copie(v));
  } catch (e) { enCours.delete(k); if (!attente.has(k)) attente.set(k, v); if (e.code) { attente.delete(k); etat('Non enregistré : ' + e.message, 1); return; } etat('Non enregistré, nouvel essai', 1); setTimeout(() => pousser(k), 4000); return; }
  if (attente.has(k)) pousser(k); majEtat();
}
function appliquer(c, i, v) {
  poser(c, i, v); if (relie) { const k = c + '/' + i; attente.set(k, v == null ? null : copie(v)); majEtat(); clearTimeout(minut.get(k)); minut.set(k, setTimeout(pousser, 250, k)); }
  else etat(LS.set('elections3d-2', JSON.stringify({ objets: [...S.objets], reglages: [...S.reglages] })) ? 'Gardé dans ce navigateur' : 'Non enregistré : ce navigateur refuse');
  apres(c, i);
}
function ecrire(c, i, v) { annul.push({ c, i, avant: copie(S[c].get(i)), apres: copie(v) }); if (annul.length > 200) annul.shift(); appliquer(c, i, v); outils(); }
const changer = (c, i, p) => ecrire(c, i, { ...lire(c, i), ...p }), changerO = (i, f) => { const d = copie(lire('orga', i)) || {}; f(d); ecrire('orga', i, d); };
const effacer = i => ecrire('objets', i, DEP.objets.has(i) ? { supprime: true } : null);
function annuler() { const a = annul.pop(); if (!a) return; const ici = S[a.c].get(a.i), v = a.avant === undefined ? null : a.avant; appliquer(a.c, a.i, v === null || !objet(ici) ? v : fusionner(a.apres, v, ici)); outils(); }
addEventListener('beforeunload', e => { if (attente.size || enCours.size) { for (const k of [...attente.keys()]) pousser(k); e.preventDefault(); } });
function apres(c, i) { if (c === 'objets') { if (sel?.t === 'p' && !pan(sel.i)) sel = null; dessiner(i); } if (c === 'reglages') for (const k of listeP()) dessiner(k); if (c === 'orga') dessinerLieux(); panneau(); }

async function flux() {
  let suite = document.hidden ? 30000 : 6000;
  try {
    const r = await rpc('flux', { v: vu }), ch = []; vu = r.v; moiNom = r.nom;
    for (const { c, i, d, v } of r.ch) { const k = c + '/' + i; if (attente.has(k) || enCours.has(k) || v <= (vers.get(k) || 0)) continue; vers.set(k, v); serveur.set(k, copie(d)); poser(c, i, d); ch.push([c, i]); }
    if (!relie) { relie = true; ouvrirOrga(); if (OR && !sel) onglet = 'taches'; reprendreLocal(); tout(); onglets(); panneau(); outils(); majEtat(); }
    else { if (ch.some(([c, i]) => c === 'orga' && i === 'base')) ouvrirOrga(); for (const [c, i] of ch) apres(c, i); if (!attente.size && !enCours.size) majEtat(); }
  } catch (e) {
    if (e.code) { relie = false; jeton = ''; if (e.code === 'lien') LS.set('elections-lien', null); local(); refusLien = e.message; onglets(); panneau(); return; }
    etat(relie ? 'Connexion perdue, nouvel essai' : 'Connexion à tes données…', relie); suite = 5000;
  }
  setTimeout(flux, suite);
}
let refusLien = '';
function local() { try { const a = JSON.parse(LS.get('elections3d-2')); if (a) { for (const [i, v] of a.objets) S.objets.set(i, v); for (const [i, v] of a.reglages) S.reglages.set(i, v); return; } const m = JSON.parse(LS.get('elections3d')); if (m) { for (const [i, v] of Object.entries(m.pan || {})) S.objets.set(i, v === null ? { supprime: true } : { ...(DEP.objets.get(i) || { etat: 'a' }), ...v }); if (m.candidats) S.reglages.set('general', { candidats: m.candidats }); } } catch { } }
// première ouverture avec le lien : les essais faits dans ce navigateur rejoignent la base, sans rien remplacer
function reprendreLocal() { if (LS.get('elections3d-repris')) return; const b = new Map(S.objets), g = S.reglages.get('general'); local(); const l = new Map(S.objets), lg = S.reglages.get('general'); S.objets.clear(); for (const [i, v] of b) S.objets.set(i, v); S.reglages.clear(); if (g) S.reglages.set('general', g); for (const [i, v] of l) if (!vers.has('objets/' + i)) appliquer('objets', i, v); if (lg && !vers.has('reglages/general')) appliquer('reglages', 'general', lg); LS.set('elections3d-repris', '1'); }
function ouvrirOrga() {
  const O = S.orga.get('base'); if (!O) return; for (const [n, b] of Object.entries(O.bureaux)) DEP.bureaux.set('b' + n, b);
  OR = organisation({ el, bt, champ, chiffres: l => el('div', { cl: 'k' }, l.map(([a, b]) => el('div', {}, el('b', {}, String(a)), b))), lire, changer, changerO, choisir: s => choisir({ t: 'l', i: s.id }), nb: n => n.toLocaleString('fr-FR'), panneau, copier, csv, imprimer, tour: () => { onglets(); dessinerLieux(); panneau(); } }, O, D.lieux, () => listeP().map(pan));
}
async function copier(t) { try { await navigator.clipboard.writeText(t.map(l => l.map(c => String(c ?? '').replace(/[\t\n]/g, ' ')).join('\t')).join('\n')); dire('Tableau copié. Colle-le dans Excel.'); } catch { dire('La copie a été refusée par le navigateur.'); } }
function csv(nom, t) { const q = c => { c = String(c ?? ''); if (/^[=+@-]/.test(c) && isNaN(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }, a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + t.map(l => l.map(q).join(';')).join('\r\n')], { type: 'text/csv' })), download: nom }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function imprimer(html) { const f = el('iframe', { cl: 'impr', title: 'Fiches à imprimer', srcdoc: html }); $('impr')?.remove(); f.id = 'impr'; f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); }; document.body.append(f); }
let mDire = 0; function dire(t) { aide(t); clearTimeout(mDire); mDire = setTimeout(() => { if (!attend) aide(); }, 4000); }

/* ---------- carte Google ---------- */
 const poses = new Map(), pins = new Map();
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
  else if (a.t === 'p') changer('objets', a.i, { p: c, verif: true });
  else if (a.t === 'neuf') { const n = Math.max(0, ...listeP().map(i => +pan(i).num || 0)) + 1, i = 'x' + Date.now().toString(36); changer('objets', i, { id: i, etat: 'a', num: String(n).padStart(2, '0'), nom: 'Nouvel emplacement', adr: proche(c), bv: [], cons: '', p: c, cap: Math.round((carte.heading + 180) % 360), verif: true }); choisir({ t: 'p', i }, true); }
}
// un panneau = une plaque de 1 m sur 2 m posée au sol ; cap = direction que regardent les affiches (0 = nord)
function plaques(o) {
  const n = o.n || cand(), c = Math.cos(o.cap * rad), s = Math.sin(o.cap * rad), r = [];
  for (let k = 0; k < n; k++) { const m = (k - (n - 1) / 2) * 1.08; r.push([[-.5, -.05], [.5, -.05], [.5, .05], [-.5, .05]].map(([x, y]) => LL(bouge(o.p, (m + x) * c + y * s, -(m + x) * s + y * c), 2))); }
  return r;
}
function dessiner(i) {
  for (const x of poses.get(i) || []) x.remove(); poses.delete(i); pins.get(i)?.remove(); pins.delete(i); if (!carte) return; const o = pan(i); if (!o) return; const s = sel?.i === i;
  const l = plaques(o).map(path => { const g = new L3.Polygon3DInteractiveElement({ path, extruded: true, altitudeMode: 'RELATIVE_TO_GROUND', fillColor: s ? '#ffd9db' : o.etat === 'pose' ? '#d8f0e2' : '#f4f5f6', strokeColor: s ? '#c9050f' : '#59646d', strokeWidth: s ? 3 : 1 }); g.addEventListener('gmp-click', e => { if (attend) return clicCarte(e); choisir({ t: 'p', i }, true); }); return g; });
  poses.set(i, l); carte.append(...l); epingle(i, o.p, 4.5, 'P' + o.num, 'pa ' + o.etat + (s ? ' s' : ''), o.nom, () => choisir({ t: 'p', i }));
}
function epingle(k, p, alt, texte, cl, titre, f) { pins.get(k)?.remove(); const m = new L3.MarkerInteractiveElement({ position: LL(p, alt), altitudeMode: 'RELATIVE_TO_GROUND', title: titre }); m.append(el('div', { cl: 'pin ' + cl }, texte)); m.addEventListener('gmp-click', e => { e.stopPropagation?.(); f(); }); pins.set(k, m); carte.append(m); }
function dessinerLieux() { if (carte) for (const l of D.lieux) epingle('L' + l.id, l.p, 22, l.bv.join(' · '), (OR?.couleur(l.id) || '') + (sel?.t === 'l' && sel.i === l.id ? ' s' : ''), l.nom, () => choisir({ t: 'l', i: l.id })); }
function tout() { if (!carte) return; for (const i of new Set([...poses.keys(), ...listeP()])) dessiner(i); dessinerLieux(); }
function limite() { carte.append(new L3.Polyline3DElement({ path: [...D.commune, D.commune[0]].map(p => LL(p)), altitudeMode: 'CLAMP_TO_GROUND', strokeColor: '#c9050f', strokeWidth: 4 })); }
const voler = (p, range, tilt, heading) => carte?.flyCameraTo({ endCamera: { center: LL(p, 33), range, tilt, heading: heading ?? carte.heading ?? 0 }, durationMillis: 1500 });

/* ---------- Street View : lien officiel de Google, sans clé ---------- */
function streetView(p, cap = 0) { window.open(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p[0].toFixed(6)},${p[1].toFixed(6)}&heading=${Math.round(((cap + 180) % 360 + 360) % 360 - 180)}`, 'streetview'); }
const vueRue = o => o.cap == null ? streetView(o.p, carte?.heading || 0) : streetView(bouge(o.p, Math.sin(o.cap * rad) * 9, Math.cos(o.cap * rad) * 9), o.cap + 180);

/* ---------- choisir ---------- */
function choisir(s, sansVol) {
  const a = sel; sel = s; attend = null; aide(); if (a?.t === 'p') dessiner(a.i); if (s?.t === 'p') dessiner(s.i); dessinerLieux(); outils();
  if (s) { if (s.t === 'p') onglet = 'panneaux'; else onglet = 'bureaux'; if (!sansVol) s.t === 'p' ? voler(pan(s.i).p, 45, 68, (pan(s.i).cap + 180 + 25) % 360) : voler(D.lieux.find(l => l.id === s.i).p, 220, 62); }
  $('corps').scrollTop = 0; panneau();
}
function proche(c) { let b = null, d = 1e9; for (const a of D.adr) { const q = ((a[2] - c[0]) / MLA) ** 2 + ((a[3] - c[1]) * 73200) ** 2; if (q < d) { d = q; b = a; } } return d < 6400 ? b[1] + ' ' + D.rues[b[0]] : ''; }
function aide(t) { $('aide').hidden = !t; $('aide').textContent = t || ''; }
const demander = (a, t) => { attend = a; aide(t); outils(); };
function outils() {
  $('outils').replaceChildren(...(!carte ? [] : attend ? [bt('Ne rien faire', () => { attend = null; aide(); outils(); })] : [bt('Street View', () => demander({ t: 'rue' }, 'Clique sur une rue : Street View s’ouvre à cet endroit.'), { cl: 'p' }), bt('Toute la ville', () => { choisir(null); voler([48.9035, 2.3045], 1700, 58, 20); }), bt('Vue de dessus', () => { const c = carte.center; voler([c.lat, c.lng], Math.max(80, carte.range), 0); }), bt('Ajouter des panneaux', () => demander({ t: 'neuf' }, 'Clique à l’endroit où poser les panneaux.')), bt('Annuler', annuler, { disabled: !annul.length })]));
}

/* ---------- panneau de gauche ---------- */
function onglets() {
  const o = OR ? [['taches', 'À faire'], ['bureaux', 'Bureaux'], ['materiel', 'Matériel'], ['repas', 'Repas'], ['panneaux', 'Panneaux'], ['reglages', 'Réglages']] : [['bureaux', 'Bureaux'], ['panneaux', 'Panneaux'], ['reglages', 'Réglages']];
  $('onglets').replaceChildren(...o.map(([k, n]) => bt(n, () => { onglet = k; OR?.accueil(); choisir(null, true); }, { id: 'o-' + k }))); $('tour').replaceChildren(...(OR ? OR.choixTour() : [])); $('tour').hidden = !OR;
}
const cleVue = () => [sel?.t, sel?.i, onglet, sel || !OR ? '' : OR.cle()].join();
function panneau() {
  for (const b of $('onglets').children) b.setAttribute('aria-pressed', String(b.id === 'o-' + onglet));
  const C = $('corps'), act = document.activeElement, dedans = act && C.contains(act), f = dedans && act.id, k = cleVue(), y = C.dataset.v === k ? C.scrollTop : 0;
  if (dedans && C.dataset.v === k && act.matches('textarea,input:not([type=checkbox])')) return; // ne pas gêner la saisie
  C.dataset.v = k; const V = sel?.t === 'p' ? vPan(sel.i) : sel?.t === 'l' ? vLieu(sel.i) : onglet === 'panneaux' ? vPanneaux() : onglet === 'reglages' ? vRegl() : OR ? { taches: OR.vTaches, bureaux: OR.vBureaux, materiel: OR.vMateriel, repas: OR.vRepas }[onglet]() : [D.lieux.map(ligneL), lienOrga()];
  C.replaceChildren(...V.flat(9).filter(Boolean)); C.scrollTop = y; if (f) document.getElementById(f)?.focus({ preventScroll: true });
}
const lienOrga = () => jeton && !relie ? el('p', { cl: 'doux' }, 'Connexion à tes données…') : el('form', { cl: 'av', onsubmit: e => { e.preventDefault(); const m = $('lien').value.match(/[0-9a-f]{64}/); if (!m) { $('lien').value = ''; $('lien').placeholder = 'Ce n’est pas un lien Talos'; return; } LS.set('elections-lien', m[0]); location.reload(); } }, el('b', {}, 'Organisation du scrutin'), el('p', {}, refusLien || 'Tâches, matériel, repas et pointage s’ouvrent avec ton lien secret Talos. Tes modifications y sont aussi enregistrées.'), el('label', { htmlFor: 'lien' }, 'Ton lien Talos'), el('input', { id: 'lien', type: 'password', autocomplete: 'off', placeholder: 'https://…#lien=…' }), el('div', { cl: 'g' }, el('button', { cl: 'p' }, 'Ouvrir l’organisation')));
const ligneL = l => el('button', { cl: 'l', onclick: () => choisir({ t: 'l', i: l.id }) }, el('span', { cl: 'n' }, l.bv.join(' · ')), el('span', {}, el('b', {}, l.nom), el('small', {}, l.adr)));
const ligneP = i => { const o = pan(i); return el('button', { cl: 'l', onclick: () => choisir({ t: 'p', i }) }, el('span', { cl: 'n pa ' + o.etat }, 'P' + o.num), el('span', {}, el('b', {}, o.nom), el('small', {}, `${o.adr} · ${o.n || cand()} panneaux · ${ETATS[o.etat]}${o.verif ? '' : ' · position à vérifier'}`))); };
function vPanneaux() { const l = listeP(); return [el('p', { cl: 'doux' }, `${l.length} emplacements, ${l.reduce((a, i) => a + (pan(i).n || cand()), 0)} panneaux, ${l.filter(i => pan(i).etat === 'pose').length} emplacements installés.`), l.map(ligneP), el('div', { cl: 'g' }, bt('Télécharger (Excel)', () => csv('panneaux-electoraux.csv', [['N°', 'Lieu', 'Adresse', 'Bureaux', 'Consigne', 'Panneaux', 'État', 'Position vérifiée', 'Remarque', 'Latitude', 'Longitude'], ...l.map(i => { const o = pan(i); return [o.num, o.nom, o.adr, (o.bv || []).join(', '), o.cons, o.n || cand(), ETATS[o.etat], o.verif ? 'oui' : 'non', o.note, ...o.p]; })])))]; }
function vLieu(i) { const l = D.lieux.find(x => x.id === i), P = listeP().filter(k => pan(k).bv?.some(b => l.bv.includes(b))); return [bt('Tous les bureaux', () => { onglet = 'bureaux'; choisir(null, true); }), el('h2', {}, l.nom), el('p', { cl: 'doux' }, `${l.adr} · bureau${l.bv.length > 1 ? 'x' : ''} ${l.bv.join(', ')}`), el('div', { cl: 'g' }, bt('Voir en Street View', () => vueRue(P.length ? pan(P[0]) : l), { cl: 'p' })), OR?.vLieu(i), el('h3', {}, 'Panneaux de ce lieu'), P.map(ligneP)]; }
// un champ n'écrit qu'à la fin de la saisie
function champ(id, lab, v, f, a = {}) { return [el('label', { htmlFor: id }, lab), el(a.zone ? 'textarea' : 'input', { id, value: v ?? '', ...(a.zone ? { rows: 3 } : {}), ...a, onchange: e => { const x = e.target.value; e.target.blur(); f(x); } })]; }
function vPan(i) {
  const o = pan(i); if (!o) return []; const maj = p => changer('objets', i, p), pas = (av, dr) => () => { const h = (carte?.heading || 0) * rad; maj({ p: bouge(pan(i).p, Math.sin(h) * av + Math.cos(h) * dr, Math.cos(h) * av - Math.sin(h) * dr).map(x => +x.toFixed(7)), verif: true }); };
  return [bt('Tous les panneaux', () => choisir(null, true)), el('h2', {}, `P${o.num} · ${o.nom}`), el('p', { cl: 'doux' }, o.adr), o.cons && el('p', {}, el('b', {}, 'Consigne : '), o.cons),
    !o.verif && el('div', { cl: 'g' }, bt('La position est bonne', () => maj({ verif: true }))),
    el('div', { cl: 'g' }, bt('Déplacer', () => demander({ t: 'p', i }, 'Clique sur la carte à l’endroit voulu.'), { cl: 'p' }), bt('Voir en Street View', () => vueRue(o))),
    el('label', { htmlFor: 'et-p' }, 'État'), el('select', { id: 'et-p', onchange: e => maj({ etat: e.target.value }) }, Object.entries(ETATS).map(([k, n]) => el('option', { value: k, selected: k === o.etat }, n))),
    el('h3', {}, 'Ajuster de 50 cm'), el('div', { cl: 'croix' }, el('span'), bt('↑', pas(.5, 0), { 'aria-label': 'Avancer' }), el('span'), bt('←', pas(0, -.5), { 'aria-label': 'À gauche' }), bt('↓', pas(-.5, 0), { 'aria-label': 'Reculer' }), bt('→', pas(0, .5), { 'aria-label': 'À droite' })),
    el('div', { cl: 'g' }, bt('Tourner à gauche', () => maj({ cap: (pan(i).cap + 350) % 360 })), bt('Tourner à droite', () => maj({ cap: (pan(i).cap + 10) % 360 }))),
    champ('nom', 'Lieu', o.nom, v => maj({ nom: v })), champ('nb', `Nombre de panneaux (vide : ${cand()})`, o.n, v => maj({ n: v ? Math.min(40, Math.max(1, Math.round(+v) || 1)) : null }), { type: 'number', min: 1, max: 40 }), champ('note', 'Remarque', o.note, v => maj({ note: v }), { zone: true }),
    el('div', { cl: 'g' }, bt('Supprimer', () => { sel = null; effacer(i); }, { cl: 'r' }))];
}
function vRegl() {
  return [champ('cand', 'Nombre de candidats', cand(), v => changer('reglages', 'general', { candidats: Math.min(40, Math.max(1, Math.round(+v) || 12)) }), { type: 'number', min: 1, max: 40 }), el('p', { cl: 'doux' }, '12 est une hypothèse, à remplacer quand la liste officielle sera connue.'),
    el('h3', {}, 'Tes données'), relie ? el('p', {}, `Ouvert avec le lien de ${moiNom}. Tout est enregistré dans la base protégée, avec une copie par jour gardée 30 jours.`) : lienOrga(),
    el('h3', {}, 'Carte Google'), el('p', {}, 'La clé d’essai permet 100 ouvertures par jour et ne sert qu’aux tests. Un usage durable demande une clé avec facturation.'),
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
if (jeton) { onglet = 'taches'; etat('Connexion à tes données…'); flux(); } else local();
if (!OR && onglet === 'taches') onglet = 'bureaux'; onglets(); panneau();
const cle = LS.get('cleGoogle'); if (cle) demarrer(cle); else $('cle').hidden = false;
