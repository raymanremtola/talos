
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
const typeDe = e => { const l = (TY[e.type] || TY.autre)[0]; return l && l !== "Réservation" && !e.t.toLowerCase().includes(l.toLowerCase()) ? l : ""; };
const SANS_FIN = 120; // un évènement sans heure de fin reste « en ce moment » deux heures

function tick() { const d = new Date(); $("clk").textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`; $("dte").textContent = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }

function etatDe(e, td, m) {
  if (e.d > td) return "avenir";
  if (multi(e) || !e.h) return "jour";
  const a = enMin(e.h), z = e.hf && e.hf > e.h ? enMin(e.hf) : a + SANS_FIN;
  return m < a ? "avenir" : m < z ? "now" : "past";
}

function row(e, etat) {
  const jr = multi(e) || !e.h, ty = typeDe(e), fin = e.hf ? `jusqu'à ${hF(e.hf)}` : "";
  const t = jr ? `<div class="t jr">Toute la journée</div>` : `<div class="t">${esc(hF(e.h))}${fin ? `<small>${esc(fin)}</small>` : ""}</div>`;
  const det = [etat === "now" ? "<b>En ce moment</b>" : etat === "past" ? "Terminé" : "", esc(ty), `<b>${esc(e.s || "Salle à préciser")}</b>`, multi(e) ? `jusqu'au ${esc(shortD(e.df))}` : "", multi(e) && e.h ? esc(`${hF(e.h)}${e.hf ? " à " + hF(e.hf) : ""}`) : ""].filter(Boolean).join(" · ");
  return `<article class="r ${etat}">${t}<div><h3>${esc(e.t)}</h3><p>${det}</p>${e.n ? `<p class="cs"><b>Consigne :</b> ${esc(e.n)}</p>` : ""}</div>${comBtn(e.id)}</article>`;
}

function une(k, e, on, ou, av, serre) {
  const c = serre || e.t.length > 100 ? "s" : e.t.length > 52 ? "m" : "";
  return `<section class="${c}"><p class="k${on ? " on" : ""}">${esc(k)}</p><h2>${esc(e.t)}</h2><p class="ou"><b>${esc(e.s || "Salle à préciser")}</b>${ou ? " · " + esc(ou) : ""}</p>${e.n && !serre ? `<p class="cs"><b>Consigne :</b> ${esc(e.n)}</p>` : ""}${av == null ? "" : `<div class="av"><i style="width:${av}%"></i></div>`}${serre ? "" : comBtn(e.id)}</section>`;
}
function ajuste() { const u = $("une"), p = u.parentElement; for (const d of [false, true]) { p.classList.toggle("dense", d); for (let k = 1; k >= (d ? .55 : .8); k -= .05) { u.style.fontSize = k + "em"; if (u.scrollHeight <= u.clientHeight + 1) return; } } }
addEventListener("resize", () => S.mode === "ecran" && ajuste());
S.tra = new Map();
const periode = e => { const a = dI(e.d), b = e.df ? dI(e.df) : null, m = x => x.toLocaleDateString("fr-FR", { month: "short" }); return !b ? `${a.getDate()} ${m(a)}` : a.getMonth() === b.getMonth() ? `${a.getDate()} au ${b.getDate()} ${m(b)}` : `${a.getDate()} ${m(a)} au ${b.getDate()} ${m(b)}`; };
const quiTra = e => e.qui ? esc(e.qui) : "<i>Intervenant à préciser</i>";
function renderTravaux(td, dem) {
  const L = [...S.tra.values()].filter(e => (e.df || e.d) >= td).sort((a, b) => a.d.localeCompare(b.d) || a.t.localeCompare(b.t)), jour = L.filter(e => e.d <= td);
  pose($("int"), jour.length ? `<p class="k">Travaux aujourd'hui</p>` + jour.slice(0, 3).map(e => `<div><b>${quiTra(e)}</b><span>${esc(e.t)}</span></div>`).join("") + (jour.length > 3 ? `<div><span>et ${jour.length - 3} autres, liste à droite</span></div>` : "") : "");
  pose($("tra"), L.length ? `<h2>Travaux en cours et prévus</h2><div class="trl" id="tl" tabindex="0">` + L.map(e => { const on = e.d <= td; return `<article class="${on ? "on" : ""}"><div class="q">${on ? "<b>Aujourd'hui</b>" : e.d === dem ? "<b>Demain</b>" : `<b>${esc(periode(e))}</b>`}${on || e.d === dem ? (e.df && e.df > td ? `<small>jusqu'au ${esc(shortD(e.df))}</small>` : "") : `<small>${esc(e.df ? "" : dI(e.d).toLocaleDateString("fr-FR", { weekday: "long" }))}</small>`}</div><div><h3>${esc(e.t)}</h3><p>${esc([e.s, e.niv].filter(Boolean).join(" · ") || "Lieu à préciser")}</p>${e.n ? `<p class="cs"><b>Consigne :</b> ${esc(e.n)}</p>` : ""}</div><div class="w">${quiTra(e)}</div></article>`; }).join("") + "</div>" : "");
}
(async () => { const db = await window.claude.use("db"); db.collection("tra").onSnapshot(s => { S.tra = new Map(s.docs.map(d => [d.id, d.data()])); render(); }); })();

function pose(el, html) { if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html; }

function renderScreen() {
  const n = new Date(), td = iso(n), m = n.getHours() * 60 + n.getMinutes(), A = all().sort(sortE);
  const T = A.filter(e => e.d <= td && (e.df || e.d) >= td).map(e => [e, etatDe(e, td, m)]), de = x => T.filter(([, s]) => s === x).map(([e]) => e);
  const now = de("now"), apres = de("avenir"), jour = de("jour"), past = de("past"), suite = A.filter(e => e.d > td);
  let h = "";
  if (now.length) {
    const L = now.slice(0, 3); h = L.map(e => une("En ce moment", e, true, e.hf ? `jusqu'à ${hF(e.hf)}` : `depuis ${hF(e.h)}`, e.hf ? Math.round((m - enMin(e.h)) / (enMin(e.hf) - enMin(e.h)) * 100) : null, L.length > 1)).join("");
  } else if (apres.length) { const L = apres.filter(e => e.h === apres[0].h).slice(0, 3); h = L.map(e => une(`À suivre dans ${duree(enMin(e.h) - m)}`, e, false, `à ${hF(e.h)}`, null, L.length > 1)).join(""); }
  else if (jour.length) h = jour.slice(0, 2).map(e => une("Aujourd'hui", e, false, multi(e) ? `jusqu'au ${shortD(e.df)}` : "toute la journée", null, jour.length > 1)).join("");
  else if (S.ok) { const p = suite[0]; h = `<section class="calme"><h2>${past.length ? "Le programme du jour est terminé" : "Aucune réservation aujourd'hui"}</h2>${p ? `<p class="ou">Prochaine date : <b>${esc(longD(p.d))}</b>${p.h ? " à " + esc(hF(p.h)) : ""}</p>` : ""}</section>`; }
  pose($("une"), h);
  const salles = [...new Set(T.map(([e]) => e.s).filter(Boolean))];
  const lib = s => { const c = now.find(e => e.s === s), j = jour.find(e => e.s === s), x = apres.find(e => e.s === s);
    return c ? [1, c.hf ? `Occupée jusqu'à ${hF(c.hf)}` : "Occupée"] : j ? [1, "Réservée toute la journée"] : x ? [0, `Libre jusqu'à ${hF(x.h)}`] : [0, "Libre"]; };
  pose($("rooms"), salles.length ? salles.map(s => { const [o, t] = lib(s); return `<div class="${o ? "occ" : ""}"><b>${esc(s)}</b><span>${esc(t)}</span></div>`; }).join("") : S.ok ? "<p>Aucune salle réservée aujourd'hui</p>" : "");
  const lim = iso(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 14)), dem = iso(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1));
  let S2 = suite.filter(e => e.d <= lim); if (!S2.length) S2 = suite.slice(0, 5);
  const bloc = (d, nom, corps) => { const x = dI(d), w = maj1(x.toLocaleDateString("fr-FR", { weekday: "long" })), mo = x.toLocaleDateString("fr-FR", { month: "long" }); return `<section class="j${d === td ? " auj" : ""}"><header><b>${x.getDate()}</b><span><em>${nom || w}</em> ${nom ? w.toLowerCase() : mo}</span></header><div>${corps}</div></section>`; };
  let p = "";
  if (T.length) {
    const passe = past.map(e => row(e, "past")).join("");
    p += bloc(td, "Aujourd'hui", (past.length > 2 ? `<details class="fin"${S.finOuvert ? " open" : ""}><summary>${past.length} terminés aujourd'hui</summary>${passe}</details>` : passe) + T.filter(([, s]) => s === "now" || s === "avenir").map(([e, s]) => row(e, s)).join("") + jour.map(e => row(e, "jour")).join(""));
  }
  for (const d of [...new Set(S2.map(e => e.d))]) p += bloc(d, d === dem ? "Demain" : "", S2.filter(e => e.d === d).map(e => row(e, "avenir")).join(""));
  renderTravaux(td, dem); ajuste();
  const el = $("lst"), y = el.scrollTop; pose(el, p || (S.ok ? `<p class="vd">Aucune réservation à venir.</p>` : "")); el.scrollTop = y;
}
function defile(trouve) {
  let pause = Date.now() + 9000, sens = 1, pos = 0, av = 0, vu = null; const stop = () => { pause = Date.now() + 25000; }, lent = matchMedia("(prefers-reduced-motion: reduce)");
  const pas = t => { const el = trouve(), dt = Math.min(60, t - av); av = t;
    if (el !== vu) { vu = el; if (el) { for (const x of ["pointerdown", "pointermove", "wheel", "touchstart", "keydown"]) el.addEventListener(x, stop, { passive: true }); el.scrollTop = pos; } }
    const max = el ? el.scrollHeight - el.clientHeight : 0;
    if (max > 4 && Date.now() > pause && !lent.matches && !$("com").open && S.mode === "ecran") { if (Math.abs(el.scrollTop - pos) > 2) pos = el.scrollTop; pos += sens * dt * .022 * (sens < 0 ? 6 : 1); pos = Math.max(0, Math.min(max, pos)); el.scrollTop = pos; if (pos <= 0 || pos >= max) { sens = pos <= 0 ? 1 : -1; pause = Date.now() + 9000; } }
    requestAnimationFrame(pas); };
  requestAnimationFrame(pas); return stop;
}
{ const stop = defile(() => $("lst")); $("lst").addEventListener("toggle", ev => { S.finOuvert = ev.target.open; stop(); }, true); defile(() => $("tl")); }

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
const veutGestion = location.hash === "#gestion"; setTimeout(() => S.canKnown || setMode("ecran"));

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
  const role = S.canEdit ? "Gestion" : "Lecture et commentaires";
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
const C = { l: new Map(), res: null };
const comsDe = id => [...C.l.values()].filter(c => (c.res || "") === id).sort((a, b) => a.t - b.t);
const comHeure = t => new Date(t).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const comBtn = id => { const l = comsDe(id), nv = S.canEdit && l.some(c => !c.vu); return `<button type="button" class="cb${l.length ? " a" : ""}${nv ? " nv" : ""}" data-com="${esc(id)}"><i class="ti ti-message"></i>${l.length ? `${l.length} commentaire${l.length > 1 ? "s" : ""}` : "Commenter"}</button>`; };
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
