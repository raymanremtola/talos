
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dI = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
const longD = s => dI(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const shortD = s => s ? dI(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
const TY = { salle: ["Réservation", "res"], mariage: ["Mariage", "mar"], reunion: ["Réunion", "reu"], ceremonie: ["Cérémonie", "cer"], evenement: ["Évènement", "evt"], autre: ["", "aut"] };
const S = { r: new Map(), db: null, mode: "ecran", canEdit: false, canKnown: false, tab: "avenir", edit: null, ok: false, name: "", from: "", pending: null, doneAt: 0, emb: null };
const all = () => [...S.r.values()].filter(e => e && e.d && e.t);
const sortE = (a, b) => (a.d + (a.h || "")).localeCompare(b.d + (b.h || ""));
const multi = e => !!(e.df && e.df > e.d);

const hF = h => { if (!h) return ""; const [a, b] = h.split(":"); return `${+a}h${b === "00" ? "" : b}`; };
const enMin = h => { const [a, b] = h.split(":"); return a * 60 + +b; };
const duree = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? pad(m % 60) : ""}`;
const maj1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const SANS_FIN = 120; // un évènement sans heure de fin reste « en ce moment » deux heures

function tick() { const d = new Date(); $("clk").textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`; $("dte").textContent = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }

function etatDe(e, td, m) {
  if (e.d > td) return "avenir";
  if (multi(e) || !e.h) return "jour";
  const a = enMin(e.h), z = e.hf && e.hf > e.h ? enMin(e.hf) : a + SANS_FIN;
  return m < a ? "avenir" : m < z ? "now" : "past";
}
const NAT = { mariage: "Mariage", reunion: "Réunion", ceremonie: "Cérémonie", evenement: "Évènement", salle: "Réservation", travaux: "Travaux", autre: "Autre" };
const puce = e => { const n = NAT[e.type] ? e.type : "autre"; return `<span class="nat n-${n}">${NAT[n]}</span>`; };
const titre = e => { const m = e.type === "mariage" && e.t.match(/^mariage\s+(?:de\s+|d['’]\s*)?(?=(?:M\.|Mme|Mlle|MM\.|Monsieur|Madame)\s)(.+)$/i); return m ? m[1].replace(/ et de (?=(?:M\.|Mme|Mlle|Monsieur|Madame)\s)/i, " et ") : e.t; };
const mots = s => norme(s).split(/[^a-z0-9]+/).filter(x => x.length > 2), norme = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const finCourte = (e, d) => { const a = dI(e.df), b = dI(d); return `jusqu'au ${a.getDate()}${a.getMonth() === b.getMonth() ? "" : " " + a.toLocaleDateString("fr-FR", { month: "short" })}`; };
function ouTra(e) { const t = mots(e.t), niv = e.niv === "Rez-de-chaussée" ? "RDC" : e.niv; return [mots(e.s).every(x => t.includes(x)) ? "" : e.s, niv === "RDC" && t.includes("rdc") ? "" : niv].filter(Boolean).join(", "); }

function row(e, d, etat, note) {
  const tra = e.type === "travaux", long = multi(e) && e.df > d;
  const fin = multi(e) && e.h ? (long ? finCourte(e, d) : "dernier jour") : "";
  const h = !e.h ? (long ? `<small>${esc(finCourte(e, d))}</small>` : multi(e) ? "<small>dernier jour</small>" : tra ? "" : "<small>journée</small>") : `<b>${esc(hF(e.h))}</b>${e.hf ? `<small>à ${esc(hF(e.hf))}</small>` : ""}`;
  const l2 = tra ? [e.qui ? `<b>${esc(e.qui)}</b>` : "", esc(ouTra(e))].filter(Boolean).join(" · ") + (e.qui ? "" : ' <i class="ap">intervenant à préciser</i>') : esc(e.s || "Salle à préciser");
  return `<article class="r ${etat}${tra ? " tra" : ""}"><div class="t">${h}</div>${puce(e)}<div class="x"><h3>${esc(titre(e))}${etat === "now" ? ' <em class="ec">en ce moment</em>' : etat === "past" ? ' <em class="ec">terminé</em>' : ""}</h3><p>${l2}${fin ? " · " + esc(fin) : ""}</p>${e.n && note ? `<p class="cs">${esc(e.n)}</p>` : ""}</div>${tra ? "" : comBtn(e.id)}</article>`;
}

function une(k, e, on, ou, av, serre) {
  const t = titre(e), c = serre || t.length > 90 ? "s" : t.length > 46 ? "m" : "";
  return `<section class="${c}"><p class="k${on ? " on" : ""}">${esc(k)}</p>${puce(e)}<h2>${esc(t)}</h2><p class="ou"><b>${esc(e.s || "Salle à préciser")}</b>${ou ? ", " + esc(ou) : ""}</p>${av == null ? "" : `<div class="av"><i style="width:${av}%"></i></div>`}</section>`;
}
S.tra = new Map(); S.sem = "";
(async () => { const db = await window.claude.use("db"); db.collection("tra").onSnapshot(s => { S.tra = new Map(s.docs.map(d => [d.id, { ...d.data(), id: d.id, type: "travaux" }])); render(); }); })();
function ajuste() { const u = $("une"), p = u.parentElement; for (const d of [false, true]) { p.classList.toggle("dense", d); for (let k = 1; k >= (d ? .55 : .8); k -= .05) { u.style.fontSize = k + "em"; if (u.scrollHeight <= u.clientHeight + 1) return; } } }
addEventListener("resize", () => S.mode === "ecran" && ajuste());

function pose(el, html) { if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html; }

const plusJ = (s, n) => { const d = dI(s); d.setDate(d.getDate() + n); return iso(d); };
const jourDe = (e, d) => e.d <= d && (e.df > e.d ? e.df : e.d) >= d;
const SALLES = ["Salle des mariages", "Salle d'attente des mariages", "Salle du conseil", "Salle des commissions", "Salle de réunion", "Salle maquette", "Salon d'honneur", "Salons de l'Hôtel de Ville", "Accueil"];
function sallesDe(lieu) {
  let t = norme(lieu).replace(/’/g, "'"); const r = [], si = (x, n) => x.test(t) && r.push(SALLES[n]);
  if (/attente/.test(t)) { r.push(SALLES[1]); t = t.replace(/(salle )?d.attente( des? mariages?)?/g, ""); }
  si(/salle (des? )?mariages?/, 0); si(/salle (du )?conseil/, 2); si(/salle (des? )?commissions?/, 3); si(/salle (des? )?reunions?/, 4); si(/maquette/, 5); si(/salons? d.honneur|tous les salons/, 6); si(/salons de l|tous les salons|^ *(les )?salons *$/, 7); si(/^ *accueil *$/, 8);
  return r;
}
S.occ = []; S.pl = null; // S.pl = { jour, salle, fixe }
(async () => { const db = await window.claude.use("db"); db.collection("occ").onSnapshot(s => { S.occ = s.docs.map(d => { const x = d.data(); return { ...x, id: d.id, salles: x.s || [], cache: true }; }); render(); }); })();
const occupations = () => [...all().map(e => ({ ...e, salles: sallesDe(e.s) })), ...S.occ].filter(e => e.salles.length).sort((a, b) => a.d.localeCompare(b.d) || (a.h || "").localeCompare(b.h || ""));
function etatSalle(O, salle, td, m) {
  const L = O.filter(e => e.salles.includes(salle) && jourDe(e, td)).map(e => [e, etatDe(e, td, m)]), c = L.find(([, x]) => x === "now")?.[0], j = L.some(([, x]) => x === "jour"), a = L.find(([, x]) => x === "avenir")?.[0];
  if (c) { let f = c.hf; for (const [e] of L) if (f && e.h && e.h <= f && e.hf > f) f = e.hf; return [1, f ? `Occupée jusqu'à ${hF(f)}` : "Occupée"]; }
  return j ? [1, "Réservée toute la journée"] : a ? [0, `Libre jusqu'à ${hF(a.h)}`] : [0, "Libre"];
}
const heures = e => multi(e) || !e.h ? "Toute la journée" : hF(e.h) + (e.hf ? ` à ${hF(e.hf)}` : "");
const nomJour = (d, td) => { const x = d === td ? "Aujourd'hui" : d === plusJ(td, 1) ? "Demain" : ""; return x ? `<b>${x}</b> ${esc(longD(d))}` : `<b>${esc(maj1(longD(d)))}</b>`; };
function dessineSalles() {
  const n = new Date(), td = iso(n), m = n.getHours() * 60 + n.getMinutes(), O = occupations(), P = S.pl, el = $("pl"); if (P.jour < td) P.jour = td;
  let h = `<header><h2>${P.salle ? esc(P.salle) : "Planning des salles"}</h2><button type="button" id="pl-x"><i class="ti ti-x"></i> Fermer</button></header>`;
  if (P.salle) {
    const [o, t] = etatSalle(O, P.salle, td, m), L = O.filter(e => e.salles.includes(P.salle)), J = [];
    for (let d = td; d <= plusJ(td, 90) && J.length < 40; d = plusJ(d, 1)) { const l = L.filter(e => jourDe(e, d) && !(d === td && etatDe(e, td, m) === "past")); if (l.length) J.push([d, l]); }
    h += `<nav><button type="button" data-salle="">‹ Toutes les salles</button><span class="maint${o ? " occ" : ""}">En ce moment : <b>${esc(t.charAt(0).toLowerCase() + t.slice(1))}</b></span></nav><div class="pll" tabindex="0">`
      + (J.map(([d, l]) => `<section class="j${d === td ? " auj" : ""}"><h2>${nomJour(d, td)}</h2>${l.map(e => `<div class="pr"><b>${esc(heures(e))}</b>${e.cache ? '<span class="nat n-occ">Occupée</span><span class="mut">Réservée par le service</span>' : `${puce(e)}<span>${esc(titre(e))}</span>`}</div>`).join("")}</section>`).join("") || '<p class="vd">Aucune réservation à venir</p>')
      + (J.length ? '<p class="vd">Libre le reste du temps</p>' : "") + "</div>";
  } else {
    h += `<nav><button type="button" data-pj="-1" aria-label="Jour précédent"${P.jour === td ? " disabled" : ""}><i class="ti ti-chevron-left"></i></button><span class="jr">${nomJour(P.jour, td)}</span><button type="button" data-pj="1" aria-label="Jour suivant"><i class="ti ti-chevron-right"></i></button>${P.jour === td ? "" : '<button type="button" data-pj="0">Aujourd\'hui</button>'}</nav><div class="pll" tabindex="0">`
      + SALLES.map(x => { const l = O.filter(e => e.salles.includes(x) && jourDe(e, P.jour)), [o, t] = P.jour === td ? etatSalle(O, x, td, m) : [l.length, l.length ? "" : "Libre"];
        return `<button type="button" class="ps" data-salle="${esc(x)}"><span class="n"><b>${esc(x)}</b>${l.length && t ? `<small class="${o ? "occ" : ""}">${esc(t)}</small>` : ""}</span><span class="c">${l.map(e => { const p = P.jour === td && etatDe(e, td, m) === "past"; return `<i class="n-${e.cache ? "occ" : NAT[e.type] ? e.type : "autre"}${p ? " p" : ""}"><b>${esc(heures(e))}</b> ${e.cache ? "Occupée" : NAT[e.type] || "Autre"}</i>`; }).join("") || "<em>Libre toute la journée</em>"}</span><i class="ti ti-chevron-right"></i></button>`; }).join("") + "</div>";
  }
  const y = el.querySelector(".pll")?.scrollTop || 0, f = el.contains(document.activeElement); if (el.dataset.h === h) return;
  pose(el, h); if (P.vue === P.salle + P.jour) el.querySelector(".pll").scrollTop = y; P.vue = P.salle + P.jour; if (f) el.querySelector("nav button:not([disabled])")?.focus();
}
function ouvreSalles(salle, fixe) { fermeReg(); S.pl = { jour: iso(new Date()), salle: salle || "", fixe: fixe || S.pl?.fixe }; $("pl").hidden = false; $("pl-o").setAttribute("aria-expanded", "true"); dessineSalles(); }
function fermeSalles() { if (!S.pl) return; S.pl = null; $("pl").hidden = true; $("pl-o").setAttribute("aria-expanded", "false"); }
{
  let mi = 0; const zone = [$("pl"), $("pl-o").parentElement];
  zone[1].addEventListener("pointerover", ev => { const b = ev.target.closest("button"); clearTimeout(mi); if (ev.pointerType !== "mouse" || !b || b.id === "rg-o" || S.rg || S.pl?.fixe) return; mi = setTimeout(() => ouvreSalles(b.dataset.salle), 280); });
  zone[0].addEventListener("pointerenter", () => clearTimeout(mi));
  for (const z of zone) z.addEventListener("pointerleave", ev => { clearTimeout(mi); if (ev.pointerType === "mouse" && !S.pl?.fixe) mi = setTimeout(fermeSalles, 650); });
  document.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.id === "pl-o") { clearTimeout(mi); if (S.pl?.fixe) { fermeSalles(); return; } ouvreSalles("", true); }
    else if (b.id === "pl-x") { fermeSalles(); $("pl-o").focus(); }
    else if (b.dataset.salle !== undefined) { clearTimeout(mi); const j = S.pl?.jour; ouvreSalles(b.dataset.salle, true); if (j && !b.dataset.salle) { S.pl.jour = j; dessineSalles(); } }
    else if (b.dataset.pj) { S.pl.fixe = true; const k = +b.dataset.pj, td = iso(new Date()); S.pl.jour = k ? plusJ(S.pl.jour, k) : td; dessineSalles(); }
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && S.pl && !$("com").open) { fermeSalles(); $("pl-o").focus(); } });
}
S.reg = new Map(); S.rg = false; const RG = { i: "", corr: null, m: 0 };
(async () => { const db = await window.claude.use("db"); db.collection("reg").onSnapshot(s => { S.reg = new Map(s.docs.map(d => [d.id, { ...d.data(), id: d.id }])); regBouton(); if (S.rg) dessineReg(); }); })();
const jourMs = t => iso(new Date(t)), heureMs = t => { const d = new Date(t); return hF(`${pad(d.getHours())}:${pad(d.getMinutes())}`); }, hhmm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const OBJ = { badge: "Badge", cle: "Clé" }, objetDe = x => `${OBJ[x.objet]}${x.num ? " " + x.num : ""}`, du = x => x.objet && !x.rendu;
const quandReg = t => { const j = jourMs(t), td = iso(new Date()); return j === td ? heureMs(t) : `${j === plusJ(td, -1) ? "hier" : "le " + dI(j).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} à ${heureMs(t)}`; };
function regBouton() {
  const L = [...S.reg.values()], n = L.filter(x => !x.dep).length, r = L.filter(x => x.dep && du(x)).length;
  pose($("rg-n"), [n ? `<em>${n} sur place</em>` : "", r ? `<em class="al">${r} à rendre</em>` : ""].join(""));
}
function regLigne(x) {
  const parti = !!x.dep, b = (q, t, c = "") => `<button type="button" class="${c}" data-rg="${q}" data-id="${esc(x.id)}">${t}</button>`;
  const act = !parti ? (du(x) ? b("depart+", `Départ, ${x.objet === "cle" ? "clé rendue" : "badge rendu"}`, "pri") + b("depart", `Départ sans ${x.objet === "cle" ? "la clé" : "le badge"}`) : b("depart", "Noter le départ", "pri")) : du(x) ? b("rendu", x.objet === "cle" ? "Clé rendue" : "Badge rendu", "pri") : "";
  const vieux = !parti && jourMs(x.a) < iso(new Date());
  return `<article class="rl${parti && !du(x) ? " fini" : ""}"><div class="q"><b>${esc(parti ? `${quandReg(x.a)}` : maj1(quandReg(x.a)))}</b><small${vieux ? ' class="al"' : ""}>${parti ? `parti ${esc(quandReg(x.dep))}` : vieux ? "départ non noté" : "arrivée"}</small></div><div class="x"><h3>${esc(x.ent)}</h3><p>${esc(x.nom)}</p>${x.motif || x.lieu ? `<p>${esc([x.motif, x.lieu].filter(Boolean).join(" · "))}</p>` : ""}</div>${x.objet ? `<span class="ob${du(x) ? " du" : ""}"><i class="ti ti-${x.objet === "cle" ? "key" : "id-badge-2"}"></i>${esc(objetDe(x))}${x.rendu ? "<small>rendu" + (x.objet === "cle" ? "e" : "") + ` ${esc(quandReg(x.rendu))}</small>` : ""}</span>` : "<span></span>"}<div class="a">${act}${b("corriger", '<i class="ti ti-pencil"></i><span>Corriger</span>', "co")}</div></article>`;
}
function dessineReg() {
  const td = iso(new Date()), L = [...S.reg.values()], ici = L.filter(x => !x.dep).sort((a, b) => b.a - a.a), rendre = L.filter(x => x.dep && du(x)).sort((a, b) => a.dep - b.dep), finis = L.filter(x => x.dep && !du(x) && [x.a, x.dep, x.rendu].some(t => t && jourMs(t) === td)).sort((a, b) => b.dep - a.dep);
  const bloc = (t, l, c = "", vide = "") => l.length || vide ? `<section class="j ${c}"><h2><b>${t}</b>${l.length ? ` ${l.length}` : ""}</h2>${l.map(regLigne).join("") || `<p class="vd">${vide}</p>`}</section>` : "";
  pose($("rg-l"), bloc("Sur place", ici, "auj", "Aucune entreprise sur place") + bloc("Badges et clés à rendre", rendre, "rdr") + bloc("Partis aujourd'hui", finis));
}
function regForm(x) {
  const f = $("rg-f"), td = iso(new Date()); RG.corr = x || null; RG.i = x ? x.id : "r" + crypto.randomUUID().replace(/-/g, ""); f.reset(); f.hidden = false; $("rg-new").hidden = true; $("rg-e").textContent = "";
  const T = x ? [] : [...S.tra.values()].filter(e => jourDe(e, td)); $("rg-t").hidden = !T.length;
  $("rg-t").innerHTML = T.length ? "<b>Travaux prévus aujourd'hui</b>" + T.map(e => `<button type="button" data-rt="${esc(e.id)}">${esc([e.h && hF(e.h), e.qui, e.t].filter(Boolean).join(" · "))}</button>`).join("") : "";
  for (const k of ["ent", "nom", "motif", "lieu", "num"]) f.elements[k].value = x?.[k] || ""; f.elements.objet.value = x?.objet || "";
  f.elements.h.value = hhmm(x ? x.a : Date.now()); f.elements.h.dataset.v = f.elements.h.value; f.elements.hd.value = x?.dep ? hhmm(x.dep) : ""; $("rg-hd").hidden = !x?.dep; f.elements.prenom.value = localStorage.getItem("talos-prenom") || ""; $("rg-p").hidden = S.canEdit;
  $("rg-ok").textContent = x ? "Enregistrer la correction" : "Enregistrer l'arrivée"; regObjet(); f.scrollIntoView({ block: "nearest" }); f.elements.ent.focus();
}
function regObjet() { const o = $("rg-f").elements.objet.value; $("rg-num").hidden = !o; $("rg-num").querySelector("span").textContent = o === "cle" ? "Quelle clé ?" : "Numéro du badge"; }
function regFermeForm() { $("rg-f").hidden = true; $("rg-f").reset(); $("rg-new").hidden = false; RG.corr = null; }
const regSaisie = () => !$("rg-f").hidden && ["ent", "nom", "motif", "lieu"].some(k => $("rg-f").elements[k].value.trim());
function ouvreReg() { fermeSalles(); S.rg = true; $("rg").hidden = false; $("rg-o").setAttribute("aria-expanded", "true"); dessineReg(); }
function fermeReg() { if (!S.rg) return; S.rg = false; regFermeForm(); $("rg-m").hidden = true; $("rg").hidden = true; $("rg-o").setAttribute("aria-expanded", "false"); }
function regDit(t, defaire, ko) { clearTimeout(RG.m); const m = $("rg-m"); m.hidden = false; m.className = ko ? "ko" : ""; m.innerHTML = `<span>${esc(t)}</span>${defaire ? '<button type="button" id="rg-u">Annuler</button>' : ""}`; RG.u = defaire; RG.m = setTimeout(() => { m.hidden = true; }, ko ? 12000 : 9000); }
const regEnvoi = (quoi, i, x = {}) => TALOS.ecrit("registre", { quoi, i, prenom: S.canEdit ? "" : localStorage.getItem("talos-prenom") || "", ...x });
$("rg-f").addEventListener("change", ev => { if (ev.target.name === "objet") { regObjet(); if (ev.target.value) $("rg-f").elements.num.focus(); } });
$("rg-f").addEventListener("submit", async ev => {
  ev.preventDefault(); const f = ev.target, v = k => f.elements[k].value.trim(), c = RG.corr; if (!v("ent") || !v("nom")) { $("rg-e").textContent = "Indiquez l'entreprise et le nom de la personne."; return; }
  if (!S.canEdit) localStorage.setItem("talos-prenom", v("prenom")); const o = Object.fromEntries(["ent", "nom", "motif", "lieu", "objet", "num"].map(k => [k, v(k)]));
  if (v("h") && v("h") !== f.elements.h.dataset.v) o.h = v("h"); if (c?.dep && v("hd") && v("hd") !== hhmm(c.dep)) o.hd = v("hd");
  $("rg-ok").disabled = true;
  try { await regEnvoi(c ? "corriger" : "arrivee", RG.i, o); regFermeForm(); regDit(c ? "Correction enregistrée." : `Arrivée enregistrée : ${o.ent}.`); $("rg-new").focus(); } catch (e) { $("rg-e").textContent = "Non enregistré : " + e.message; }
  $("rg-ok").disabled = false;
});
$("rg-o").addEventListener("click", () => S.rg ? fermeReg() : ouvreReg());
$("rg").addEventListener("click", async ev => {
  const b = ev.target.closest("button"); if (!b) return;
  if (b.id === "rg-x") { fermeReg(); $("rg-o").focus(); } else if (b.id === "rg-new") regForm(); else if (b.id === "rg-c") { regFermeForm(); $("rg-new").focus(); }
  else if (b.dataset.rt) { const e = S.tra.get(b.dataset.rt), f = $("rg-f").elements; if (!e) return; f.ent.value = e.qui || ""; f.motif.value = e.t; f.lieu.value = [e.s, e.niv].filter(Boolean).join(", ").slice(0, 120); (e.qui ? f.nom : f.ent).focus(); }
  else if (b.id === "rg-u" && RG.u) { const [i, x] = RG.u; b.disabled = true; try { await regEnvoi("annuler", i, x); regDit("Annulé."); } catch (e) { regDit("Impossible d'annuler : " + e.message, null, true); } }
  else if (b.dataset.rg) {
    const x = S.reg.get(b.dataset.id), q = b.dataset.rg; if (!x) return; if (q === "corriger") return regForm(x);
    b.disabled = true;
    try { await regEnvoi(q === "rendu" ? "rendu" : "depart", x.id, q === "depart+" ? { rendu: true } : {}); regDit(q === "rendu" ? `${objetDe(x)} : retour noté.` : `Départ noté : ${x.ent}.`, [x.id, { dep: q !== "rendu", rendu: q !== "depart" }]); } catch (e) { regDit("Non enregistré : " + e.message, null, true); b.disabled = false; }
  }
});
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && S.rg && !$("com").open) { if (!$("rg-f").hidden) { regFermeForm(); $("rg-new").focus(); } else { fermeReg(); $("rg-o").focus(); } } });
regBouton();

function renderScreen() {
  const n = new Date(), td = iso(n), dem = plusJ(td, 1), m = n.getHours() * 60 + n.getMinutes(), A = all().sort(sortE), W = [...S.tra.values()].sort((a, b) => a.d.localeCompare(b.d) || a.t.localeCompare(b.t));
  const T = A.filter(e => jourDe(e, td)).map(e => [e, etatDe(e, td, m)]), de = x => T.filter(([, s]) => s === x).map(([e]) => e), now = de("now"), apres = de("avenir"), jour = de("jour"), past = de("past");
  let h = "";
  if (now.length) { const L = now.slice(0, 3); h = L.map(e => une("En ce moment", e, true, e.hf ? `jusqu'à ${hF(e.hf)}` : `depuis ${hF(e.h)}`, e.hf ? Math.round((m - enMin(e.h)) / (enMin(e.hf) - enMin(e.h)) * 100) : null, L.length > 1)).join(""); }
  else if (apres.length) { const L = apres.filter(e => e.h === apres[0].h).slice(0, 3); h = L.map(e => une(`Dans ${duree(enMin(e.h) - m)}`, e, false, `à ${hF(e.h)}`, null, L.length > 1)).join(""); }
  else if (S.ok) { const p = A.find(e => e.d > td); h = `<section class="calme"><h2>${past.length ? "Les <span class=\"nb\">rendez-vous</span> du jour sont terminés" : "Aucun <span class=\"nb\">rendez-vous</span> aujourd'hui"}</h2>${p ? `<p class="ou">Prochain : <b>${esc(longD(p.d))}</b>${p.h ? " à " + esc(hF(p.h)) : ""}</p>` : ""}</section>`; }
  pose($("une"), h);
  const O = occupations(), salles = SALLES.filter(x => O.some(e => e.salles.includes(x) && jourDe(e, td)));
  pose($("rooms"), salles.length ? salles.map(x => { const [o, t] = etatSalle(O, x, td, m); return `<button type="button" data-salle="${esc(x)}" class="${o ? "occ" : ""}"><b>${esc(x)}</b><span>${esc(t)}</span></button>`; }).join("") : S.ok ? "<p>Aucune salle réservée aujourd'hui</p>" : "");
  if (S.pl) dessineSalles();
  if (S.rg) dessineReg();
  const lundi = plusJ(td, -((n.getDay() + 6) % 7)), sems = [1, 2, 3, 4].map(i => plusJ(lundi, 7 * i)); if (!sems.includes(S.sem)) S.sem = "";
  const court = s => dI(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(/^1 /, "1er ");
  pose($("sem"), [["", "Prochains jours"], ...sems.map((s, i) => [s, i ? `Sem. du ${court(s)}` : "Semaine prochaine"])].map(([v, l]) => `<button type="button" data-sem="${v}" aria-pressed="${S.sem === v}">${l}</button>`).join(""));
  const vu = new Set(), blocs = [], X = d => [A.filter(e => jourDe(e, d)), W.filter(e => jourDe(e, d))];
  const debut = S.sem || td, fin = S.sem ? plusJ(S.sem, 6) : plusJ(td, 60);
  for (let d = debut; d <= fin; d = plusJ(d, 1)) {
    const [ev, tr] = X(d); if (!ev.length && !tr.length && d !== td) continue;
    if (!S.sem && d > plusJ(td, 9) && blocs.length > 4) break;
    const seul = d !== td && !tr.length && ev.every(multi), cle = seul ? ev.map(e => e.id).join() : "", av = blocs[blocs.length - 1];
    if (seul && av && av.cle === cle && av.b === plusJ(d, -1)) { av.b = d; continue; }
    blocs.push({ a: d, b: d, cle, ev, tr });
  }
  const p = blocs.map(({ a, b, ev, tr }) => {
    const note = e => { const k = vu.has(e.id); vu.add(e.id); return !k; }, fx = e => e.h && (e.tra || !multi(e)), L = [...ev, ...tr.map(e => ({ ...e, tra: true }))].sort((x, y) => fx(x) && fx(y) ? x.h.localeCompare(y.h) : fx(x) ? -1 : fx(y) ? 1 : !!x.tra - !!y.tra), et = e => !e.tra && a === td ? etatDe(e, td, m) : "avenir";
    const passe = L.filter(e => et(e) === "past"), reste = L.filter(e => et(e) !== "past"), lignes = l => l.map(e => row(e, a, et(e), note(e))).join("");
    const nom = a !== b ? `<b>Du ${esc(longD(a))} au ${esc(longD(b))}</b>` : a === td ? `<b>Aujourd'hui</b> ${esc(longD(a))}` : a === dem ? `<b>Demain</b> ${esc(longD(a))}` : `<b>${esc(maj1(longD(a)))}</b>`;
    return `<section class="j${a === td ? " auj" : ""}"><h2>${nom}</h2>${passe.length > 2 ? `<details class="fin"${S.finOuvert ? " open" : ""}><summary>${passe.length} terminés</summary>${lignes(passe)}</details>` : lignes(passe)}${lignes(reste)}${L.length ? "" : '<p class="vd">Rien de prévu</p>'}</section>`;
  }).join("");
  const el = $("lst"), y = el.scrollTop; pose(el, S.ok ? p || '<p class="vd">Rien de prévu cette semaine</p>' : ""); el.scrollTop = y;
  ajuste(); suite();
}
function suite() { const el = $("lst"); $("plus").hidden = el.scrollHeight - el.clientHeight - el.scrollTop < 12; }
{
  const el = $("lst"); let retour = 0;
  const geste = () => { clearTimeout(retour); retour = setTimeout(() => { if ($("com").open || regSaisie()) return geste(); S.sem = ""; fermeSalles(); fermeReg(); render(); el.scrollTo({ top: 0 }); }, 120000); };
  for (const x of ["pointerdown", "wheel", "touchstart", "keydown"]) document.addEventListener(x, geste, { passive: true });
  el.addEventListener("scroll", suite, { passive: true }); addEventListener("resize", suite);
  el.addEventListener("toggle", ev => { S.finOuvert = ev.target.open; suite(); }, true);
  $("plus").addEventListener("click", () => el.scrollBy({ top: el.clientHeight * .8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  $("sem").addEventListener("click", ev => { const b = ev.target.closest("[data-sem]"); if (!b) return; S.sem = b.dataset.sem; render(); el.scrollTop = 0; suite(); $("sem").querySelector('[aria-pressed="true"]').focus(); });
}

function renderGestion() {
  const td = iso(new Date()), A = all().sort(sortE);
  const tabs = [["avenir", "À venir", e => (e.df || e.d) >= td], ["passe", "Passées", e => (e.df || e.d) < td]];
  $("tabs").innerHTML = tabs.map(([id, l, f]) => `<button type="button" class="btn" data-tab="${id}" aria-pressed="${S.tab === id}">${l} (${A.filter(f).length})</button>`).join("");
  let L = A.filter(tabs.find(t => t[0] === S.tab)[2]); if (S.tab === "passe") L = L.reverse();
  $("tb").innerHTML = L.map(e => { const [tl, tc] = TY[e.type] || TY.autre; return `<tr><td><b>${esc(dI(e.d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }))}</b>${multi(e) ? `<div class="mut">au ${esc(shortD(e.df))}</div>` : ""}</td><td>${esc(e.h || "Journée")}${e.hf ? " – " + esc(e.hf) : ""}</td><td>${tl ? `<span class="pill ${tc}">${esc(tl)}</span> ` : ""}${esc(e.t)}${e.n ? `<div class="mut">${esc(e.n)}</div>` : ""}${e.by ? `<div class="mut">Modifié par ${esc(e.by)} le ${esc(new Date(e.maj).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }))}</div>` : e.src ? `<div class="mut">Repris de l'agenda de la Régie</div>` : ""}</td><td>${esc(e.s || "")}</td><td style="white-space:nowrap">${comBtn(e.id)} ${e.id.startsWith("g-") ? `<span class="mut" title="Modifiable dans l'agenda de Talos"><i class="ti ti-link"></i> Talos</span>` : S.canEdit ? `<button class="btn" type="button" data-ed="${esc(e.id)}" title="Modifier"><i class="ti ti-pencil"></i></button> <button class="btn dan" type="button" data-del="${esc(e.id)}" title="Supprimer"><i class="ti ti-trash"></i></button>` : ""}</td></tr>`; }).join("") || `<tr><td colspan="5" class="mut">Aucune réservation.</td></tr>`;
  $("f-card").classList.toggle("hide", !S.canEdit); $("g-note").classList.toggle("hide", !S.canEdit); $("com-gs").innerHTML = comBtn("") + "<span class=\"mut\">Messages généraux de l'accueil</span>";
}

function render() { if (S.mode === "gestion") renderGestion(); else if (S.mode === "ecran") renderScreen(); }
function setMode(m) { S.mode = m === "gestion" && S.canEdit ? m : "ecran"; $("scr").classList.toggle("hide", S.mode !== "ecran"); $("gs").classList.toggle("hide", S.mode !== "gestion"); $("sy").classList.toggle("hide", S.mode !== "sync"); if (S.mode === "sync") S.emb?.fit?.(true); render(); }
const okD = s => /^\d{4}-\d{2}-\d{2}$/.test(s || ""), okH = s => /^\d{2}:\d{2}$/.test(s || "") ? s : "", str = (s, n) => String(s ?? "").slice(0, n);
const TYK = new Set(["salle", "mariage", "reunion", "ceremonie", "evenement", "autre"]);
function syStatus(t, cls) { $("sy-t").textContent = t; $("sy-dot").className = "dot " + (cls || ""); }
async function trySync() {
  const p = S.pending; if (!p || !S.ok || !S.db || !S.canKnown || p.at === S.doneAt) return;
  S.doneAt = p.at;
  if (!S.canEdit) { syStatus("Pas de droit de modification sur l'écran de l'accueil.", "err"); S.emb?.emit?.({ ack: p.at, ok: false, err: "pas de droit de modification sur l'écran de l'accueil" }); return; }
  const want = new Map();
  for (const it of (Array.isArray(p.items) ? p.items : []).slice(0, 800)) {
    if (!it || typeof it.id !== "string" || !okD(it.d) || !it.t) continue;
    const o = { t: str(it.t, 200), type: TYK.has(it.type) ? it.type : "autre", s: str(it.s, 120), d: it.d, h: okH(it.h), hf: okH(it.hf), df: okD(it.df) && it.df > it.d ? it.df : "", n: str(it.n, 500), by: str(it.by, 80), maj: +it.maj || 0, src: "talos" };
    want.set("g-" + it.id.replace(/[^\w-]/g, "").slice(0, 60), o);
  }
  const same = (a, b) => a && ["t", "type", "s", "d", "h", "hf", "df", "n", "by", "maj"].every(k => (a[k] || "") === (b[k] || ""));
  let w = 0, err = "";
  for (const [id, o] of want) if (!same(S.r.get(id), o)) { try { await S.db.doc("res/" + id).set(o); w++; } catch (e) { err = e?.message || "écriture refusée"; } }
  for (const id of [...S.r.keys()]) if (id.startsWith("g-") && !want.has(id)) { try { await S.db.doc("res/" + id).delete(); w++; } catch (e) { err = e?.message || "suppression refusée"; } }
  const ext = all().filter(e => !e.id.startsWith("g-")).map(e => ({ id: e.id, t: e.t, s: e.s || "", d: e.d, h: e.h || "", hf: e.hf || "", df: e.df || "" }));
  const hm = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  syStatus(err ? "Mise à jour incomplète : " + err : `Écran de l'accueil à jour (${hm}) · ${want.size} réservation${want.size > 1 ? "s" : ""}${w ? ` · ${w} modification${w > 1 ? "s" : ""}` : ""}`, err ? "err" : "on");
  S.emb?.emit?.({ ack: p.at, ok: !err, n: want.size, err: err ? str(err, 120) : "", ext });
}

function resetForm() { S.edit = null; $("f").reset(); $("f-tt").textContent = "Nouvelle réservation"; $("f-m").textContent = ""; }
async function save(ev) {
  ev.preventDefault(); if (!S.db || !S.canEdit) return;
  const o = { t: $("f-t").value.trim(), type: $("f-ty").value, s: $("f-s").value.trim(), d: $("f-d").value, h: $("f-h").value || "", hf: $("f-hf").value || "", df: $("f-df").value && $("f-df").value > $("f-d").value ? $("f-df").value : "", n: $("f-n").value.trim(), maj: Date.now(), by: S.name || "" };
  if (!o.t || !o.d) return;
  const id = S.edit || "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const prev = S.edit ? S.r.get(S.edit) : null; if (prev?.src) o.src = prev.src;
  $("f-m").textContent = "Enregistrement…";
  try { await S.db.doc("res/" + id).set(o); resetForm(); $("f-m").textContent = "Enregistré."; } catch (e) { $("f-m").textContent = "Échec de l'enregistrement : " + (e?.message || "droits insuffisants"); }
}
function edit(id) { const e = S.r.get(id); if (!e) return; S.edit = id; $("f-tt").textContent = "Modifier la réservation"; $("f-ty").value = e.type || "autre"; $("f-t").value = e.t; $("f-s").value = e.s || ""; $("f-d").value = e.d; $("f-h").value = e.h || ""; $("f-hf").value = e.hf || ""; $("f-df").value = e.df || ""; $("f-n").value = e.n || ""; $("f").scrollIntoView({ behavior: "smooth" }); }
let armed = null;
async function del(id, btn) { if (armed !== btn) { if (armed) armed.classList.remove("armed"); armed = btn; btn.classList.add("armed"); btn.innerHTML = "Confirmer"; setTimeout(() => { if (armed === btn) { armed = null; render(); } }, 4000); return; } armed = null; try { await S.db.doc("res/" + id).delete(); } catch {} }

document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; render(); }
  else if (t.dataset.ed) edit(t.dataset.ed);
  else if (t.dataset.del) del(t.dataset.del, t);
  else if (t.id === "go-g") setMode("gestion");
  else if (t.id === "go-s") setMode("ecran");
  else if (t.id === "f-x") resetForm();
  else if (t.id === "fs") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); }
});
$("f").addEventListener("submit", save);

tick(); setInterval(tick, 1000); setInterval(() => S.mode === "ecran" && render(), 30000);
const veutGestion = false; setTimeout(() => S.canKnown || setMode("ecran"));

(async () => {
  try {
    const emb = await window.claude?.use?.("embed");
    S.emb = emb;
    const apply = x => { if (!x || typeof x !== "object") return; S.from = x.from === "talos" ? "talos" : ""; if (["gestion", "ecran", "sync"].includes(x.mode)) setMode(x.mode); if (x.sync && typeof x.sync.at === "number") { S.pending = x.sync; trySync(); } };
    if (emb) { apply(emb.input?.()); emb.onInput?.(apply); }
  } catch {}
})();
(async () => {
  const user = await window.claude?.use?.("user");
  try { S.canEdit = !!(await user?.canEdit()); } catch {}
  try { const p = await user?.me(); S.name = (p && typeof p.name === "string" && p.name.trim()) || ""; } catch {}
  const role = S.canEdit ? "Gestion" : "Commentaires et registre";
  $("who").textContent = window.TALOS_MOI ? (S.name ? `Connecté : ${S.name} · ${role}` : `Connecté · ${role}`) : "";
  $("who-g").textContent = S.canEdit ? (S.name ? `Connecté : ${S.name} · Gestion` : "Gestion") : "Lecture seule : vous ne pouvez pas modifier les réservations";
  $("go-g").classList.toggle("hide", !S.canEdit); S.canKnown = true; if (veutGestion) setMode("gestion"); render();
})();
(async () => {
  const to = setTimeout(() => { if (!S.ok) { $("sync").textContent = "Les réservations ne s'affichent pas. Vérifiez la connexion, ou rouvrez cet écran avec le lien qui vous a été envoyé."; } }, 10000);
  const db = await window.claude?.use?.("db");
  TALOS.moi.catch(() => { clearTimeout(to); $("sync").textContent = "Ouvrez cet écran avec le lien qui vous a été envoyé. S'il ne marche plus, il a été remplacé."; });
  if (!db) { clearTimeout(to); $("sync").textContent = "Ouvrez cet écran avec le lien qui vous a été envoyé."; return; }
  S.db = db;
  db.collection("res").onSnapshot(snap => {
    clearTimeout(to); S.ok = true; S.r = new Map(snap.docs.map(d => [d.id, { ...d.data(), id: d.id }]));
    $("dot").classList.add("on"); $("sync").textContent = "À jour · " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); render(); trySync();
  }, () => { clearTimeout(to); $("dot").classList.remove("on"); $("sync").textContent = "Accès refusé : rouvrez cet écran avec le lien qui vous a été envoyé."; syStatus("Accès à l'écran de l'accueil refusé.", "err"); if (S.pending) S.emb?.emit?.({ ack: S.pending.at, ok: false, err: "accès à l'écran de l'accueil refusé" }); });
})();
function propose(inp, cherche, choisi) {
  const box = document.createElement("div"); box.className = "sug"; box.hidden = true; box.id = (inp.id || inp.name) + "-sug"; box.setAttribute("role", "listbox"); inp.after(box); inp.parentElement.classList.add("sugw");
  inp.setAttribute("role", "combobox"); inp.setAttribute("aria-controls", box.id); inp.setAttribute("aria-expanded", "false"); let sel = -1, L = [];
  const ferme = () => { box.hidden = true; sel = -1; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); };
  const dessine = () => { box.innerHTML = L.map((e, i) => `<div role="option" id="${box.id}-${i}" data-i="${i}" aria-selected="${i === sel}"><b>${esc(e.nom)}</b>${e.info ? `<small>${esc(e.info)}</small>` : ""}</div>`).join(""); box.hidden = !L.length; inp.setAttribute("aria-expanded", String(!!L.length)); if (sel >= 0) { inp.setAttribute("aria-activedescendant", `${box.id}-${sel}`); box.children[sel].scrollIntoView({ block: "nearest" }); } else inp.removeAttribute("aria-activedescendant"); };
  const ouvre = () => { L = cherche(inp.value.trim()); if (L.length === 1 && L[0].nom === inp.value.trim()) L = []; sel = -1; dessine(); };
  const prend = i => { inp.value = L[i].nom; ferme(); choisi?.(); };
  inp.addEventListener("focus", ouvre); inp.addEventListener("click", () => box.hidden && ouvre()); inp.addEventListener("input", () => { ouvre(); choisi?.(); }); inp.addEventListener("blur", ferme);
  inp.addEventListener("keydown", ev => { if (box.hidden) { if (ev.key === "ArrowDown") { ev.preventDefault(); ouvre(); } return; }
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); sel = (sel + (ev.key === "ArrowDown" ? 1 : sel < 0 ? 0 : -1) + L.length) % L.length; dessine(); }
    else if (ev.key === "Enter" && sel >= 0) { ev.preventDefault(); prend(sel); } else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); ferme(); } });
  box.addEventListener("mousedown", ev => { ev.preventDefault(); const o = ev.target.closest("[data-i]"); if (o) prend(+o.dataset.i); });
}
S.ents = []; (async () => { const db = await window.claude.use("db"); db.doc("ents/liste").onSnapshot(d => { S.ents = d.data()?.l || []; }); })();
propose($("rg-f").elements.ent, v => { const q = norme(v); return (q ? S.ents.filter(n => norme(n).includes(q)).sort((a, b) => !norme(a).startsWith(q) - !norme(b).startsWith(q)) : S.ents).slice(0, 7).map(nom => ({ nom })); }, () => {});
const C = { l: new Map(), res: null };
const comsDe = id => [...C.l.values()].filter(c => (c.res || "") === id).sort((a, b) => a.t - b.t);
const comHeure = t => new Date(t).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const comBtn = id => { const l = comsDe(id), nv = S.canEdit && l.some(c => !c.vu); return `<button type="button" class="cb${l.length ? " a" : ""}${nv ? " nv" : ""}" data-com="${esc(id)}" title="Commenter"><i class="ti ti-message"></i>${l.length ? `${l.length}<span> commentaire${l.length > 1 ? "s" : ""}</span>` : "<span>Commenter</span>"}</button>`; };
function comBadge() { const n = comsDe("").length; $("com-g").innerHTML = `<i class="ti ti-message"></i> Message général${n ? ` (${n})` : ""}`; }
function comDessine() {
  const e = C.res ? S.r.get(C.res) : null; if (C.res && !e) return $("com").close();
  $("com-t").textContent = e ? e.t : "Messages généraux"; $("com-s").textContent = e ? [longD(e.d), e.h, e.s].filter(Boolean).join(" · ") : "Pour l'équipe de gestion, sans lien avec une réservation";
  $("com-l").innerHTML = comsDe(C.res || "").map(c => `<li${!c.vu && S.canEdit ? ' class="nv"' : ""}><small><b>${esc(c.by)}</b> · ${esc(comHeure(c.t))}${c.vu && c.vuPar ? ` · vu par ${esc(c.vuPar)}` : ""}</small><div>${esc(c.txt)}</div>${S.canEdit ? `<span class="ac">${c.vu ? "" : `<button type="button" data-vu="${esc(c.id)}">Marquer comme vu</button>`}<button type="button" data-cs="${esc(c.id)}">Supprimer</button></span>` : ""}</li>`).join("") || `<li class="vide">Aucun commentaire pour l'instant.</li>`;
}
function comOuvre(id) { C.res = id || null; $("com-m").textContent = ""; comDessine(); if (!$("com").open) $("com").showModal(); $("com-x").focus(); }
$("com-f").addEventListener("submit", async ev => { ev.preventDefault(); const b = $("com-f").querySelector("button"), txt = $("com-x").value.trim(); if (!txt) return; b.disabled = true; try { await (localStorage.setItem("talos-prenom", $("com-p").value.trim()), TALOS.ecrit("commentaire", { res: C.res || "", txt, prenom: $("com-p").value })); $("com-x").value = ""; $("com-m").textContent = "Commentaire envoyé."; } catch (e) { $("com-m").textContent = "Envoi impossible : " + e.message; } b.disabled = false; });
document.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.com !== undefined) comOuvre(b.dataset.com); else if (b.id === "com-g") comOuvre(""); else if (b.id === "com-z") $("com").close();
  else if (b.dataset.vu) TALOS.ecrit("commentaire-vu", { i: b.dataset.vu }).catch(x => $("com-m").textContent = x.message);
  else if (b.dataset.cs) { if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = "Confirmer la suppression"; return; } TALOS.ecrit("commentaire-supprime", { i: b.dataset.cs }).catch(x => $("com-m").textContent = x.message); }
});
(async () => { const db = await window.claude.use("db"); db.collection("com").onSnapshot(s => { C.l = new Map(s.docs.map(d => [d.id, { ...d.data(), id: d.id }])); render(); comBadge(); if ($("com").open) comDessine(); }); })();
comBadge();
$("com-p").value = localStorage.getItem("talos-prenom") || ""; TALOS.moi.then(m => { $("com-pl").hidden = m.role !== "accueil"; }, () => {});
