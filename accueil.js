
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

function tick() { const d = new Date(); $("clk").innerHTML = `${pad(d.getHours())}:${pad(d.getMinutes())}<s>:${pad(d.getSeconds())}</s>`; $("dte").textContent = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }

const ROLL = new Map();
function fill(el, html) {
  el.classList.remove("roll"); el.innerHTML = `<div class="tr">${html}</div>`;
  const tr = el.firstElementChild, h = el.clientHeight;
  if (!h || tr.scrollHeight <= h + 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  tr.innerHTML = html + `<div class="dh" style="text-align:center;color:var(--mut);text-transform:none">↺ début de la liste</div>` + html;
  const dy = tr.scrollHeight / 2 + 4; el.style.setProperty("--dy", `-${dy}px`); el.style.setProperty("--dur", Math.max(15, dy / 28) + "s"); el.classList.add("roll");
}

function row(e, big, td, hm, nxt) {
  const today = e.d <= td && (e.df || e.d) >= td, now = today && e.h && e.h <= hm && (e.hf ? e.hf > hm : false), past = today && !multi(e) && e.hf && e.hf <= hm;
  const [tl, tc] = TY[e.type] || TY.autre;
  return `<div class="r ${tc}${big ? " big" : ""}${now ? " now" : ""}${past ? " past" : ""}${e === nxt ? " next" : ""}"><div class="t">${esc(e.h || "Journée")}${e.hf ? `<small>${esc(e.hf)}</small>` : ""}</div><div class="x">${now ? '<em class="tag g">En ce moment</em>' : e === nxt ? '<em class="tag b">À suivre</em>' : tl ? `<span class="ty">${esc(tl)}</span>` : ""}<b>${esc(e.t)}</b><span><i class="ti ti-map-pin"></i>${esc(e.s || "Salle à préciser")}${multi(e) ? ` · jusqu'au ${esc(shortD(e.df))}` : ""}</span>${e.n ? `<span><i class="ti ti-info-circle"></i>${esc(e.n)}</span>` : ""}${comBtn(e.id)}</div></div>`;
}

function renderScreen() {
  const n = new Date(), td = iso(n), hm = pad(n.getHours()) + ":" + pad(n.getMinutes()), A = all().sort(sortE);
  const t1 = A.filter(e => e.d <= td && (e.df || e.d) >= td), nxt = t1.find(e => e.h && e.h > hm && e.d === td);
  $("t1").textContent = "Aujourd'hui · " + n.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); $("n1").textContent = t1.length;
  if (t1.length) fill($("l1"), t1.map(e => row(e, true, td, hm, nxt)).join(""));
  else { const up = A.find(e => e.d > td); $("l1").innerHTML = `<div class="none"><i class="ti ti-calendar-check"></i><b>Aucune réservation aujourd'hui</b>${up ? `<span>Prochaine : ${esc(longD(up.d))}${up.h ? " à " + esc(up.h) : ""}<br>${esc(up.t)} · ${esc(up.s || "")}</span>` : ""}</div>`; }
  const rooms = [...new Set(A.filter(e => e.d <= td && (e.df || e.d) >= td).map(e => e.s).filter(Boolean))];
  $("rooms").innerHTML = rooms.length ? rooms.map(s => { const l = t1.filter(e => e.s === s), cur = l.find(e => !e.h || (e.h <= hm && (!e.hf || e.hf > hm))), nx = l.find(e => e.h && e.h > hm);
    return `<div class="rm${cur ? " busy" : nx ? " soon" : ""}"><b>${esc(s)}</b><span>${cur ? `Occupée${cur.hf ? " jusqu'à " + esc(cur.hf) : ""}` : nx ? `Libre · réservée à ${esc(nx.h)}` : "Libre pour le reste de la journée"}</span></div>`; }).join("") : `<div class="none" style="padding:14px"><span>Aucune salle réservée aujourd'hui</span></div>`;
  const a2 = []; let c = 0;
  for (let i = 1; i <= 7; i++) { const s = iso(new Date(n.getFullYear(), n.getMonth(), n.getDate() + i)), l = A.filter(e => e.d === s); if (l.length) { a2.push(`<div class="dh">${i === 1 ? "Demain · " : ""}${esc(longD(s))}</div>`, ...l.map(e => row(e, false, td, hm, null))); c += l.length; } }
  $("n2").textContent = c;
  if (a2.length) fill($("l2"), a2.join("")); else $("l2").innerHTML = `<div class="none" style="padding:20px"><span>Rien de prévu dans les 7 prochains jours</span></div>`;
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
