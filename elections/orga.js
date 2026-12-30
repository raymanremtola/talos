// Organisation du scrutin : tâches, pointage des lieux, matériel, repas. Données de départ : document orga/base ; tout est dans la base protégée, rien d'interne n'est écrit ici.
// Documents : m-<lieu> (matériel, commun aux deux tours), t1-<lieu> et t2-<lieu> (étapes, contrôle, repas), t1-taches, t1-soucis, general (stocks, repas)
export const TOURS = { 1: new Date(2027, 3, 11), 2: new Date(2027, 3, 25) };
export const ETAPES = [['depose', 'Matériel déposé'], ['monte', 'Bureau monté'], ['controle', 'Contrôlé le samedi'], ['ouvert', 'Ouvert au public'], ['clos', 'Scrutin clos'], ['demonte', 'Démonté'], ['rendu', 'Urnes et cafetières rentrées']];
export function organisation(X, O, lieux, panneaux) {
  const { el, bt, champ, chiffres, lire, changerO, choisir, nb } = X, G = new Map(lieux.map(l => [l.id, l])), ouverts = new Set(), J = 864e5;
  let tour = Date.now() < +TOURS[1] + J ? 1 : 2, pointe = 'liste', vueMat = null;
  const doc = i => lire('orga', i) || {}, T = i => `t${tour}-${i}`, soucis = () => Object.entries(doc(T('soucis')).l || {}).filter(([, s]) => s).map(([i, s]) => ({ i, ...s })).sort((a, b) => b.h - a.h);
  const ens = (i, g, k, v) => changerO(i, d => { d[g] = { ...(d[g] || {}), [k]: v }; }); // v null = effacé
  const gen = () => ({ pers: 7, matin: 80, midi: 90, soir: 100, samedi: 12, dos: 2, ...(doc('general').r || {}) });
  const det = (id, titre, ...c) => { const d = el('details', { ontoggle: e => e.target.open ? ouverts.add(id) : ouverts.delete(id) }, el('summary', {}, titre), ...c); if (ouverts.has(id)) d.open = true; return d; };
  const coche = (id, t, v, f, sous) => el('label', { cl: 'c li' + (v ? ' ok' : ''), htmlFor: id }, el('input', { type: 'checkbox', id, checked: !!v, onchange: e => f(e.target.checked) }), el('span', {}, t, sous && el('small', {}, sous)));
  const jour = d => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }), heure = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const bvs = l => (l.bv.length > 1 ? 'bureaux ' : 'bureau ') + l.bv.join(', ');

  /* matériel */
  const item = k => O.items.find(i => i.k === k), depart = (k, s) => k === 'isoloirs' ? G.get(s).bv.reduce((a, n) => a + (+lire('bureaux', 'b' + n).iso || 0), 0) : item(k).q[s];
  const qte = (k, s) => { const q = doc('m-' + s).q?.[k]; return q ?? depart(k, s); }, besoin = k => lieux.reduce((a, l) => a + (qte(k, l.id) || 0), 0), stock = i => { const v = doc('general').s?.[i.k]; return v === undefined || v === null ? i.stock : v; };
  const requis = s => O.items.filter(i => qte(i.k, s) !== 0), la = (k, s) => !!doc('m-' + s).la?.[k];
  const txtQ = q => q === null ? 'sur place' : String(q);

  /* contrôle du samedi */
  const controle = l => O.controle.filter(c => (!c.s || c.s.includes(l.id)) && (!c.bv || l.bv.some(b => c.bv.includes(b))) && !(c.si && !qte(c.q, l.id))).map(c => { const q = c.q && qte(c.q, l.id); return [c.k, c.t + (q > 1 ? ` (${q})` : ''), c.urne]; });
  const etape = (s, k) => doc(T(s)).e?.[k], pointer = (s, k, v) => ens(T(s), 'e', k, v ? Date.now() : null);
  const avance = s => ETAPES.reduce((a, [k], i) => etape(s, k) ? i + 1 : a, 0);
  const couleur = s => { const a = avance(s); return a >= 6 ? 'fini' : a >= 3 ? 'pret' : a ? 'cours' : ''; };
  const ajouterSouci = (s, t) => ens(T('soucis'), 'l', 'x' + Date.now().toString(36), { s, t, h: Date.now(), ok: null });
  const ligneSouci = (s, avecLieu) => coche('so-' + s.i, s.t, s.ok, v => ens(T('soucis'), 'l', s.i, { s: s.s, t: s.t, h: s.h, ok: v ? Date.now() : null }), `${avecLieu && G.get(s.s) ? G.get(s.s).nom + ' · ' : ''}signalé le ${heure(s.h)}${s.ok ? ' · réglé le ' + heure(s.ok) : ''}`);

  function vLieu(id) { // bloc « organisation » d'un lieu de vote
    const l = G.get(id), d = doc(T(id)), c = controle(l), fait = c.filter(([k]) => d.c?.[k]).length, M = requis(id), present = M.filter(i => la(i.k, id)).length, ici = soucis().filter(s => s.s === id), g = gen(), L = O.lieux[id];
    const envoyer = e => { const i = document.getElementById('souci'), t = i.value.trim(); if (!t) { i.focus(); return; } i.value = ''; i.blur(); ajouterSouci(id, t); };
    return [el('h3', {}, 'Avancement'), el('p', { cl: 'doux' }, L.jours + '.'), L.prep && el('p', { cl: 'av' }, el('b', {}, 'Avant le montage : '), L.prep),
      ETAPES.map(([k, n]) => coche('et-' + k, n, d.e?.[k], v => pointer(id, k, v), d.e?.[k] && heure(d.e[k]))),
      el('h3', {}, 'À régler'), ici.map(s => ligneSouci(s)), el('div', { cl: 'saisie' }, el('input', { id: 'souci', 'aria-label': 'Problème ou manque à signaler', placeholder: 'Exemple : il manque une pendule', maxLength: 200, onkeydown: e => { if (e.key === 'Enter') envoyer(); } }), bt('Ajouter', envoyer)),
      det('ctl', `Contrôle du samedi (${fait} sur ${c.length})`, c.map(([k, n, u]) => [coche('ct-' + k, n, d.c?.[k], v => ens(T(id), 'c', k, v ? Date.now() : null)), u && el('p', { cl: 'doux', style: 'margin-left:32px' }, O.urne)]), fait < c.length && el('div', { cl: 'g' }, bt('Tout est bon', () => changerO(T(id), q => { q.c = { ...(q.c || {}) }; for (const [k] of c) q.c[k] ||= Date.now(); q.e = { ...(q.e || {}), controle: q.e?.controle || Date.now() }; })))),
      det('mat', `Matériel (${present} sur ${M.length} sur place)`, el('p', { cl: 'doux' }, 'Coche ce qui est arrivé. Quantités de 2026, à corriger si besoin. « Vide » veut dire que le matériel est déjà sur place.'), O.items.map(i => { const q = qte(i.k, id); return el('div', { cl: 'mat' }, coche('la-' + i.k, i.n, la(i.k, id), v => ens('m-' + id, 'la', i.k, v ? Date.now() : null)), i.k === 'isoloirs' ? el('b', { cl: 'qq' }, String(q)) : el('input', { id: 'q-' + i.k, type: 'number', min: 0, value: q ?? '', 'aria-label': 'Quantité : ' + i.n, onchange: e => { const v = e.target.value; e.target.blur(); ens('m-' + id, 'q', i.k, v === '' ? depart(i.k, id) : Math.max(0, Math.round(+v) || 0)); } })); }),
        present < M.length && el('div', { cl: 'g' }, bt('Tout est arrivé', () => changerO('m-' + id, q => { q.la = { ...(q.la || {}) }; for (const i of M) q.la[i.k] ||= Date.now(); })))),
      det('rep', 'Repas', champ('pers', 'Personnes à nourrir', pers(l), v => ens(T(id), 'r', 'n', v === '' ? null : Math.max(0, Math.round(+v) || 0)), { type: 'number', min: 0 }), champ('boul', 'Boulangerie qui livre', boul(id), v => ens(T(id), 'r', 'b', v))),
      det('iso', 'Électeurs et isoloirs', l.bv.map(n => { const b = lire('bureaux', 'b' + n), m = Math.max(1, Math.ceil((+b.ins || 0) / 300)), f = k => v => X.changer('bureaux', 'b' + n, { [k]: Math.max(0, Math.round(+v) || 0) }); return [el('b', {}, `Bureau ${n}, ${b.salle}`), el('div', { cl: 'deux' }, el('div', {}, champ('ins' + n, 'Inscrits', b.ins, f('ins'), { type: 'number', min: 0 })), el('div', {}, champ('iso' + n, 'Isoloirs', b.iso, f('iso'), { type: 'number', min: 0 }))), +b.iso < m && el('p', { cl: 'av' }, `Il faut au moins ${m} isoloirs (1 pour 300 inscrits).`)]; })),
      det('con', 'Contacts', l.bv.map(n => { const k = doc(T(id)).k?.[n] || {}, f = c => v => ens(T(id), 'k', n, { ...(doc(T(id)).k?.[n] || {}), [c]: v }); return [champ('chef' + n, `Bureau ${n} : responsable`, k.chef, f('chef')), champ('tel' + n, `Bureau ${n} : téléphone`, k.tel, f('tel'), { type: 'tel' }), k.tel && el('div', { cl: 'g' }, el('a', { cl: 'b', href: 'tel:' + k.tel.replace(/[^+\d]/g, '') }, 'Appeler'))]; })),
      det('not', 'Remarque', champ('rq', 'Remarque pour ce lieu', d.r?.note, v => ens(T(id), 'r', 'note', v), { zone: true }))];
  }

  /* onglet Bureaux : pointage */
  function vBureaux() {
    const ord = O.tournee.map(i => G.get(i)), k = pointe, f = ETAPES.find(e => e[0] === k), n = f ? lieux.filter(l => etape(l.id, k)).length : 0;
    return [el('label', { htmlFor: 'pointe' }, 'Afficher'), el('select', { id: 'pointe', onchange: e => { pointe = e.target.value; X.panneau(); } }, [['liste', 'Tous les lieux de vote'], ...ETAPES.map(([a, b]) => [a, 'Pointer : ' + b.toLowerCase()])].map(([a, b]) => el('option', { value: a, selected: a === pointe }, b))),
      f ? [el('p', { cl: 'jauge', style: `--v:${n / lieux.length * 100}%` }, el('b', {}, `${n} sur ${lieux.length}`), ' ' + f[1].toLowerCase()), el('p', { cl: 'doux' }, 'Dans l’ordre de la tournée du samedi.'), ord.map(l => el('div', { cl: 'mat' }, coche('p-' + l.id, l.nom, etape(l.id, k), v => pointer(l.id, k, v), bvs(l) + (etape(l.id, k) ? ' · ' + heure(etape(l.id, k)) : '')), bt('Voir', () => choisir({ c: 'lieu', id: l.id }))))]
        : lieux.map(l => { const a = avance(l.id), s = soucis().filter(q => q.s === l.id && !q.ok).length; return el('button', { cl: 'l', onclick: () => choisir({ c: 'lieu', id: l.id }) }, el('span', { cl: 'n ' + couleur(l.id) }, l.bv.join(' · ')), el('span', {}, el('b', {}, l.nom), el('small', {}, a ? ETAPES[a - 1][1] : l.adr, s ? el('b', { cl: 'rg' }, `${s} point${s > 1 ? 's' : ''} à régler`) : ''))); }),
      el('div', { cl: 'g' }, bt('Imprimer les fiches de contrôle', fiches))];
  }

  /* onglet À faire */
  const toutes = () => [...O.taches.filter(t => tour === 1 || t.j >= -7), ...Object.entries(doc(T('taches')).a || {}).filter(([, a]) => a).map(([id, a]) => ({ id, t: a.t, q: '', c: '', d0: a.d, perso: true }))].map(t => { const m = doc(T('taches')).l?.[t.id] || {}, d = m.d || t.d0; return { ...t, q: m.q ?? t.q, note: m.n || '', fait: m.f, date: d ? new Date(d + 'T12:00') : new Date(TOURS[tour].getFullYear(), TOURS[tour].getMonth(), TOURS[tour].getDate() + t.j, 12) }; }).sort((a, b) => a.date - b.date || (a.id < b.id ? -1 : 1));
  const majT = (id, p) => { const l = doc(T('taches')).l?.[id] || {}; ens(T('taches'), 'l', id, { ...l, ...p }); };
  function vTaches() {
    const l = toutes(), auj = new Date(new Date().toDateString()), reste = l.filter(t => !t.fait), S = soucis().filter(s => !s.ok), dans = Math.round((TOURS[tour] - auj) / J);
    const ligne = t => el('div', { cl: 'ta' }, coche('t-' + t.id, t.t, t.fait, v => majT(t.id, { f: v ? Date.now() : null }), `${jour(t.date)}${t.q ? ' · ' + t.q : ''}`), det('d-' + t.id, 'Détails', t.c && el('p', {}, t.c), champ('tq-' + t.id, 'Qui s’en charge', t.q, v => majT(t.id, { q: v })), el('label', { htmlFor: 'td-' + t.id }, 'Date'), el('input', { id: 'td-' + t.id, type: 'date', value: iso(t.date), onchange: e => { const v = e.target.value; e.target.blur(); if (v) majT(t.id, { d: v }); } }), champ('tn-' + t.id, 'Remarque', t.note, v => majT(t.id, { n: v }), { zone: true }), t.perso && el('div', { cl: 'g' }, bt('Supprimer cette tâche', () => ens(T('taches'), 'a', t.id, null), { cl: 'r' }))));
    const bloc = (n, x, c) => x.length ? [el('h3', { cl: c || '' }, `${n} (${x.length})`), x.map(ligne)] : null, sem = new Date(+auj + 14 * J), R = reste.filter(t => t.date < auj), P = reste.filter(t => t.date >= auj && t.date < sem), V = reste.filter(t => t.date >= sem);
    const ajout = () => { const i = document.getElementById('nt'), d = document.getElementById('nd'), v = i.value.trim(); if (!v) { i.focus(); return; } const q = d.value || iso(new Date()); i.value = ''; i.blur(); ens(T('taches'), 'a', 'x' + Date.now().toString(36), { t: v, d: q }); };
    return [chiffres([[dans > 0 ? dans : 0, dans > 1 ? 'jours restants' : 'jour restant'], [`${l.length - reste.length}/${l.length}`, 'tâches faites'], [S.length, 'à régler']]),
      S.length ? [el('h3', { cl: 'rg' }, 'À régler dans les bureaux'), S.map(s => ligneSouci(s, true))] : null,
      bloc('En retard', R, 'rg'), bloc('Dans les 15 jours', P), !R.length && !P.length && V.length ? el('p', { cl: 'av' }, `Rien d’urgent. Prochaine échéance : ${jour(V[0].date).replace(/\.$/, "")}.`) : null, bloc('Plus tard', V),
      el('h3', {}, 'Ajouter une tâche'), el('input', { id: 'nt', 'aria-label': 'Nouvelle tâche', placeholder: 'Ce qu’il faut faire', maxLength: 160, onkeydown: e => { if (e.key === 'Enter') ajout(); } }), el('div', { cl: 'saisie', style: 'margin-top:8px' }, el('input', { id: 'nd', type: 'date', 'aria-label': 'Date de la tâche', value: iso(new Date()) }), bt('Ajouter', ajout)),
      l.length > reste.length ? det('faites', `Tâches faites (${l.length - reste.length})`, l.filter(t => t.fait).map(ligne)) : null, el('p', { cl: 'doux' }, 'Échéances calculées depuis ton rétroplanning logistique. Les coches faites dans le Suivi ne sont pas reprises ici.')];
  }

  /* onglet Matériel */
  function vMateriel() {
    if (vueMat) { const i = item(vueMat); return [bt('Tout le matériel', () => { vueMat = null; X.panneau(); }), el('h2', { style: 'margin-top:14px' }, i.n), i.note && el('p', {}, i.note), (i.ou || i.qui) && el('p', { cl: 'doux' }, [i.ou && 'Rangé : ' + i.ou, i.qui && 'Mise en place : ' + i.qui].filter(Boolean).join(' · ')), champ('st', 'En stock, en bon état', stock(i), v => ens('general', 's', i.k, v === '' ? null : Math.max(0, Math.round(+v) || 0)), { type: 'number', min: 0 }), bilan(i), el('h3', {}, 'Par lieu'), O.tournee.map(s => G.get(s)).filter(l => qte(i.k, l.id) !== 0).map(l => el('div', { cl: 'mat' }, coche('lm-' + l.id, l.nom, la(i.k, l.id), v => ens('m-' + l.id, 'la', i.k, v ? Date.now() : null), bvs(l)), el('b', { cl: 'qq' }, txtQ(qte(i.k, l.id)))))]; }
    return [el('p', { cl: 'doux' }, 'Besoins repris de la liste de 2026. Touche une ligne pour saisir le stock et pointer les livraisons.'), O.items.map(i => { const b = besoin(i.k), s = stock(i), n = lieux.filter(l => qte(i.k, l.id) !== 0), p = n.filter(l => la(i.k, l.id)).length; return el('button', { cl: 'l', onclick: () => { vueMat = i.k; X.panneau(); } }, el('span', { cl: 'n ' + (s === null ? 'pa' : s < b ? 'manque' : 'pret') }, nb(b)), el('span', {}, el('b', {}, i.n), el('small', {}, s === null ? 'Stock à saisir' : s < b ? el('b', { cl: 'rg' }, `Il en manque ${nb(b - s)}`) : `${nb(s - b)} de réserve`, p ? ` · livré dans ${p} lieux sur ${n.length}` : ''))); }),
      el('div', { cl: 'g' }, bt('Copier le tableau', () => X.copier(tabMat())), bt('Télécharger (Excel)', () => X.csv('materiel-par-lieu.csv', tabMat())))];
  }
  const bilan = i => { const b = besoin(i.k), s = stock(i); return el('p', { cl: s !== null && s < b ? 'av' : 'doux' }, s === null ? `Il en faut ${nb(b)}. Saisis le stock pour voir s’il en manque.` : s < b ? `Il en faut ${nb(b)} : il en manque ${nb(b - s)}.` : `Il en faut ${nb(b)} : il en reste ${nb(s - b)} de réserve.`); };
  const tabMat = () => [['Bureaux', 'Lieu', 'Adresse', ...O.items.map(i => i.n)], ...O.tournee.map(s => { const l = G.get(s); return [l.bv.join(', '), l.nom, l.adr, ...O.items.map(i => txtQ(qte(i.k, s)))]; }), ['', 'Besoin total', '', ...O.items.map(i => besoin(i.k))], ['', 'Stock', '', ...O.items.map(i => stock(i) ?? '')]];

  /* onglet Repas */
  const pers = l => doc(T(l.id)).r?.n ?? l.bv.length * gen().pers, boul = s => doc(T(s)).r?.b ?? O.lieux[s].boul;
  function vRepas() {
    const g = gen(), P = lieux.reduce((a, l) => a + pers(l), 0), B = new Map(); for (const l of lieux) { const b = boul(l.id).trim() || 'Boulangerie à choisir'; B.set(b, [...(B.get(b) || []), l]); }
    const ch = (k, n) => el('div', {}, champ('g-' + k, n, g[k], v => ens('general', 'r', k, v === '' ? null : Math.max(0, Math.round(+v) || 0)), { type: 'number', min: 0 })), lg = (a, b, s) => el('div', { cl: 'mat' }, el('span', { cl: 'li' }, a, s && el('small', {}, s)), el('b', { cl: 'qq' }, nb(b)));
    return [el('h3', {}, 'À commander pour le dimanche'), lg('Croissants', P + g.matin), lg('Pains au chocolat', P + g.matin), lg('Plateaux du midi', P + g.midi, 'Livrés entre 10 h 45 et 12 h'), lg('Sandwichs du soir', P + g.soir), lg('Dosettes de café', (P + g.matin) * g.dos, 'Hypothèse à régler ci-dessous'), lg('Plateaux du samedi midi', g.samedi, 'Équipe de contrôle, en mairie'),
      el('p', { cl: 'doux' }, `${nb(P)} personnes dans les bureaux, plus la mairie et les services de soutien. Chiffres de 2024, à confirmer avec les effectifs.`),
      el('h3', {}, 'Réglages'), el('div', { cl: 'deux' }, ch('pers', 'Personnes par bureau'), ch('dos', 'Dosettes par personne'), ch('matin', 'Mairie, matin'), ch('midi', 'Mairie, midi'), ch('soir', 'Mairie, soir'), ch('samedi', 'Samedi midi')),
      el('h3', {}, 'Livraisons par boulangerie'), el('p', { cl: 'doux' }, 'Répartition de 2024. Touche un lieu pour changer.'), [...B].map(([b, l]) => det('b-' + b, `${b} : ${nb(l.reduce((a, x) => a + pers(x), 0))} personnes`, l.map(x => el('button', { cl: 'l', onclick: () => { ouverts.add('rep'); choisir({ c: 'lieu', id: x.id }); } }, el('span', { cl: 'n' }, String(pers(x))), el('span', {}, el('b', {}, x.nom), el('small', {}, `${x.adr} · ${bvs(x)}`)))))),
      el('div', { cl: 'g' }, bt('Copier le tableau', () => X.copier(tabRep())), bt('Télécharger (Excel)', () => X.csv(`repas-tour-${tour}.csv`, tabRep())))];
  }
  const tabRep = () => { const g = gen(); return [['Bureaux', 'Lieu', 'Adresse', 'Boulangerie', 'Croissants', 'Pains au chocolat', 'Plateaux midi', 'Sandwichs soir'], ...lieux.map(l => [l.bv.join(', '), l.nom, l.adr, boul(l.id), pers(l), pers(l), pers(l), pers(l)]), ['', 'Mairie et soutien', '80 boulevard Jean Jaurès', '', g.matin, g.matin, g.midi, g.soir]]; };

  /* fiches de contrôle à imprimer */
  function fiches() {
    const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), d = TOURS[tour].toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const page = (s, n) => { const l = G.get(s), p = panneaux().filter(o => o.bv?.some(b => l.bv.includes(b))); return `<section><p class="t">Contrôle du samedi · scrutin du ${d} · étape ${n + 1} sur ${O.tournee.length}</p><h1>${e(l.nom)}</h1><p>${e(l.adr)} · ${e(bvs(l))}</p>${p.map(o => `<p>Panneaux P${e(o.num)} : ${e(o.cons)}</p>`).join('')}<div class="d"><div><h2>À vérifier</h2>${controle(l).map(c => `<p class="c">${e(c[1])}</p>`).join('')}</div><div><h2>Matériel</h2><table>${requis(s).map(i => `<tr><td class="c">${e(i.n)}</td><td>${e(txtQ(qte(i.k, s)))}</td></tr>`).join('')}</table><h2>À régler</h2><div class="v"></div></div></div><p class="u">Contenu de l’urne : ${e(O.urne)}</p><p>Contrôlé par : ____________________  Heure : __________</p></section>`; };
    X.imprimer( `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>Fiches de contrôle</title><style>@page{size:A4;margin:12mm}body{font:12px/1.35 Arial,sans-serif;margin:0;color:#000}section{break-after:page;padding:8px}h1{font-size:22px;margin:4px 0}h2{font-size:14px;margin:10px 0 4px}p{margin:3px 0}.t,.u{color:#444}.d{display:grid;grid-template-columns:1.3fr 1fr;gap:18px}.c::before{content:"";display:inline-block;width:11px;height:11px;border:1.3px solid #000;margin-right:7px;vertical-align:-2px}p.c{margin:6px 0}table{width:100%;border-collapse:collapse}td{border-bottom:1px solid #bbb;padding:4px 0}td+td{text-align:right;font-weight:700}.v{height:130px;border:1px solid #999}</style>${O.tournee.map(page).join('')}</html>`);
  }
  const choixTour = () => [1, 2].map(n => bt(`${n === 1 ? '1er' : '2e'} tour · ${n === 1 ? 11 : 25} avril`, () => { tour = n; X.tour(); }, { id: 'tour' + n, 'aria-pressed': String(n === tour) }));
  return { vLieu, vBureaux, vTaches, vMateriel, vRepas, choixTour, couleur, cle: () => tour + pointe + vueMat, accueil: () => { vueMat = null; } };
}
