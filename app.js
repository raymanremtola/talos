"use strict";
{
const FORM_ID = "";
const FORM_URL = new URL("signaler.html", location.href.split("#")[0]).href;

const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const fmtD = t => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const fmtH = t => { const d = new Date(t); return `${pad(d.getHours())}h${pad(d.getMinutes())}`; };
const fmtDT = t => `${fmtD(t)} à ${fmtH(t)}`;
const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 60) return m + " min"; const h = Math.round(m / 60); if (h < 48) return h + " h"; return Math.round(h / 24) + " j"; };
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const toast = (m, ic = "circle-check", undo) => { const t = $("toast"); t.innerHTML = `<i class="ti ti-${ic}"></i>${esc(m)}${undo ? '<button type="button" class="undo">Annuler</button>' : ""}`; if (undo) t.querySelector(".undo").addEventListener("click", ev => { ev.stopPropagation(); t.classList.remove("on"); undo(); }); t.classList.add("on"); clearTimeout(toast.k); toast.k = setTimeout(() => t.classList.remove("on"), undo ? 9000 : 3400); };
const showMsg = m => { $("g-msg").innerHTML = m ? `<i class="ti ti-info-circle"></i>${esc(m)}` : ""; $("g-msg").hidden = !m; };
const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const initials = s => String(s || "?").split(/[\s/-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");

const CAT = Object.fromEntries(CATALOGUE.map(c => [c.id, c]));
const STA = Object.fromEntries(STATUTS.map(s => [s.id, s]));
const OPEN = new Set(STATUTS.filter(s => s.ouvert).map(s => s.id));
const ACTIVE = new Set(["nouveau", "pris", "cours"]);
const ICO = { elec: "bolt", plomb: "droplet", cvc: "temperature", serr: "key", badge: "id-badge-2", bati: "building", mob: "armchair", fourn: "plug", info: "device-desktop", salles: "presentation", prop: "spray", secu: "flame", asc: "elevator", signa: "sign-right", logi: "truck", ext: "trees", office: "coffee", qvt: "mood-smile", mobi: "car", autre: "dots" };
const SOURCES = [["tel", "Appel téléphonique", "phone"], ["accueil", "Passage à l'accueil", "user"], ["mail", "Courriel", "mail"], ["constat", "Constat de l'équipe", "eye"], ["qr", "QR code", "qrcode"], ["autre", "Autre", "dots"]];
const SRC = Object.fromEntries(SOURCES.map(s => [s[0], s]));
const FLOORS = ["2e étage", "1er étage", "Rez-de-chaussée", "Sous-sol"];
const TITLES = { tableau: "Aujourd'hui", agenda: "Agenda", valider: "Demandes à valider", demandes: "Signalements", equipe: "Signalements", saisie: "Nouveau signalement", travaux: "Travaux", registre: "Travaux", entreprises: "Travaux", materiel: "Prêts de matériel", parking: "Parking", mur: "Écran d'affichage", rapport: "Rapport et chiffres", qr: "QR codes", catalogue: "Catalogue", reglages: "Réglages" };
const S = { t: new Map(), cfg: { equipe: [], services: SERVICES.slice(), sla: { 1: 2, 2: 24, 3: 120, 4: 360 } },
  db: null, apps: [], ok: false, checked: false, local: false, assets: null, dl: null, mcp: null, loaded: false, view: "", tab: "ouverts",
  sync: { state: "idle", at: 0, msg: "", n: 0 } };
const me = () => S.acct || LS.get("hdv-sig-nom", "") || "Équipe de gestion";
const slaH = u => +(S.cfg.sla?.[u] ?? URG[u].h);
const dueAt = t => t.createdAt + slaH(t.urg) * 3600e3;
const isLate = () => false; // délais retirés
const isNew = (t, now = Date.now()) => t.statut === "nouveau" && now - t.createdAt < 30 * 60e3;
const sigs = () => all().filter(t => !/^(TRX|EVT)/.test(t.ref));
const all = () => [...S.t.values()].filter(t => !t.deleted);
const trash = () => [...S.t.values()].filter(t => t.deleted && !t.purged);
const lieu = t => [t.niveau, t.lieu, t.porte ? "porte " + t.porte : ""].filter(Boolean).join(" · ");
const prio = u => `<span class="pill pr${u}"><span class="d"></span>${URG[u]?.nom || ""}</span>`;
const stPill = s => `<span class="pill st-${esc(s)}">${esc(STA[s]?.nom || s)}</span>`;
const isEvt = t => !!t.agd || /^EVT/.test(t.ref || "");
const qrPill = t => (t.source === "qr" ? `<span class="pill qr-pill"><i class="ti ti-qrcode"></i>QR</span>` : "") + (isEvt(t) ? `<span class="pill evt"><i class="ti ti-calendar-event"></i>Préparation d'évènement</span>` : "");
const catIcon = (cid, size = 34) => { const c = CAT[cid] || CAT.autre; return `<span class="ci" style="width:${size}px;height:${size}px;background:${c.c}1f;color:${c.c}"><i class="ti ti-${ICO[c.id] || "dots"}"></i></span>`; };
const sortPrio = (a, b) => (OPEN.has(b.statut) - OPEN.has(a.statut)) || (isLate(b) - isLate(a)) || (a.urg - b.urg) || (a.createdAt - b.createdAt);
const fillSelect = (el, opts, first) => { el.innerHTML = (first != null ? `<option value="">${esc(first)}</option>` : "") + opts.map(o => Array.isArray(o) ? `<option value="${esc(o[0])}">${esc(o[1])}</option>` : `<option>${esc(o)}</option>`).join(""); };
const jr = (txt, k = "sys", by = me()) => ({ t: Date.now(), txt, k, by });
const newRef = (d = new Date()) => `HDV-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
function slaInfo(t, now = Date.now()) {
  if (!OPEN.has(t.statut)) return { pct: 100, cls: "", txt: STA[t.statut]?.nom || "", hold: true };
  return { pct: 0, cls: "", txt: dur(now - t.createdAt), hold: true };
}
const slaBar = (t, now) => { const s = slaInfo(t, now); return s.hold ? `<span class="small mut">${esc(s.txt)}</span>` : `<div style="display:grid;gap:4px;min-width:110px"><div class="sla ${s.cls}"><i style="width:${s.pct}%"></i></div><span class="small ${s.cls === "sx" ? "late" : "mut"}">${esc(s.txt)}</span></div>`; };
let emb = null, inp = null, inN = null, sent = "", todo = null;
const BAD = t => t.cat === "badge" || t.lieu === "Parking";
const doorKey = t => { const i = ["Sous-sol", "Rez-de-chaussée", "1er étage", "2e étage"].indexOf(t.niveau), p = String(t.porte || "").toLowerCase().replace(/porte|n°|\s/g, ""); const m = p.match(/^(\d{1,3})(bis|ter)?$/); return i < 0 || !m ? "" : `${i}-${m[1].padStart(3, "0")}${m[2] || ""}`; };
const compact = () => inp?.vue === "resume" || inp?.vue === "cartes";
const appUrl = k => { const a = S.apps.find(x => x.k === k); return a && /^https:\/\/claude\.ai\/artifact\/[\w-]+$/.test(a.u) ? a.u : ""; };
function goLinks(t) {
  const l = [], k = doorKey(t);
  if (k && appUrl("suivi")) l.push(`<a class="btn sec" target="_blank" rel="noopener" data-go="plan-${esc(k)}" href="${esc(appUrl("suivi"))}#plan-${esc(k)}"><i class="ti ti-map-2"></i>Voir la porte sur le plan</a>`);
  if (BAD(t) && window.TALOS_MOI?.parking) l.push(`<a class="btn sec" href="#parking"><i class="ti ti-parking"></i>Ouvrir les cartes de parking</a>`);
  return l.length ? `<div class="golinks">${l.join("")}</div>` : "";
}
function drawApps() {
  const l = inp ? [] : S.apps.filter(a => a.k !== "parking" && appUrl(a.k));
  $("apps").hidden = !l.length;
  $("apps").innerHTML = l.length ? `<div class="nav-t">Mes applications</div>` + l.map(a => `<a href="${esc(appUrl(a.k))}" target="_blank" rel="noopener"><i class="ti ti-${a.k === "parking" ? "parking" : "layout-grid"}"></i>${esc(a.n)}</a>`).join("") : "";
}
function relay() {
  if (!inp || !S.ok || !S.loaded) return;
  const o = all().filter(t => OPEN.has(t.statut)), prio = o.filter(t => t.urg <= 2).sort(sortPrio), cards = o.filter(BAD).sort(sortPrio);
  const portes = countBy(o, doorKey);
  const out = { app: "talos", ouverts: o.length, nouveaux: o.filter(t => t.statut === "nouveau").length, urgents: prio.length, cartes: cards.length, prio: prio.slice(0, 6).map(t => ({ ref: t.ref, t: t.sub, l: lieu(t), u: t.urg })), portes: portes.slice(0, 200) };
  const j = JSON.stringify(out); if (j !== sent) { sent = j; emb?.emit?.(out); }
  if (inp.vue === "resume") $("res").innerHTML = `<div class="rcard"><h2>Talos <button type="button" class="linkbtn" data-go="talos" style="font-size:14px">Ouvrir</button></h2><div class="fig"><span class="${prio.length ? "r" : ""}"><b>${prio.length}</b>critique${prio.length > 1 ? "s" : ""} ou urgent${prio.length > 1 ? "s" : ""}</span><span><b>${o.length}</b>ouvert${o.length > 1 ? "s" : ""}</span><span><b>${out.nouveaux}</b>à prendre en charge</span></div>${prio.slice(0, 3).map(t => `<button type="button" class="li" data-go="talos" data-ref="${esc(t.ref)}"><span>${esc(t.sub)}${lieu(t) ? `<br><span class="small mut">${esc(lieu(t))}</span>` : ""}</span>${prio_(t)}</button>`).join("") || '<p class="mut" style="margin:4px 0 0">Rien d\'urgent.</p>'}</div>`;
  else if (inp.vue === "cartes") $("res").innerHTML = `<div class="rcard">${cards.map((t, i) => `<div class="li" ${i ? "" : 'style="border:0"'}><span><b>${esc(t.sub)}</b><br><span class="small mut">${esc([t.nom, t.service, lieu(t), "reçu le " + fmtD(t.createdAt)].filter(Boolean).join(" · "))}</span></span>${stPill(t.statut)}</div>`).join("") || '<p class="mut" style="margin:0">Aucune demande de carte en cours.</p>'}</div>`;
}
const prio_ = t => prio(t.urg);
function recv(x) {
  if (!x || !["resume", "cartes", "complet"].includes(x.vue)) return;
  inp = x; sent = ""; document.body.classList.toggle("res", compact()); drawApps();
  if (compact()) emb.fit?.(true); else if (x.n !== inN) { inN = x.n; todo = x; }
  route(); act();
}
function act() {
  if (!todo || !S.ok || !S.loaded) return;
  const x = todo; todo = null;
  const list = f => { ["s-q", "s-urg", "s-cat", "s-niv", "s-ass", "s-src"].forEach(id => $(id).value = ""); f(); location.hash === "#demandes" ? render() : location.hash = "demandes"; };
  if ($("dlg").open) $("dlg").close();
  if (typeof x.q === "string") list(() => { $("s-q").value = x.q.slice(0, 80); S.tab = "tous"; });
  else if (x.cat && CAT[x.cat]) list(() => { $("s-cat").value = x.cat; S.tab = "ouverts"; });
  else if (typeof x.ref === "string" && S.t.has(x.ref)) { S.tab = "ouverts"; location.hash = "demandes"; openTicket(x.ref); }
  else if (x.nouveau) {
    F.niv = NIVEAUX.includes(x.nouveau.niv) ? x.nouveau.niv : ""; F.src = "constat";
    $("f-porte").value = String(x.nouveau.porte || "").slice(0, 10); $("f-prec").value = String(x.nouveau.prec || "").slice(0, 80);
    drawForm(); snap(); location.hash = "saisie";
  }
}
function persistLocal() { LS.set("hdv-sig-v3", Object.fromEntries(S.t)); }
async function saveNew(t) {
  S.t.set(t.ref, t);
  if (S.local) { persistLocal(); return; }
  try { await S.db.doc("sig/" + t.ref).set(t); } catch (e) { S.t.delete(t.ref); throw e; }
}
async function patch(t, p) {
  const n = { ...t, ...p, updatedAt: Date.now() }; S.t.set(t.ref, n);
  if (S.local) { persistLocal(); return; }
  try { await S.db.doc("sig/" + t.ref).update({ ...p, updatedAt: n.updatedAt }); } catch (e) { S.t.set(t.ref, t); throw e; }
}
const VIEWS = ["tableau", "saisie", "demandes", "equipe", "travaux", "materiel", "valider", "agenda", "parking", "registre", "entreprises", "mur", "rapport", "qr", "catalogue", "reglages"];
function route() {
  let v = location.hash.slice(1).split("?")[0];
  if (!VIEWS.includes(v)) v = "tableau";
  if (v === "parking" && S.ok && !window.TALOS_MOI?.parking) v = "tableau";
  S.view = v;
  document.body.classList.toggle("vue-parking", v === "parking");
  $("res").hidden = !S.ok || !compact();
  if (!S.ok) { $("deny").hidden = !S.checked; $("app").hidden = true; $("mur").hidden = true; return; }
  $("deny").hidden = true;
  if (compact()) { $("app").hidden = $("mur").hidden = true; if (!S.loaded) $("res").innerHTML = '<div class="rcard"><p class="mut" style="margin:0">Chargement des signalements…</p></div>'; relay(); return; }
  $("app").hidden = v === "mur"; $("mur").hidden = v !== "mur";
  $("mur").classList.toggle("kiosk", /kiosque/.test(location.hash));
  $("title").textContent = TITLES[v] || "";
  document.querySelectorAll(".view").forEach(s => s.hidden = s.id !== "v-" + v);
  document.querySelectorAll(".side a").forEach(a => a.getAttribute("href") === "#" + v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  menuPage(v); render(); if (v !== "mur") scrollTo(0, 0);
}
function render() {
  if (!S.ok) return;
  relay(); if (compact()) return;
  const v = S.view;
  if (v === "tableau") { renderDash(); renderJour(); } else if (v === "demandes") renderList(); else if (v === "mur") renderWall(); else if (v === "materiel") renderMat(); else if (v === "agenda") renderAgenda(); else if (v === "valider") renderValider(); else if (v === "registre") renderRegistre(); else if (v === "entreprises") renderEntreprises();
  else if (v === "rapport") { renderRapport(); renderDash(); } else if (v === "equipe") renderEquipe(); else if (v === "travaux") renderTravaux(); else if (v === "reglages") renderReg(); else if (v === "qr") renderQR(); else if (v === "saisie") drawSummary();
  const o = sigs().filter(t => t.statut === "nouveau").length; $("cnt").hidden = !o; $("cnt").textContent = o;
  const dn = [...S.dm.values()].filter(x => x.statut === "nouvelle").length; $("cnt-dm").hidden = !dn; $("cnt-dm").textContent = dn;
  if (window.TALOS_MOI?.parking && $("nav-parking").hidden) {
    $("nav-parking").hidden = $("nav-parking2").hidden = false;
    window.TALOS_PARKING = n => { $("cnt-pk").hidden = !n; $("cnt-pk").textContent = n; S.pk = n; if (S.view === "tableau") renderJour(); };
    $("v-parking").innerHTML = '<iframe src="parking.html" title="Parking de l\'Hôtel de Ville" allow="clipboard-write"></iframe>';
  }
  $("nav-liens").hidden = window.TALOS_MOI?.role !== "admin";
  $("g-me-l").textContent = S.acct ? "Connecté : " + S.acct + " · Gestion" : LS.get("hdv-sig-nom", "") ? "Connecté : " + LS.get("hdv-sig-nom", "") + " · Gestion" : "Connecté · Gestion";
  renderSync();
}
function renderAll() { render(); act(); if (cur && $("dlg").open && !document.activeElement?.closest?.("#dlg")) openTicket(cur); }
const F = { cat: "", item: "", niv: "", urg: 0, urgSet: false, src: "tel" };
function search(q) {
  q = norm(q.trim()); if (q.length < 2) return [];
  const w = q.split(/\s+/), r = [];
  for (const c of CATALOGUE) for (const i of c.items) { const h = norm(i[0] + " " + c.nom); if (w.every(x => h.includes(x))) r.push([c, i]); }
  return r.slice(0, 8);
}
function initForm() {
  $("f-cats").innerHTML = CATALOGUE.map(c => `<button type="button" class="cat" data-cat="${c.id}" aria-pressed="false"><span class="ci" style="background:${c.c}"><i class="ti ti-${ICO[c.id]}"></i></span>${esc(c.nom)}</button>`).join("");
  $("f-lieu").innerHTML = `<option value="">Choisir…</option>` + LIEUX_G.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(x => `<option>${esc(x)}</option>`).join("")}</optgroup>`).join("");
  $("f-urg").innerHTML = URG.slice(1).map(u => `<button type="button" class="urg u${u.n}" data-u="${u.n}" aria-pressed="false"><b><span class="d bg${u.n}"></span>${u.nom}</b></button>`).join("");
  $("f-niv").innerHTML = NIVEAUX.map(n => `<button type="button" data-n="${esc(n)}" aria-pressed="false">${esc(n)}</button>`).join("");
  $("f-src").innerHTML = SOURCES.filter(s => s[0] !== "qr").map(([k, n, i]) => `<button type="button" data-s="${k}" aria-pressed="false"><i class="ti ti-${i}"></i>${esc(n)}</button>`).join("");
  fillServices(); drawForm();
}
function fillServices() {
  $("dl-services").innerHTML = S.cfg.services.map(s => `<option value="${esc(s)}">`).join("");
  fillAgents();
}
function drawForm() {
  const c = CAT[F.cat];
  document.querySelectorAll("#f-cats .cat").forEach(b => b.setAttribute("aria-pressed", b.dataset.cat === F.cat));
  fillSelect($("f-type"), c ? [...c.items.map(i => [i[0], i[0]]), ["__autre", "Autre (préciser dans l'intitulé)"]] : [], c ? "Choisir le type…" : "Choisissez d'abord une catégorie");
  $("f-type").disabled = !c;
  $("f-type").value = c && c.items.some(i => i[0] === F.item) ? F.item : (F.cat && F.item === "__autre" ? "__autre" : "");
  document.querySelectorAll("#f-niv button").forEach(b => b.setAttribute("aria-pressed", b.dataset.n === F.niv));
  document.querySelectorAll("#f-urg .urg").forEach(b => b.setAttribute("aria-pressed", +b.dataset.u === F.urg));
  document.querySelectorAll("#f-src button").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === F.src));
  $("f-photo-box").hidden = !S.assets && !S.local;
  drawHits(); drawSummary();
}
function drawHits() {
  const q = $("f-q").value, r = search(q), box = $("f-hits");
  box.innerHTML = r.map(([c, i]) => `<button type="button" class="hit" data-c="${c.id}" data-i="${esc(i[0])}">${catIcon(c.id, 28)}<span>${esc(i[0])}</span><span class="c">${esc(c.nom)} · ${URG[i[1]].nom}</span></button>`).join("")
    || (q.trim().length > 1 ? `<div class="hit mut"><i class="ti ti-info-circle"></i>Aucun type trouvé : choisissez une catégorie et écrivez l'intitulé.</div>` : "");
  box.hidden = !box.innerHTML;
}
function drawSummary() {
  if (!$("f-sum")) return;
  const v = id => $(id).value.trim(), c = CAT[F.cat], sub = v("f-sub");
  const row = (k, x) => `<div><dt>${k}</dt><dd>${x || '<span class="ph">à renseigner</span>'}</dd></div>`;
  $("f-sum").innerHTML = row("Problème", sub ? esc(sub) : "") + row("Catégorie", c ? `<span style="display:inline-flex;gap:8px;align-items:center">${catIcon(c.id, 24)}${esc(c.nom)}</span>` : "") +
    row("Lieu", esc([F.niv, v("f-lieu"), v("f-porte") && "porte " + v("f-porte")].filter(Boolean).join(" · "))) +
    row("Urgence", F.urg ? `${prio(F.urg)}` : "") +
    row("Demandeur", esc([v("f-nom"), v("f-service")].filter(Boolean).join(" · ")) || '<span class="ph">facultatif</span>') +
    row("Confié à", esc(v("f-as")) || '<span class="ph">personne pour l\'instant</span>');
  $("st1").classList.toggle("done", !!sub); $("st2").classList.toggle("done", !!F.niv); $("st3").classList.toggle("done", !!F.urg); $("st4").classList.toggle("done", !!(v("f-nom") || v("f-service")));
}
function pick(cid, label) {
  F.cat = cid; F.item = label; const it = CAT[cid]?.items.find(i => i[0] === label);
  if (it && !F.urgSet) F.urg = it[1];
  $("f-sub").value = label; $("f-q").value = ""; drawForm(); snap();
}
function resetForm() {
  Object.assign(F, { cat: "", item: "", niv: "", urg: 0, urgSet: false, src: "tel" });
  ["f-q", "f-sub", "f-lieu", "f-porte", "f-prec", "f-desc", "f-photo", "f-nom", "f-service", "f-tel", "f-as"].forEach(id => $(id).value = "");
  $("f-err").textContent = ""; drawForm(); snap();
}
async function shrink(file) {
  try {
    const b = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(b.width, b.height));
    const cv = document.createElement("canvas"); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k);
    cv.getContext("2d").drawImage(b, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(x => r(x || file), "image/jpeg", .82));
  } catch { return file; }
}
let saving = false;
async function submitForm(again) {
  if (saving) return;
  const v = id => $(id).value.trim(), e = [];
  const sub = v("f-sub");
  if (!sub) e.push("Indiquez le problème."); if (!F.niv) e.push("Choisissez le niveau."); if (!F.urg) e.push("Choisissez l'urgence.");
  if (e.length) { $("f-err").textContent = e.join(" "); return; }
  $("f-err").textContent = ""; saving = true; $("f-save").disabled = $("f-save2").disabled = true;
  const cat = F.cat || "autre", it = CAT[cat].items.find(i => i[0] === sub), now = Date.now(), as = cleanName($("f-as").value);
  const t = { ref: newRef(), createdAt: now, updatedAt: now, source: F.src, nom: v("f-nom"), service: v("f-service"), tel: v("f-tel"),
    niveau: F.niv, lieu: v("f-lieu"), porte: v("f-porte"), prec: v("f-prec"), cat, sub, nature: it?.[2] || "D", libre: !it, urg: F.urg,
    desc: v("f-desc"), photo: null, photoUrls: [], statut: as ? "pris" : "nouveau", assign: as, solution: "", resolvedAt: null,
    minutes: null, cout: null, presta: "", journal: [jr(`Signalement enregistré (${SRC[F.src][1].toLowerCase()})`), ...(as ? [jr(`Confié à ${as}`)] : [])] };
  const file = $("f-photo").files?.[0];
  if (file && S.assets) { try { const a = await S.assets.upload(await shrink(file)); t.photo = a.id; } catch { toast("La photo n'a pas pu être jointe", "alert-triangle"); } }
  try {
    await saveNew(t);
    toast(`Signalement ${t.ref} enregistré`);
    resetForm();
    if (!again) { S.tab = "ouverts"; for (const id of ["s-q", "s-urg", "s-cat", "s-niv", "s-ass", "s-src"]) $(id).value = ""; $("g-q").value = ""; location.hash = "demandes"; } else { scrollTo(0, 0); $("f-q").focus(); }
  } catch (err) { $("f-err").textContent = err?.code === "quota_exceeded" ? "La base est pleine." : "L'enregistrement a échoué (" + (err?.message || err?.code || "erreur") + "). Réessayez."; }
  saving = false; $("f-save").disabled = $("f-save2").disabled = false;
}
const JF_CAT = [["electricite", "elec"], ["plomberie", "plomb"], ["chauffage", "cvc"], ["serrurerie", "serr"], ["cartes", "badge"], ["batiment", "bati"], ["mobilier", "mob"], ["petit materiel", "fourn"], ["informatique", "info"], ["salles", "salles"], ["proprete", "prop"], ["securite", "secu"], ["ascenseur", "asc"], ["signaletique", "signa"], ["logistique", "logi"], ["exterieur", "ext"], ["office", "office"], ["confort", "qvt"], ["vehicule", "mobi"]];
const jfCat = s => { const n = norm(s); return (JF_CAT.find(([k]) => n.startsWith(k)) || [, "autre"])[1]; };
const jfUrg = s => { const n = norm(s); return n.startsWith("crit") ? 1 : n.startsWith("urg") ? 2 : n.startsWith("norm") ? 3 : n ? 4 : 3; };
const jfNiv = s => { const n = norm(s); if (!n) return ""; if (n.startsWith("sous")) return "Sous-sol"; if (n.startsWith("rez")) return "Rez-de-chaussée"; if (n.startsWith("1")) return "1er étage"; if (n.startsWith("2")) return "2e étage"; if (n.startsWith("ext")) return "Extérieur / abords"; if (n.startsWith("comb")) return "Combles / toiture"; return String(s); };
function textsOf(res) {
  const out = [];
  const add = x => { if (x == null) return; if (typeof x === "string") { try { out.push(JSON.parse(x)); } catch { out.push(x); } } else out.push(x); };
  add(res?.payload); (res?.content || []).forEach(b => b?.type === "text" && add(b.text)); add(res?.structuredContent);
  return out;
}
function findIds(res, fid = FORM_ID) {
  const ids = new Set();
  for (const x of textsOf(res)) {
    const d = x?.data || x;
    if (Array.isArray(d?.export_selections)) d.export_selections.forEach(s => String(s.form_id) === fid && (s.submission_ids || []).forEach(i => ids.add(String(i))));
    if (Array.isArray(d?.submissions)) d.submissions.forEach(s => s?.id && ids.add(String(s.id)));
  }
  if (!ids.size) for (const x of textsOf(res)) (JSON.stringify(x).match(/\b\d{18,20}\b/g) || []).forEach(i => ids.add(i));
  return [...ids];
}
function parseSubmission(res) {
  for (const x of textsOf(res)) {
    const d = x?.data || x, md = d?.metadata;
    if (!md || md.type !== "submission" || String(md.form_id) !== FORM_ID) continue;
    let a = md.answers; if (typeof a === "string") { try { a = JSON.parse(a); } catch { a = {}; } }
    const qs = Object.values(a || {}).filter(q => q?.text).map(q => [norm(q.text), q]);
    const ans = k => { const q = qs.find(([t]) => t.startsWith(k))?.[1]; if (!q) return ""; const v = q.prettyFormat ?? q.answer; return Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v).join(" ") : String(v ?? "").trim(); };
    const created = Date.parse(String(md.created_at || "").replace(" ", "T") + "-05:00");
    return { id: String(d.id), created: created && created <= Date.now() + 6e5 ? created : Date.now(), nom: ans("votre nom"), service: ans("votre service"), tel: ans("telephone"), type: ans("quel type"), desc: ans("decrivez"), niveau: ans("niveau"), tlieu: ans("type de lieu"), lieu: ans("lieu precis") || ans("precision"), porte: ans("numero de porte"), urg: ans("urgence"), photos: [].concat(ans("photo") || []).filter(u => /^https:\/\//.test(u)) };
  }
  return null;
}
async function syncQR(manual) {
  if (!S.mcp || S.local) { if (manual) toast("Relevé impossible : le connecteur Jotform n'est pas relié à votre compte", "alert-triangle"); return; }
  if (S.sync.state === "run") return;
  S.sync.state = "run"; renderSync();
  try {
    const res = await S.mcp.callTool("Jotform", "list_submissions", { form_ids: [FORM_ID], user_query: "Lister les derniers signalements reçus", filter: { date_filter: [], is_filtered_by_rules: false }, limit: 100 });
    const known = new Set([...S.t.values()].map(t => t.jf).filter(Boolean)), ids = findIds(res).filter(i => i !== FORM_ID && !known.has(i));
    let n = 0;
    for (const id of ids.slice(0, 25)) {
      let r; try { r = await S.mcp.callTool("Jotform", "fetch", { id }); } catch { continue; }
      const s = parseSubmission(r); if (!s) continue;
      const ref = "QR-" + s.id.slice(-8); if (S.t.has(ref)) continue;
      const t = { ref, jf: s.id, createdAt: s.created, updatedAt: Date.now(), source: "qr", nom: s.nom, service: s.service, tel: s.tel,
        niveau: jfNiv(s.niveau), lieu: s.tlieu || "", porte: s.porte, prec: s.lieu, cat: jfCat(s.type), sub: (s.desc || s.type || "Signalement").split(/\n/)[0].slice(0, 90), nature: "D", libre: true, urg: jfUrg(s.urg),
        desc: s.desc + (s.type ? `\n\nType choisi par l'agent : ${s.type}` : ""), photo: null, photoUrls: s.photos, statut: "nouveau", assign: "", solution: "", resolvedAt: null,
        minutes: null, cout: null, presta: "", journal: [{ t: s.created, txt: "Reçu par le QR code (formulaire agent)", k: "sys", by: s.nom || "Agent" }] };
      try { await saveNew(t); n++; } catch {}
    }
    try { await syncDem(); } catch {}
    Object.assign(S.sync, { state: "ok", at: Date.now(), msg: "", n });
    if (n) toast(`${n} nouveau${n > 1 ? "x" : ""} signalement${n > 1 ? "s" : ""} reçu${n > 1 ? "s" : ""} par QR code`, "qrcode"); else if (manual) toast("Aucun nouveau signalement QR");
  } catch (e) {
    const m = e?.code === "server_not_connected" ? "Jotform n'est pas connecté à votre compte" : /denied|consent/.test(e?.code || "") ? "accès à Jotform refusé" : "relevé impossible (" + (e?.code || e?.message || "erreur") + ")";
    Object.assign(S.sync, { state: "err", at: Date.now(), msg: m }); if (manual) toast(m, "alert-triangle");
  }
  renderSync(); render();
}
function syncText() {
  const s = S.sync;
  if (S.local) return ["", "Mode hors connexion"];
  if (!S.mcp) return ["ok", "Formulaires des agents : réception directe"];
  if (s.state === "run") return ["run", "QR code : relevé en cours…"];
  if (s.state === "err") return ["err", "QR code : " + s.msg];
  if (s.at) return ["ok", `QR code : relevé à ${fmtH(s.at)}`];
  return ["", "QR code : premier relevé en attente"];
}
function renderSync() {
  const [c, t] = syncText();
  for (const id of ["g-sync", "q-state", "m-sync"]) { const el = $(id); el.className = "sync " + c + (id === "q-state" ? " small" : ""); el.innerHTML = `<span class="d"></span>${esc(t)}`; }
}
let cur = null;
function openTicket(ref) {
  const t = S.t.get(ref); if (!t) return; cur = ref; fillAgents();
  const c = CAT[t.cat] || CAT.autre, now = Date.now(), sl = slaInfo(t, now);
  const f = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : "";
  const photos = [t.photo ? `<img class="photo" alt="Photo jointe" data-photo="${esc(t.photo)}">` : "", ...(t.photoUrls || []).filter(u => /^https:\/\//.test(u)).map((u, i) => `<a class="btn sec" href="${esc(u)}" target="_blank" rel="noopener"><i class="ti ti-photo"></i>Photo ${i + 1}</a>`)].filter(Boolean).join(" ");
  const tl = [...(t.journal || [])].sort((a, b) => b.t - a.t).map(j => `<li class="${j.k === "note" ? "note" : ""}"><small>${esc(j.by || "")} · ${fmtDT(j.t)}</small>${j.k === "note" ? `<div>${esc(j.txt)}</div>` : esc(j.txt)}</li>`).join("");
  $("dlg").innerHTML = `<div class="dh">${catIcon(c.id, 44)}<div style="flex:1"><div style="display:flex;gap:8px;align-items:center"><span class="ref">${esc(t.ref)}</span>${qrPill(t)}</div><h2>${esc(t.sub)}</h2><div style="display:flex;gap:6px;flex-wrap:wrap">${prio(t.urg)}${stPill(t.statut)}${isLate(t, now) ? '<span class="pill pr1"><i class="ti ti-clock-exclamation"></i>En retard</span>' : ""}</div></div><button class="x" id="d-x" aria-label="Fermer" type="button"><i class="ti ti-x"></i></button></div>
  <div class="db">
    <dl class="facts">${f("Lieu", lieu(t))}${f("Précision", t.prec)}${f("Catégorie", c.nom)}${f("Traité par", c.pole)}${f("Demandeur", [t.nom, t.service].filter(Boolean).join(" · "))}${f("Contact", t.tel)}${f("Origine", SRC[t.source]?.[1])}${f("Reçu le", fmtDT(t.createdAt))}${""}${f("Résolu le", t.resolvedAt && fmtDT(t.resolvedAt))}</dl>
    ${sl.hold ? "" : `<div style="margin-bottom:16px"><div class="sla ${sl.cls}" style="height:8px"><i style="width:${sl.pct}%"></i></div><p class="small ${sl.cls === "sx" ? "late" : "mut"}" style="margin:6px 0 0">Délai : ${esc(sl.txt)}</p></div>`}
    ${goLinks(t)}${t.desc ? `<div class="desc">${esc(t.desc)}</div>` : ""}${photos ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">${photos}</div>` : ""}
    <div class="panel"><div class="sec-t" style="margin-top:0">Traitement</div>
      <div class="g2">
        <div class="field"><label for="d-st">Statut</label><select id="d-st">${STATUTS.map(s => `<option value="${s.id}" ${s.id === t.statut ? "selected" : ""}>${esc(s.nom)}</option>`).join("")}</select></div>
        <div class="field"><label for="d-as">Intervenant${t.assign ? ` <button type="button" class="linkbtn" id="d-mail"><i class="ti ti-mail"></i>Prévenir par mail</button>` : ""}</label><input id="d-as" list="dl-agents" autocomplete="off" placeholder="Taper un nom" value="${esc(t.assign || "")}"></div>
        <div class="field"><label for="d-urg">Urgence</label><select id="d-urg">${URG.slice(1).map(u => `<option value="${u.n}" ${u.n === t.urg ? "selected" : ""}>${u.nom}</option>`).join("")}</select></div>
        <div class="field"><label for="d-cat">Catégorie</label><select id="d-cat">${CATALOGUE.map(x => `<option value="${x.id}" ${x.id === t.cat ? "selected" : ""}>${esc(x.nom)}</option>`).join("")}</select></div>
        <div class="field"><label for="d-niv">Niveau</label><select id="d-niv">${[...new Set([...NIVEAUX, t.niveau].filter(Boolean))].map(n => `<option ${n === t.niveau ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
        <div class="field"><label for="d-sub">Intitulé</label><input id="d-sub" value="${esc(t.sub)}"></div>
      </div>
      <details class="d-inf"><summary><i class="ti ti-pencil"></i>Modifier le lieu, le demandeur ou la description</summary><div class="g2">
        <div class="field"><label for="d-lieu">Lieu</label><select id="d-lieu"><option value="">À préciser</option>${LIEUX_G.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(x => `<option ${x === t.lieu ? "selected" : ""}>${esc(x)}</option>`).join("")}</optgroup>`).join("")}${t.lieu && !LIEUX.includes(t.lieu) ? `<option selected>${esc(t.lieu)}</option>` : ""}</select></div>
        <div class="field"><label for="d-porte">Porte</label><input id="d-porte" maxlength="30" value="${esc(t.porte || "")}"></div>
        <div class="field"><label for="d-prec">Précision</label><input id="d-prec" maxlength="160" value="${esc(t.prec || "")}"></div>
        <div class="field"><label for="d-tel">Contact</label><input id="d-tel" maxlength="80" value="${esc(t.tel || "")}"></div>
        <div class="field"><label for="d-nom">Demandeur</label><input id="d-nom" maxlength="80" value="${esc(t.nom || "")}"></div>
        <div class="field"><label for="d-serv">Service</label><input id="d-serv" list="dl-services" maxlength="120" value="${esc(t.service || "")}"></div>
      </div><div class="field"><label for="d-desc">Description</label><textarea id="d-desc" rows="3" maxlength="3000">${esc(t.desc || "")}</textarea></div></details>
      <div class="field"><label for="d-sol">Solution apportée ou travaux nécessaires</label><textarea id="d-sol" rows="3">${esc(t.solution)}</textarea></div>
      <div class="g2">
        <div class="field"><label for="d-cout">Coût (€)</label><input id="d-cout" type="number" min="0" step="0.01" inputmode="decimal" value="${t.cout ?? ""}"></div>
        <div class="field"><label for="d-pr">Prestataire, devis</label><input id="d-pr" value="${esc(t.presta || "")}"></div>
      </div>
      <div class="g2">
        <div class="field"><label for="d-dp">Date d'intervention prévue</label><input id="d-dp" type="date" value="${esc(t.datePrevue || "")}"></div>
        <div class="field"><label for="d-df">Jusqu'au (si plusieurs jours)</label><input id="d-df" type="date" value="${esc(t.dateFin || "")}"></div>
      </div>
    </div>
    <div class="sec-t">Historique</div>
    <div style="display:flex;gap:8px;margin-bottom:16px"><input id="d-com" placeholder="Ajouter une note : pièce commandée, prestataire appelé…"><button type="button" class="btn sec" id="d-note"><i class="ti ti-send"></i>Ajouter</button></div>
    <ul class="tl">${tl}</ul>
  </div>
  ${t.deleted ? `<div class="df"><span class="small mut" style="align-self:center">Supprimé${t.deletedBy ? " par " + esc(t.deletedBy) : ""} le ${esc(fmtDT(t.deletedAt))}</span><button class="btn ghost-danger" id="d-purge" type="button" style="margin-inline-start:auto"><i class="ti ti-trash-x"></i>Supprimer définitivement</button><button class="btn pri" id="d-restore" type="button"><i class="ti ti-arrow-back-up"></i>Restaurer</button></div>` : `<div class="df" id="d-delbar" hidden><span style="align-self:center;font-weight:700;color:var(--p1)">Supprimer ce signalement ?</span><button class="btn danger" id="d-del-ok" type="button" style="margin-inline-start:auto"><i class="ti ti-trash"></i>Oui, supprimer</button><button class="btn sec" id="d-del-no" type="button">Annuler</button></div><div class="df" id="d-bar"><button class="btn ghost-danger" id="d-del" type="button" title="Supprimer ce signalement" aria-label="Supprimer ce signalement"><i class="ti ti-trash"></i></button><button class="btn sec" type="button" data-q="pris"><i class="ti ti-hand-grab"></i>Prendre en charge</button><button class="btn sec" type="button" data-q="cours"><i class="ti ti-tool"></i>En cours</button><button class="btn ok" type="button" data-q="resolu"><i class="ti ti-check"></i>Résolu</button><button class="btn pri" id="d-save" type="button" style="margin-inline-start:auto"><i class="ti ti-device-floppy"></i>Enregistrer</button></div>`}`;
  if ($("d-pr")) propose($("d-pr"), v => entCherche(norm(v)));
  if (!$("dlg").open) $("dlg").showModal();
}
async function saveT(quick, withNote) {
  const t = S.t.get(cur); if (!t) return;
  const now = Date.now(), p = {}, j = [], v = id => $(id).value.trim();
  const st = quick || $("d-st").value, urg = +$("d-urg").value, as = cleanName($("d-as").value);
  if (st !== t.statut) { p.statut = st; j.push(jr(`Statut : ${STA[st].nom}`)); p.resolvedAt = OPEN.has(st) ? null : (t.resolvedAt || now); }
  if (v("d-cat") !== t.cat) { p.cat = v("d-cat"); j.push(jr(`Catégorie : ${CAT[p.cat].nom}`)); }
  if (urg !== t.urg) { p.urg = urg; j.push(jr(`Urgence : ${URG[urg].nom}`)); }
  if (v("d-niv") !== (t.niveau || "")) p.niveau = v("d-niv");
  if (v("d-sub") && v("d-sub") !== t.sub) p.sub = v("d-sub");
  if (as !== (t.assign || "")) { p.assign = as; j.push(jr(as ? `Confié à ${as}` : "Attribution retirée")); }
  if (v("d-sol") !== (t.solution || "")) p.solution = v("d-sol");
  const num = id => $(id).value === "" ? null : +$(id).value;
  if (num("d-cout") !== (t.cout ?? null)) p.cout = num("d-cout");
  if (v("d-pr") !== (t.presta || "")) p.presta = v("d-pr");
  const inf = [["lieu", "d-lieu"], ["porte", "d-porte"], ["prec", "d-prec"], ["tel", "d-tel"], ["nom", "d-nom"], ["service", "d-serv"], ["desc", "d-desc"]].filter(([k, id]) => v(id) !== String(t[k] || "").trim());
  if (inf.length) { inf.forEach(([k, id]) => p[k] = v(id)); j.push(jr("Informations modifiées")); }
  const dp = v("d-dp"), df = v("d-df") && v("d-df") > dp ? v("d-df") : "";
  if (dp !== (t.datePrevue || "")) { p.datePrevue = dp || null; j.push(jr(dp ? `Intervention programmée le ${fmtISO(dp)}` : "Date d'intervention retirée")); }
  if ((dp ? df : "") !== (t.dateFin || "")) p.dateFin = dp && df ? df : null;
  const com = v("d-com");
  if (withNote && !com) return toast("Écrivez d'abord la note", "alert-triangle");
  if (com) j.push(jr(com, "note"));
  if (j.length) p.journal = [...(t.journal || []), ...j].slice(-100);
  if (!Object.keys(p).length) { $("dlg").close(); return; }
  try {
    await patch(t, p);
    toast(withNote ? "Note ajoutée" : quick ? `Statut : ${STA[st].nom}` : "Signalement mis à jour");
    if (withNote) openTicket(cur); else $("dlg").close();
  } catch (e) { toast("Enregistrement refusé : " + (e?.message || e?.code || "erreur"), "alert-triangle"); }
}

async function delT(del) {
  const t = S.t.get(cur); if (!t) return;
  const p = del ? { deleted: true, deletedAt: Date.now(), deletedBy: me() || "" } : { deleted: false, deletedAt: null, deletedBy: "" };
  p.journal = [...(t.journal || []), jr(del ? "Signalement supprimé" : "Signalement restauré")].slice(-100);
  try { await patch(t, p); $("dlg").close(); toast(del ? "Signalement supprimé. Il reste dans la Corbeille." : "Signalement restauré", del ? "trash" : "arrow-back-up"); renderAll(); }
  catch (e) { toast("Suppression refusée : " + (e?.message || e?.code || "erreur"), "alert-triangle"); }
}

async function purgeT() {
  const t = S.t.get(cur); if (!t) return;
  try {
    if (t.jf) { // on garde une trace minimale pour que le relevé QR ne le réimporte pas
      const stub = { ref: t.ref, jf: t.jf, deleted: true, purged: true, createdAt: t.createdAt, updatedAt: Date.now() };
      S.t.set(t.ref, stub); if (S.local) persistLocal(); else await S.db.doc("sig/" + t.ref).set(stub);
    } else { S.t.delete(t.ref); if (S.local) persistLocal(); else await S.db.doc("sig/" + t.ref).delete(); }
    $("dlg").close(); toast("Signalement effacé définitivement", "trash-x"); renderAll();
  } catch (e) { S.t.set(t.ref, t); toast("Effacement refusé : " + (e?.message || e?.code || "erreur"), "alert-triangle"); }
}
const agentNames = () => [...new Set([...S.cfg.equipe, ...(S.cfg.annuaire || []).map(x => x[0]), ...all().map(t => t.assign).filter(Boolean)])];
const agentRole = n => mem(n).role || (S.cfg.annuaire || []).find(x => x[0] === n)?.[1] || "";
function fillAgents() { $("dl-agents").innerHTML = agentNames().map(n => `<option value="${esc(n)}">${esc(agentRole(n))}</option>`).join(""); }
const cleanName = s => String(s || "").replace(/\s+/g, " ").trim().slice(0, 80);
const mem = n => (S.cfg.membres || {})[n] || {};
const taskLine = t => `- ${t.ref} | ${URG[t.urg]?.nom} | ${t.sub} | ${lieu(t) || "lieu à préciser"}${t.desc ? " | " + t.desc.replace(/\s+/g, " ").slice(0, 160) : ""}`;
function mailto(to, subj, body) { return `mailto:${encodeURIComponent(to || "")}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`; }
function openMail(to, subj, body) { const u = mailto(to, subj, body); const a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; document.body.append(a); a.click(); a.remove(); }
function mailTasks(n) {
  const l = all().filter(t => t.assign === n && OPEN.has(t.statut)).sort((x, y) => x.urg - y.urg || x.createdAt - y.createdAt);
  if (!l.length) return toast("Aucune tâche en cours pour " + n, "info-circle");
  openMail(mem(n).mail, `[Talos] Tâches HDV à traiter (${l.length})`, `Bonjour,\n\nVoici les signalements qui vous sont confiés :\n\n${l.map(taskLine).join("\n")}\n\nMerci de me tenir informé de l'avancement.\n\n${me()}`);
}
function mailOne(t) {
  if (!t.assign) return toast("Choisissez d'abord un intervenant et enregistrez", "alert-triangle");
  openMail(mem(t.assign).mail, `[Talos] Tâche ${t.ref} : ${t.sub}`, `Bonjour,\n\nJe vous confie ce signalement :\n\n${taskLine(t)}\nDemandeur : ${[t.nom, t.service, t.tel].filter(Boolean).join(", ") || "non précisé"}\n\nMerci.\n\n${me()}`);
}
async function sheet(n) {
  const l = all().filter(t => t.assign === n && OPEN.has(t.statut)).sort((x, y) => x.urg - y.urg || x.createdAt - y.createdAt);
  if (!l.length) return toast("Aucune tâche en cours pour " + n, "info-circle");
  const logo = await dataURL("logo.png"), tl = await dataURL("talos-logo.svg"), d = new Date(), now = Date.now();
  const rows = l.map(t => `<tr><td><b>${esc(t.ref)}</b></td><td><span class="u u${t.urg}">${esc(URG[t.urg].nom)}</span></td><td><b>${esc(t.sub)}</b>${t.desc ? `<br><small>${esc(t.desc)}</small>` : ""}</td><td>${esc(lieu(t) || "—")}</td><td>${esc([t.nom, t.service, t.tel].filter(Boolean).join(", ") || "—")}</td><td>${esc(fmtDT(t.createdAt))}</td><td class="box"></td><td class="obs"></td></tr>`).join("");
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Talos · Feuille de route ${esc(n)}</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Lato,Arial,sans-serif;color:#0b2540;font-size:11pt}header{display:flex;align-items:center;gap:16px;border-bottom:4px solid #0F70B7;padding-bottom:8px;margin-bottom:12px}header img{height:48px}header img.tl{height:40px;margin-inline-start:auto}h1{font-size:18pt;margin:0}p{margin:2px 0;color:#555}table{width:100%;border-collapse:collapse}th,td{border:1px solid #c9d3df;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eef4fa;font-size:9pt;text-transform:uppercase}small{color:#555}.u{font-weight:700}.u1{color:#d70f1d}.u2{color:#e8710a}.u3{color:#0F70B7}.u4{color:#64748b}td.box{width:22mm}td.obs{width:55mm}footer{margin-top:14px;display:flex;gap:40px;font-size:10pt}</style></head><body><header><img src="${logo}" alt=""><div><h1>Feuille de route : ${esc(n)}</h1><p>${esc(mem(n).role || "Hôtel de Ville")} · ${l.length} tâche(s) · éditée le ${fmtDT(d)} par ${esc(me())}</p></div><img class="tl" src="${tl}" alt="Talos"></header><table><thead><tr><th>Réf.</th><th>Urgence</th><th>Tâche</th><th>Lieu</th><th>Demandeur</th><th>Reçu le</th><th>Fait (date, heure)</th><th>Observations</th></tr></thead><tbody>${rows}</tbody></table><footer><span>Signature de l'agent :</span><span>Visa du responsable :</span></footer></body></html>`;
  await offer(`feuille-de-route-${norm(n).replace(/[^a-z0-9]+/g, "-")}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.html`, html, "Feuille de route");
}
function renderEquipe() {
  fillAgents();
  const now = Date.now(), o = all().filter(t => OPEN.has(t.statut)), free = o.filter(t => !t.assign).sort((x, y) => x.urg - y.urg || x.createdAt - y.createdAt);
  const team = [...new Set([...S.cfg.equipe, ...o.map(t => t.assign).filter(Boolean)])];
  const m30 = now - 30 * 864e5;
  $("e-kpi").innerHTML = [["inbox", free.length, "À attribuer", "k2"], ["users", team.filter(n => o.some(t => t.assign === n)).length + " / " + team.length, "Personnes avec des tâches", ""], ["flame", o.filter(t => t.assign && t.urg <= 2).length, "Tâches critiques ou urgentes attribuées", "k1"], ["circle-check", all().filter(t => t.assign && t.resolvedAt > m30).length, "Résolues par l'équipe (30 j)", "k5"]]
    .map(([ic, v, l, c]) => `<div class="kpi ${c}"><span class="ic"><i class="ti ti-${ic}"></i></span><b>${esc(String(v))}</b><span>${esc(l)}</span></div>`).join("");
  
  $("e-free").innerHTML = free.length ? free.map(t => `<div class="free-row">${rowT(t, now)}<form class="as-f" data-as="${esc(t.ref)}"><input list="dl-agents" autocomplete="off" placeholder="Confier à… (nom)" aria-label="Confier ${esc(t.sub)} à"><button class="btn pri" type="submit" aria-label="Confier"><i class="ti ti-user-check"></i></button></form></div>`).join("") : empty("circle-check", "Tout est attribué.");
  $("e-team").innerHTML = team.length ? team.map(n => {
    const mine = o.filter(t => t.assign === n).sort((x, y) => x.urg - y.urg || x.createdAt - y.createdAt), m = mem(n);
    const late = mine.filter(t => t.urg <= 2).length, cours = mine.filter(t => t.statut === "cours").length, done = all().filter(t => t.assign === n && t.resolvedAt > m30).length;
    return `<div class="card mem"><div class="card-h"><span class="av">${esc(initials(n))}</span><div><h2>${esc(n)}</h2><span class="role">${esc(agentRole(n))}${m.mail ? (agentRole(n) ? " · " : "") + esc(m.mail) : ""}</span></div></div>
      <div class="stats"><div><b>${mine.length}</b><span>À faire</span></div><div><b>${cours}</b><span>En cours</span></div><div><b class="${late ? "late" : ""}">${late}</b><span>Urgentes</span></div><div><b>${done}</b><span>Résolues 30 j</span></div></div>
      <div class="rows">${mine.length ? mine.slice(0, 6).map(t => rowT(t, now)).join("") + (mine.length > 6 ? `<p class="small mut" style="padding:8px 16px;margin:0">+ ${mine.length - 6} autre(s)</p>` : "") : empty("mood-smile", "Aucune tâche en cours")}</div>
      <div class="acts"><button class="btn sec" type="button" data-sheet="${esc(n)}" title="Feuille de route à imprimer"><i class="ti ti-printer"></i>Imprimer</button><button class="btn sec" type="button" data-mail="${esc(n)}" title="Envoyer ses tâches par mail"><i class="ti ti-mail"></i>Mail</button><button class="btn sec" type="button" data-see="${esc(n)}"><i class="ti ti-list-search"></i>Tout voir</button></div></div>`;
  }).join("") : empty("users", "Ajoutez les membres de l'équipe dans Réglages.");
}
async function quickAssign(ref, n) {
  const t = S.t.get(ref); if (!t || !n) return;
  try { await patch(t, { assign: n, statut: t.statut === "nouveau" ? "pris" : t.statut, journal: [...(t.journal || []), jr(`Confié à ${n}`)].slice(-100) }); toast(`Confié à ${n}`, "user-check"); render(); }
  catch (e) { toast("Attribution refusée : " + (e?.message || e?.code || "erreur"), "alert-triangle"); }
}
const empty = (ic, txt) => `<div class="empty"><i class="ti ti-${ic}"></i>${txt}</div>`;
function rowT(t, now) {
  return `<button type="button" class="row-t" data-r="${esc(t.ref)}"><i class="bg${t.urg}"></i><span><span class="t">${esc(t.sub)}${isNew(t, now) ? '<span class="pill new-pill">Nouveau</span>' : ""}${qrPill(t)}</span><span class="m">${esc(lieu(t) || "Lieu à préciser")}${t.service ? " · " + esc(t.service) : ""}</span></span><span class="r">${isLate(t, now) ? `<span class="late">${esc(slaInfo(t, now).txt)}</span>` : `<span class="mut">il y a ${dur(now - t.createdAt)}</span>`}${stPill(t.statut)}</span></button>`;
}
function bars(rows, color) {
  const m = Math.max(1, ...rows.map(r => r[1]));
  return rows.length ? `<div class="bars">${rows.map(([l, v]) => `<div class="bar"><span>${esc(l)}</span><em>${v}</em><div class="tr"><i style="width:${v / m * 100}%;${color ? "background:" + color : ""}"></i></div></div>`).join("")}</div>` : empty("mood-happy", "Rien en cours");
}
const countBy = (l, f) => { const m = new Map(); l.forEach(t => { const k = f(t); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
function renderDash() {
  const now = Date.now(), a = all(), o = a.filter(t => OPEN.has(t.statut)), d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const k = [["bell-ringing", o.filter(t => t.statut === "nouveau").length, "À prendre en charge", "k6"], ["alert-triangle", o.filter(t => t.urg === 1).length, "Critiques ouverts", "k1"], ["hourglass", o.filter(t => t.statut === "attente" || t.statut === "travaux").length, "En attente ou travaux", "k2"], ["tool", o.filter(t => t.statut === "pris" || t.statut === "cours").length, "En intervention", ""], ["qrcode", a.filter(t => t.source === "qr" && t.createdAt >= d0.getTime()).length, "Reçus par QR aujourd'hui", ""], ["circle-check", a.filter(t => t.resolvedAt >= d0.getTime()).length, "Résolus aujourd'hui", "k5"]];
  $("t-kpi").innerHTML = k.map(([i, v, l, c]) => `<div class="kpi ${c}"><span class="ic"><i class="ti ti-${i}"></i></span><b>${v}</b><span>${l}</span></div>`).join("");
  const pr = o.filter(t => !isEvt(t)).filter(t => t.statut === "nouveau" || t.urg <= 2 || isLate(t, now)).filter(t => t.statut !== "travaux" && t.statut !== "attente").sort(sortPrio).slice(0, 4);
  $("t-prio").innerHTML = pr.map(t => rowT(t, now)).join("") || empty("mood-happy", S.loaded ? "Rien d'urgent pour l'instant." : "Chargement…");
  $("t-last").innerHTML = [...a].sort((x, y) => y.createdAt - x.createdAt).slice(0, 7).map(t => rowT(t, now)).join("") || empty("inbox", S.loaded ? 'Aucun signalement. <a href="#saisie">Saisir le premier</a> ou afficher le <a href="#qr">QR code</a>.' : "Chargement…");
  $("t-cat").innerHTML = bars(countBy(o, t => CAT[t.cat]?.nom).slice(0, 8));
  $("t-cal-m").textContent = calMonth(S.calOff || 0).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  $("t-niv").innerHTML = calHTML(S.calOff || 0, false);
  $("t-ass").innerHTML = bars(countBy(o, t => t.assign || "Non attribués"), "var(--p2)");
  const days = []; for (let i = 6; i >= 0; i--) { const s = new Date(d0); s.setDate(s.getDate() - i); const e = +s + 864e5; days.push([s.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }), a.filter(t => t.createdAt >= +s && t.createdAt < e).length, a.filter(t => t.resolvedAt >= +s && t.resolvedAt < e).length]); }
  const mx = Math.max(1, ...days.flatMap(d => [d[1], d[2]]));
  $("t-week").innerHTML = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:10px;align-items:end;height:150px">${days.map(([l, c, r]) => `<div style="display:grid;gap:6px;justify-items:center;height:100%;grid-template-rows:1fr auto"><div style="display:flex;gap:3px;align-items:end;height:100%"><i title="${c} reçus" style="display:block;width:12px;border-radius:4px 4px 0 0;background:var(--brand);height:${c / mx * 100}%;min-height:${c ? 4 : 0}px"></i><i title="${r} résolus" style="display:block;width:12px;border-radius:4px 4px 0 0;background:var(--ok);height:${r / mx * 100}%;min-height:${r ? 4 : 0}px"></i></div><span class="small mut">${esc(l)}</span></div>`).join("")}</div><p class="small mut" style="margin:10px 0 0"><i class="ti ti-square-filled" style="color:var(--brand)"></i> reçus <i class="ti ti-square-filled" style="color:var(--ok);margin-inline-start:10px"></i> résolus</p>`;
}
const TABS = [["ouverts", "Ouverts", t => OPEN.has(t.statut)], ["nouveau", "À prendre en charge", t => t.statut === "nouveau"], ["cours", "En intervention", t => t.statut === "pris" || t.statut === "cours"], ["attente", "En attente ou travaux", t => t.statut === "attente" || t.statut === "travaux"], ["fini", "Résolus", t => !OPEN.has(t.statut)], ["tous", "Tous", () => true], ["corbeille", "Corbeille", () => true]];
function initList() {
  fillSelect($("s-urg"), URG.slice(1).map(u => [u.n, u.nom]), "Toutes urgences");
  fillSelect($("s-cat"), CATALOGUE.map(c => [c.id, c.nom]), "Toutes catégories");
  fillSelect($("s-niv"), NIVEAUX, "Tous niveaux");
  fillSelect($("s-src"), SOURCES.map(s => [s[0], s[1]]), "Toutes origines");
}
function filtered() {
  const q = norm($("s-q").value.trim()), u = $("s-urg").value, c = $("s-cat").value, n = $("s-niv").value, as = $("s-ass").value, sr = $("s-src").value;
  const tf = (TABS.find(x => x[0] === S.tab) || TABS[0])[2];
  const l = (S.tab === "corbeille" ? trash() : sigs()).filter(t => tf(t) && (!u || t.urg === +u) && (!c || t.cat === c) && (!n || t.niveau === n) && (!sr || t.source === sr) && (!as || (as === "-" ? !t.assign : t.assign === as))
    && (!q || norm([t.ref, t.nom, t.service, t.porte, t.sub, t.desc, t.lieu, t.prec, t.assign].join(" ")).includes(q)));
  const tri = $("s-tri").value;
  return l.sort(tri === "recent" ? (a, b) => b.createdAt - a.createdAt : tri === "ancien" ? (a, b) => a.createdAt - b.createdAt : sortPrio);
}
function renderList() {
  const keep = $("s-ass").value; fillSelect($("s-ass"), [["-", "Non attribués"], ...[...new Set([...S.cfg.equipe, ...all().map(t => t.assign).filter(Boolean)])].map(e => [e, e])], "Tous intervenants"); $("s-ass").value = keep;
  $("s-sync").hidden = !S.mcp;
  const a = sigs();
  $("s-tabs").innerHTML = TABS.map(([k, n, f]) => `<button type="button" data-tab="${k}" aria-pressed="${S.tab === k}">${k === "corbeille" ? '<i class="ti ti-trash"></i>' : ""}${n}<em>${k === "corbeille" ? trash().length : a.filter(f).length}</em></button>`).join("");
  const l = filtered(), now = Date.now();
  $("s-count").textContent = `${l.length} signalement${l.length > 1 ? "s" : ""}`;
  $("s-list").innerHTML = l.map(t => `<tr data-r="${esc(t.ref)}"><td><div class="cell-t">${catIcon(t.cat)}<div><div class="tt">${esc(t.sub)} ${isNew(t, now) ? '<span class="pill new-pill">Nouveau</span>' : ""} ${qrPill(t)}</div><div class="tm"><span class="ref">${esc(t.ref)}</span> · ${esc([t.nom, t.service].filter(Boolean).join(" · ") || CAT[t.cat]?.nom)}</div></div></div></td><td class="hm">${esc(lieu(t) || "—")}</td><td>${prio(t.urg)}</td><td>${stPill(t.statut)}</td><td class="hm">${t.assign ? `<span style="display:inline-flex;gap:8px;align-items:center"><span class="av">${esc(initials(t.assign))}</span>${esc(t.assign)}</span>` : '<span class="mut">Non attribué</span>'}</td><td class="hm">${slaBar(t, now)}</td></tr>`).join("")
    || `<tr><td colspan="6">${empty("inbox", S.loaded ? "Aucun signalement ne correspond." : "Chargement…")}</td></tr>`;
}
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dISO = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
const fmtISO = s => s ? fmtD(dISO(s)) : "";
const placeOf = t => [t.niveau, t.lieu, t.porte && "porte " + t.porte, t.prec].filter(Boolean).join(" · ");
const isTrx = t => !isEvt(t) && (t.statut === "travaux" || !!t.datePrevue || /^TRX/.test(t.ref));
const trx = () => all().filter(t => OPEN.has(t.statut) && isTrx(t));
function trxRow(t, d) {
  return `<tr data-r="${esc(t.ref)}"><td><b>${esc(d)}</b>${t.dateFin && t.dateFin !== t.datePrevue ? `<div class="tm">au ${esc(fmtISO(t.dateFin))}</div>` : ""}${t.h && t.datePrevue ? `<div class="tm">${esc(horaire(t))}</div>` : ""}</td><td><div class="cell-t">${catIcon(t.cat)}<div><div class="tt">${esc(t.sub)}</div><div class="tm"><span class="ref">${esc(t.ref)}</span></div></div></div></td><td>${esc(placeOf(t) || "—")}</td><td>${esc(t.presta || t.assign || "À préciser")}</td><td>${stPill(t.statut)}</td><td class="act">${trxAct(t)}</td></tr>`;
}
function trxLists() {
  const l = trx();
  return [l.filter(t => t.datePrevue).sort((x, y) => x.datePrevue.localeCompare(y.datePrevue)), l.filter(t => !t.datePrevue).sort((x, y) => x.createdAt - y.createdAt)];
}
function renderTravaux() {
  const [p, w] = trxLists(), m0 = isoDay(new Date()).slice(0, 7);
  const k = [["calendar-check", p.length, "Programmés (avec date)", "k6"], ["calendar-month", p.filter(t => t.datePrevue.startsWith(m0)).length, "Ce mois-ci", "k3"], ["hourglass", w.length, "En attente de programmation", "k2"]];
  $("x-kpi").innerHTML = k.map(([i, v, l, c]) => `<div class="kpi ${c}"><span class="ic"><i class="ti ti-${i}"></i></span><b>${v}</b><span>${l}</span></div>`).join("");
  $("x-prog").innerHTML = p.map(t => trxRow(t, fmtISO(t.datePrevue))).join("") || `<tr><td colspan="6">${empty("calendar", "Aucun travail daté pour l'instant. Cliquez sur « Ajouter des travaux » ou ouvrez un travail en attente pour lui donner une date.")}</td></tr>`;
  const dn = all().filter(t => /^TRX/.test(t.ref) || (t.statut !== "rejete" && isTrxDone(t))).filter(t => !OPEN.has(t.statut) && !t.deleted && (t.resolvedAt || t.updatedAt) >= Date.now() - 90 * 864e5).sort((x, y) => (y.resolvedAt || y.updatedAt) - (x.resolvedAt || x.updatedAt));
  $("x-done").innerHTML = dn.map(t => trxRow(t, fmtD(t.resolvedAt || t.updatedAt))).join("") || `<tr><td colspan="6">${empty("circle-check", "Aucun travail terminé ces 90 derniers jours.")}</td></tr>`;
  $("x-att").innerHTML = w.map(t => trxRow(t, fmtD(t.createdAt))).join("") || `<tr><td colspan="6">${empty("circle-check", "Tout est programmé.")}</td></tr>`;
}
async function downloadTravaux() {
  const [p, w] = trxLists(), logo = await dataURL("logo.png"), tl = await dataURL("talos-logo.svg"), d = new Date();
  const tb = (l, f) => l.length ? `<table><thead><tr><th>${f ? "Date prévue" : "Depuis le"}</th><th>Travaux</th><th>Lieu</th><th>Entreprise ou service</th><th>Statut</th></tr></thead><tbody>${l.map(t => `<tr><td>${esc(f ? fmtISO(t.datePrevue) + (t.dateFin && t.dateFin !== t.datePrevue ? " au " + fmtISO(t.dateFin) : "") + (t.h ? ", " + horaire(t) : "") : fmtD(t.createdAt))}</td><td><b>${esc(t.sub)}</b>${t.solution ? `<br><small>${esc(t.solution)}</small>` : ""}</td><td>${esc(placeOf(t) || "—")}</td><td>${esc(t.presta || t.assign || "À préciser")}</td><td>${esc(STA[t.statut]?.nom || "")}</td></tr>`).join("")}</tbody></table>` : `<p class="e">Aucun.</p>`;
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Talos · Travaux de l'Hôtel de Ville</title><style>body{font-family:Lato,Arial,sans-serif;color:#0f1b2d;margin:28px}header{display:flex;align-items:center;gap:18px;border-bottom:3px solid #0F70B7;padding-bottom:12px}header img{height:46px}h1{font-size:22px;margin:18px 0 4px}h2{font-size:16px;margin:22px 0 8px;color:#0F70B7}table{width:100%;border-collapse:collapse;font-size:13px}th{background:#0b2540;color:#fff;text-align:left;padding:7px}td{padding:7px;border-bottom:1px solid #dde3ea;vertical-align:top}small{color:#64748b}.e{color:#64748b}footer{margin-top:24px;font-size:11px;color:#64748b}@media print{body{margin:12mm}}</style></head><body><header><img src="${logo}" alt=""><img src="${tl}" alt="Talos"></header><h1>Travaux de l'Hôtel de Ville</h1><div>État au ${fmtD(d)}</div><h2>Travaux programmés (${p.length})</h2>${tb(p, true)}<h2>En attente de programmation (${w.length})</h2>${tb(w, false)}<footer>Ville de Clichy-la-Garenne · Service accueil et citoyenneté</footer></body></html>`;
  await offer(`travaux-hdv-${isoDay(d)}.html`, html, "Tableau");
}
const calMonth = off => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + off, 1); };
function calHTML(off, wall) {
  const m = calMonth(off), y = m.getFullYear(), mo = m.getMonth(), td = isoDay(new Date());
  const ev = all().filter(t => t.datePrevue);
  const on = s => ev.filter(t => t.datePrevue <= s && (t.dateFin || t.datePrevue) >= s);
  const st = new Date(y, mo, 1 - ((m.getDay() + 6) % 7)), cells = [];
  for (let i = 0; i < 42; i++) { const d = new Date(st); d.setDate(st.getDate() + i); if (i >= 35 && d.getMonth() !== mo) break; cells.push(d); }
  const head = ["L", "M", "M", "J", "V", "S", "D"].map(x => `<div class="dh">${x}</div>`).join("");
  return `<div class="cal${wall ? " w-cal" : ""}">${head}${cells.map(d => {
    const s = isoDay(d), l = on(s), cls = ["d", d.getMonth() !== mo ? "o" : "", s === td ? "t" : "", l.length ? "has" : ""].join(" ");
    if (wall) return `<div class="${cls}"><b>${d.getDate()}</b>${l.length ? `<i>${l.length}</i>` : ""}</div>`;
    return `<div class="${cls}"><b>${d.getDate()}</b>${l.slice(0, 2).map(t => `<button type="button" class="ev${OPEN.has(t.statut) ? "" : " done"}" data-r="${esc(t.ref)}" title="${esc(t.sub)}">${esc(t.sub)}</button>`).join("")}${l.length > 2 ? `<small>+${l.length - 2}</small>` : ""}</div>`;
  }).join("")}</div>${wall || ev.length ? "" : `<p class="small mut" style="margin:10px 0 0">Les travaux apparaissent ici dès qu'une date d'intervention est indiquée dans leur fiche.</p>`}`;
}
const SCR = new Map(); let scrRaf = 0, scrLast = 0;
const SCR_SPEED = 28; // pixels par seconde, lisible de loin
function fitList(el, items, card) {
  const html = items.map(card).join("");
  el.classList.remove("rolling");
  el.innerHTML = html ? `<div class="w-track">${html}</div>` : '<div class="w-none"><i class="ti ti-circle-check"></i>Rien à signaler</div>';
  const max = el.clientHeight, tr = el.firstElementChild;
  if (!html || !max || tr.scrollHeight <= max + 2) { SCR.delete(el.id); return; }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let n = items.length;
    while (n > 1 && el.scrollHeight > max + 2) { n--; el.innerHTML = items.slice(0, n).map(card).join("") + `<div class="w-more">+ ${items.length - n} autre${items.length - n > 1 ? "s" : ""}</div>`; }
    return;
  }
  tr.innerHTML = html + '<div class="w-sep"><i class="ti ti-arrow-back-up"></i> début de la liste</div>' + html;
  el.classList.add("rolling");
  const half = tr.querySelector(".w-sep").offsetTop + tr.querySelector(".w-sep").offsetHeight + 8;
  const st = SCR.get(el.id) || { off: 0, wait: 2500 };
  st.half = half; st.tr = tr; st.off = st.off % half; SCR.set(el.id, st);
  tr.style.transform = `translateY(${-st.off}px)`;
  if (!scrRaf) { scrLast = performance.now(); scrRaf = setInterval(scrollStep, 40); }
}
function scrollStep() {
  const t = performance.now(), dt = Math.min(200, t - scrLast); scrLast = t;
  for (const [id, st] of SCR) {
    if (!st.tr.isConnected) { SCR.delete(id); continue; }
    if (st.wait > 0) { st.wait -= dt; continue; }
    st.off += SCR_SPEED * dt / 1000;
    if (st.off >= st.half) { st.off -= st.half; st.wait = 2500; }
    st.tr.style.transform = `translateY(${-st.off}px)`;
  }
  if (!SCR.size || S.view !== "mur") { clearInterval(scrRaf); scrRaf = 0; }
}
const finisMur = ok => all().filter(t => ["resolu", "clos"].includes(t.statut) && !isEvt(t) && ok(t) && (t.resolvedAt || t.updatedAt) >= Date.now() - 7 * 864e5).sort((x, y) => (y.resolvedAt || y.updatedAt) - (x.resolvedAt || x.updatedAt)).slice(0, 3);
const fait = t => `<div class="w-fait"><span aria-hidden="true">✅</span><b>${esc(t.sub)}</b><small>${esc(finiLe(t))}</small></div>`;
const finiLe = t => { const d = new Date(t.resolvedAt || t.updatedAt), j = isoDay(d), h = `${pad(d.getHours())}h${pad(d.getMinutes())}`; return "Terminé " + (j === isoDay(new Date()) ? "aujourd'hui" : j === isoDay(new Date(Date.now() - 864e5)) ? "hier" : "le " + d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })) + " à " + h; };
function renderMur() {
  const now = Date.now(), a = all(), o = a.filter(t => OPEN.has(t.statut) && !isTrx(t) && !isEvt(t)), d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const crit = o.filter(t => t.urg === 1 && t.statut !== "travaux").sort(sortPrio);
  $("m-crit").innerHTML = crit.length ? `<div class="w-alert"><i class="ti ti-alert-triangle"></i><div>${crit.length > 1 ? crit.length + " ALERTES CRITIQUES" : "ALERTE CRITIQUE"} · ${esc(crit[0].sub)} <span>· ${esc(lieu(crit[0]) || "lieu à préciser")} · depuis ${dur(now - crit[0].createdAt)} · ${crit[0].assign ? esc(crit[0].assign) : "non attribuée"}</span></div></div>` : "";
  const k = [["alert-triangle", o.filter(t => t.urg === 1).length, "Critiques", "c1"], ["flame", o.filter(t => t.urg === 2).length, "Urgents", "c2"], ["hourglass", o.filter(t => t.statut === "attente").length, "En attente", "c3"], ["bell-ringing", o.filter(t => t.statut === "nouveau").length, "À prendre en charge", "c4"], ["tool", o.filter(t => t.statut === "pris" || t.statut === "cours").length, "En intervention", "c5"]];
  $("m-kpi").innerHTML = k.map(([i, v, l, c]) => `<div class="w-kpi ${c}"><span><i class="ti ti-${i}"></i>${l}</span><b>${v}</b></div>`).join("");
  const card = t => { if (!OPEN.has(t.statut)) return fait(t); const s = slaInfo(t, now); return `<div class="w-card u${t.urg} ${t.urg === 1 && t.statut === "nouveau" ? "blink" : ""}"><span class="ic"><i class="ti ti-${ICO[t.cat] || "dots"}"></i></span><b>${isNew(t, now) ? '<span class="bdg n">NOUVEAU</span>' : ""}${isLate(t, now) ? '<span class="bdg r">EN RETARD</span>' : ""}${t.source === "qr" ? '<span class="bdg q">QR</span>' : ""}${esc(t.sub)}</b><span class="age">${dur(now - t.createdAt)}</span><div class="loc"><i class="ti ti-map-pin"></i> ${esc(lieu(t) || "Lieu à préciser")}</div><div class="ft">${t.assign ? `<span><i class="ti ti-user"></i> ${esc(t.assign)}</span>` : `<span>${esc(URG[t.urg].nom)}</span>`}${s.hold ? `<span>${esc(STA[t.statut].nom)}</span>` : `<div class="sla ${s.cls}"><i style="width:${s.pct}%"></i></div><span>${esc(s.txt)}</span>`}</div></div>`; };
  const cols = [o.filter(t => t.statut === "nouveau"), o.filter(t => t.statut !== "nouveau")];
  cols.forEach((l, i) => { $("m-n" + (i + 1)).textContent = l.length; fitList($("m-c" + (i + 1)), l.sort(sortPrio).concat(i ? finisMur(t => !isTrx(t)) : []), card); });
  const fl = [...FLOORS, ...new Set(o.map(t => t.niveau).filter(n => n && !FLOORS.includes(n)))];
  $("m-cal-m").textContent = "Calendrier · " + new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  $("m-bld").innerHTML = calHTML(0, true);
  const nx = trx().filter(t => t.datePrevue && (t.dateFin || t.datePrevue) >= isoDay(new Date())).sort((x, y) => x.datePrevue.localeCompare(y.datePrevue)).slice(0, 4);
  $("m-next").innerHTML = nx.map(t => `<div><b>${esc(fmtISO(t.datePrevue))}</b><span>${esc(t.sub)}</span></div>`).join("") || `<p class="w-mut0">Aucune date programmée</p>`;
  const rs = a.filter(t => t.resolvedAt && t.resolvedAt >= now - 30 * 864e5 && (t.statut === "resolu" || t.statut === "clos"));
  const rc = a.filter(t => t.createdAt >= now - 30 * 864e5).length, pct = rc ? Math.min(100, Math.round(rs.length / rc * 100)) : null, col = pct == null ? "#475569" : "#22c55e";
  const C = 2 * Math.PI * 34;
  $("m-gauge").innerHTML = `<svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="34" fill="none" stroke="#1d2f47" stroke-width="9"/><circle cx="42" cy="42" r="34" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C * (pct || 0) / 100} ${C}" transform="rotate(-90 42 42)"/></svg><div><b style="color:${col}">${pct == null ? "—" : pct + " %"}</b><span>${rs.length} résolu${rs.length > 1 ? "s" : ""} pour ${rc} reçu${rc > 1 ? "s" : ""}</span></div>`;
  const r = a.filter(t => t.resolvedAt && t.resolvedAt >= d0.getTime() - 864e5).sort((x, y) => y.resolvedAt - x.resolvedAt).slice(0, 8);
  const tick = r.length ? `<b><i class="ti ti-circle-check"></i> Résolus récemment</b> · ` + r.map(t => esc(`${t.sub} (${[t.niveau, t.porte && "porte " + t.porte].filter(Boolean).join(", ")}) à ${fmtH(t.resolvedAt)}`)).join("   ·   ") : "Scannez le QR code pour signaler un problème dans le bâtiment, sans compte ni mot de passe.";
  if ($("m-tick").dataset.v !== tick) { $("m-tick").dataset.v = tick; $("m-tick").innerHTML = `<div>${tick}</div>`; }
}
const tickClock = () => { const d = new Date(); $("m-clock").innerHTML = `${pad(d.getHours())}:${pad(d.getMinutes())}<s>:${pad(d.getSeconds())}</s>`; $("m-date").textContent = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); };
function period() {
  const p = $("r-per").value, d = new Date(), y = d.getFullYear(), m = d.getMonth(); let a, b = Date.now();
  const first = () => new Date(Math.min(Date.now(), ...all().map(t => t.createdAt)));
  if (p === "mois") a = new Date(y, m, 1); else if (p === "moisp") { a = new Date(y, m - 1, 1); b = new Date(y, m, 1) - 1; }
  else if (p === "trim") a = new Date(y, m - m % 3, 1); else if (p === "annee") a = new Date(y, 0, 1);
  else if (p === "anneep") { a = new Date(y - 1, 0, 1); b = new Date(y, 0, 1) - 1; }
  else if (p === "perso") { const du = $("r-du").value, au = $("r-au").value; a = du ? new Date(du + "T00:00") : first(); b = au ? +new Date(au + "T23:59:59") : Date.now(); }
  else a = first();
  return [+a, b];
}
function reportData() {
  const [a, b] = period(), now = Date.now();
  const cr = all().filter(t => t.createdAt >= a && t.createdAt <= b);
  const rs = all().filter(t => t.resolvedAt >= a && t.resolvedAt <= b && (t.statut === "resolu" || t.statut === "clos"));
  const dl = rs.map(t => t.resolvedAt - t.createdAt).sort((x, y) => x - y);
  return { a, b, now, cr, rs, med: dl.length ? dl[Math.floor(dl.length / 2)] : null, inTime: rs.filter(t => t.resolvedAt <= dueAt(t)).length,
    open: all().filter(t => OPEN.has(t.statut)), travaux: all().filter(t => t.statut === "travaux").sort(sortPrio),
    cout: rs.reduce((s, t) => s + (+t.cout || 0), 0), minutes: rs.reduce((s, t) => s + (+t.minutes || 0), 0), crit: cr.filter(t => t.urg === 1) };
}
function renderRapport() {
  $("r-du").hidden = $("r-au").hidden = $("r-per").value !== "perso";
  const R = reportData();
  const taux = R.cr.length ? Math.round(R.cr.filter(t => !OPEN.has(t.statut)).length / R.cr.length * 100) : 0;
  const k = [["inbox", R.cr.length, "signalements reçus"], ["circle-check", R.rs.length, "signalements résolus"], ["percentage", taux + " %", "des reçus déjà traités"], ["building-cog", R.travaux.length, "points nécessitant des travaux"]];
  if (R.cout) k.push(["currency-euro", R.cout.toLocaleString("fr-FR") + " €", "de dépenses"]);
  const months = [], d = new Date();
  for (let i = 11; i >= 0; i--) { const s = new Date(d.getFullYear(), d.getMonth() - i, 1), e = new Date(d.getFullYear(), d.getMonth() - i + 1, 1); months.push([s.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }), all().filter(t => t.createdAt >= s && t.createdAt < e).length, all().filter(t => t.resolvedAt >= s && t.resolvedAt < e).length]); }
  const mm = Math.max(1, ...months.flatMap(m => [m[1], m[2]]));
  const best = R.rs.filter(t => t.solution).sort((x, y) => x.urg - y.urg).slice(0, 12);
  $("rep").innerHTML = `<div class="rep-h"><div><img src="talos-logo.svg" alt="Talos" style="height:34px;display:block;margin-bottom:8px"><p class="small mut" style="margin:0 0 6px">Ville de Clichy-la-Garenne · Hôtel de Ville · Service accueil et citoyenneté</p><h1>Bilan des interventions du ${fmtD(R.a)} au ${fmtD(R.b)}</h1></div><img src="logo.png" alt="" style="height:58px"></div>
  <div class="kpis">${k.map(([i, v, l]) => `<div class="kpi"><span class="ic"><i class="ti ti-${i}"></i></span><b>${v}</b><span>${l}</span></div>`).join("")}</div>
  <div class="grid cols-2"><div><h2>Par catégorie</h2>${bars(countBy(R.cr, t => CAT[t.cat]?.nom))}</div><div><h2>Par urgence</h2>${bars(URG.slice(1).map(u => [u.nom, R.cr.filter(t => t.urg === u.n).length]))}<h2>Par origine</h2>${bars(countBy(R.cr, t => SRC[t.source]?.[1]))}</div></div>
  <div class="grid cols-2"><div><h2>Par niveau du bâtiment</h2>${bars(countBy(R.cr, t => t.niveau), "var(--ok)")}</div><div><h2>Par service demandeur</h2>${bars(countBy(R.cr, t => t.service).slice(0, 12))}</div></div>
  <h2>Évolution sur 12 mois</h2><div style="display:grid;grid-template-columns:repeat(12,1fr);gap:8px;align-items:end;height:160px">${months.map(([l, c, r]) => `<div style="display:grid;grid-template-rows:1fr auto;gap:6px;height:100%;justify-items:center"><div style="display:flex;gap:2px;align-items:end;height:100%"><i title="${c} reçus" style="display:block;width:10px;border-radius:3px 3px 0 0;background:var(--brand);height:${c / mm * 100}%;min-height:${c ? 3 : 0}px"></i><i title="${r} résolus" style="display:block;width:10px;border-radius:3px 3px 0 0;background:var(--ok);height:${r / mm * 100}%;min-height:${r ? 3 : 0}px"></i></div><span class="small mut">${esc(l)}</span></div>`).join("")}</div>
  <p class="small mut">En bleu les signalements reçus, en vert les signalements résolus.</p>
  <div class="grid cols-2"><div><h2>Problèmes les plus fréquents</h2>${bars(countBy(R.cr, t => t.sub).slice(0, 10), "var(--p2)")}</div><div><h2>Interventions marquantes</h2>${best.length ? `<ul>${best.map(t => `<li><b>${esc(t.sub)}</b> (${esc(lieu(t))}) : ${esc(t.solution)}</li>`).join("")}</ul>` : '<p class="small mut">Renseignez « Solution apportée » dans les fiches pour les voir ici.</p>'}</div></div>
  <h2>Points nécessitant des travaux ou un budget</h2>${R.travaux.length ? `<table><thead><tr><th>Réf.</th><th>Signalement</th><th>Lieu</th><th>Urgence</th><th>Depuis</th><th>Travaux nécessaires</th></tr></thead><tbody>${R.travaux.map(t => `<tr data-r="${esc(t.ref)}"><td class="ref">${esc(t.ref)}</td><td>${esc(t.sub)}</td><td>${esc(lieu(t))}</td><td>${prio(t.urg)}</td><td>${dur(R.now - t.createdAt)}</td><td>${esc(t.solution || "—")}</td></tr>`).join("")}</tbody></table>` : '<p class="small mut">Aucun signalement en « Travaux à programmer ».</p>'}
  <h2>Signalements encore ouverts</h2><p>${R.open.length} signalement(s) ouvert(s), dont ${R.open.filter(t => t.urg <= 2).length} critique(s) ou urgent(s).</p>`;
}
function synthese() {
  const R = reportData(), cats = countBy(R.cr, t => CAT[t.cat]?.nom).slice(0, 5).map(([l, v]) => `${l} (${v})`).join(", ");
  return `Bilan Talos des interventions de l'Hôtel de Ville du ${fmtD(R.a)} au ${fmtD(R.b)}\n\n• ${R.cr.length} signalements reçus, ${R.rs.length} résolus.\n` +
    
    (cats ? `• Principaux sujets : ${cats}.\n` : "") + `• ${R.crit.length} situation(s) critique(s) signalée(s).\n` +
    `• ${R.travaux.length} point(s) nécessitent des travaux ou un budget${R.travaux.length ? " : " + R.travaux.slice(0, 6).map(t => `${t.sub} (${t.niveau}${t.porte ? ", porte " + t.porte : ""})`).join(" ; ") : ""}.\n` +
    `• ${R.open.length} signalement(s) restent ouverts.`;
}
async function offer(filename, data, what) {
  if (S.dl) { try { await S.dl.save({ filename, data }); return; } catch (e) { if (e?.name === "AbortError" || /cancel|declin/i.test(e?.code || e?.message || "")) return; } }
  const u = URL.createObjectURL(new Blob([data], { type: /\.csv$/.test(filename) ? "text/csv;charset=utf-8" : "text/html;charset=utf-8" })), l = document.createElement("a"); l.href = u; l.download = filename; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); toast(what + " téléchargé");
}
const dataURL = src => fetch(src).then(r => r.blob()).then(b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); })).catch(() => "");
async function downloadReport() {
  const css = [...document.querySelectorAll("style")].map(s => s.textContent).join("\n"), logo = await dataURL("logo.png");
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Talos · Bilan des interventions HDV</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.19.0/dist/tabler-icons.min.css"><style>${css}\n:root{color-scheme:light}body{background:#fff;padding:24px;max-width:1100px;margin:auto}</style></head><body><div class="rep">${$("rep").innerHTML.replaceAll('src="logo.png"', `src="${logo}"`).replaceAll('src="talos-logo.svg"', `src="${await dataURL("talos-logo.svg")}"`)}</div></body></html>`;
  const d = new Date(); await offer(`bilan-interventions-hdv-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.html`, html, "Rapport");
}
const POSTERS = { sig: ["qr-signalement.png", "Talos · Affiche QR code signalements", "Un problème dans le bâtiment&nbsp;? <b>Signalez-le</b>", "Panne, objet cassé, matériel manquant, souci de propreté ou de sécurité : scannez le QR code avec l'appareil photo de votre téléphone.", "affiche-qr-signalement-hdv.html"],
  dem: ["qr-demandes.png", "Talos · Affiche QR code prêt de matériel et salles", "Besoin de matériel ou d'une salle&nbsp;? <b>Demandez-le</b>", "Prêt de matériel (ordinateur, vidéoprojecteur, rallonge, tables…) ou réservation d'une salle : scannez le QR code. Votre demande est confirmée après validation par la Régie.", "affiche-qr-pret-salle-hdv.html"] };
async function downloadPoster(kind) {
  const P = POSTERS[kind] || POSTERS.sig;
  const [logo, qr, tl] = await Promise.all([dataURL("logo.png"), dataURL(P[0]), dataURL("talos-logo.svg")]);
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${P[1]}</title><style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Lato,Arial,sans-serif;color:#0b2540}.p{width:210mm;height:297mm;padding:18mm 16mm;display:flex;flex-direction:column;align-items:center;text-align:center;border-top:14mm solid #0F70B7;position:relative;overflow:hidden}.p::after{content:"";position:absolute;left:0;right:0;bottom:0;height:5mm;background:#E30613}img.l{height:26mm}h1{font-size:40pt;font-weight:900;margin:12mm 0 4mm;line-height:1.05}h1 b{color:#E30613}p{font-size:17pt;margin:0 0 8mm;max-width:160mm}img.q{margin-bottom:8mm;height:104mm;width:auto}.urg{margin-top:auto;margin-bottom:auto;font-size:17pt;font-weight:900;color:#0b2540;border:1.8mm solid #E30613;border-radius:5mm;padding:4mm 8mm;white-space:nowrap}.urg b{color:#E30613;font-size:24pt}</style></head><body><div class="p"><img class="l" src="${logo}" alt="Ville de Clichy-la-Garenne"><img src="${tl}" alt="Talos" style="height:13mm;margin-top:6mm"><h1>${P[2]}</h1><p>${P[3]}</p><img class="q" src="${qr}" alt="QR code"><div class="urg">Pour toute urgence, composez le <b>18</b> ou le <b>112</b></div></div></body></html>`;
  await offer(P[4], html, "Affiche");
}
function csv(list) {
  const cols = [["Référence", t => t.ref], ["Reçu le", t => fmtDT(t.createdAt)], ["Origine", t => SRC[t.source]?.[1]], ["Demandeur", t => t.nom], ["Service", t => t.service], ["Contact", t => t.tel], ["Niveau", t => t.niveau], ["Lieu", t => t.lieu], ["Porte", t => t.porte], ["Précision", t => t.prec], ["Catégorie", t => CAT[t.cat]?.nom], ["Signalement", t => t.sub], ["Urgence", t => URG[t.urg]?.nom], ["Statut", t => STA[t.statut]?.nom], ["Intervenant", t => t.assign], ["Prestataire", t => t.presta], ["Description", t => t.desc], ["Solution", t => t.solution], ["Résolu le", t => t.resolvedAt ? fmtDT(t.resolvedAt) : ""], ["Coût (€)", t => t.cout ?? ""]];
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "\ufeff" + [cols.map(c => q(c[0])).join(";"), ...list.map(t => cols.map(c => q(c[1](t))).join(";"))].join("\r\n");
}
function renderQR() { $("q-link").textContent = FORM_URL; $("q-open").href = FORM_URL; $("q-sync").hidden = !S.mcp; $("q2-link").textContent = FORM2_URL; $("q2-open").href = FORM2_URL; }
function renderCat() {
  $("c-note").textContent = `${CATALOGUE.length} catégories, ${CATALOGUE.reduce((s, c) => s + c.items.length, 0)} types de problèmes. L'urgence indiquée est proposée à la saisie et peut être changée.`;
  $("cat").innerHTML = CATALOGUE.map(c => `<div class="card"><div class="card-h">${catIcon(c.id)}<div><h2>${esc(c.nom)}</h2><div class="small mut">Traité par : ${esc(c.pole)}</div></div></div><div class="card-b"><ul>${c.items.map(i => `<li><span>${esc(i[0])}</span>${prio(i[1])}</li>`).join("")}</ul></div></div>`).join("");
}
function renderReg() {
  if (document.activeElement?.closest?.("#v-reglages")) return;
  $("g-me").value = me(); $("g-me-acct").textContent = S.acct ? "Vous utilisez le lien de " + S.acct + ". C'est ce nom qui signe tout ce que vous modifiez." : "Le nom de votre compte n'a pas pu être lu : indiquez-le ci-dessous.";
  $("g-equipe").value = S.cfg.equipe.map(n => { const m = mem(n); return [n, m.role, m.mail].filter(Boolean).length > 1 ? [n, m.role || "", m.mail || ""].join(" ; ").replace(/( ; )+$/, "") : n; }).join("\n"); $("g-services").value = S.cfg.services.join("\n");
  $("g-sla").innerHTML = URG.slice(1).map(u => `<div style="display:grid;grid-template-columns:140px minmax(0,1fr);gap:10px;align-items:center;margin-bottom:8px"><span>${prio(u.n)}</span><input id="g-sla${u.n}" type="number" min="1" value="${slaH(u.n)}" aria-label="Délai ${u.nom} en heures"></div>`).join("");
  const a = all();
  $("g-stat").textContent = `${a.length} signalement(s) enregistré(s), dont ${a.filter(t => OPEN.has(t.statut)).length} ouvert(s) et ${a.filter(t => t.source === "qr").length} reçu(s) par QR code.${S.local ? " Mode hors connexion : données sur cet appareil seulement." : ""}`;
}
async function saveCfg() {
  const lines = id => $(id).value.split("\n").map(s => s.trim()).filter(Boolean);
  const ml = lines("g-equipe").map(l => l.split(/\s*;\s*/)), cfg = { annuaire: S.cfg.annuaire || [], equipe: ml.map(p => p[0]).filter(Boolean), membres: Object.fromEntries(ml.filter(p => p[0]).map(p => [p[0], { role: p[1] || "", mail: /@/.test(p[2] || "") ? p[2] : "" }])), services: lines("g-services"), sla: Object.fromEntries([1, 2, 3, 4].map(n => [n, Math.max(1, +$("g-sla" + n).value || URG[n].h)])) };
  if (!cfg.services.length) cfg.services = SERVICES.slice();
  try { if (S.local) LS.set("hdv-sig-cfg", cfg); else await S.db.doc("config/main").set(cfg); S.cfg = cfg; fillServices(); $("g-save").blur(); toast("Réglages enregistrés"); render(); }
  catch (e) { toast("Réglages non enregistrés : " + (e?.message || e?.code || "droits insuffisants"), "alert-triangle"); }
}
const hot = window.claude?.hot;
const FIELDS = ["f-q", "f-sub", "f-lieu", "f-porte", "f-prec", "f-desc", "f-nom", "f-service", "f-tel", "f-as"];
function snap() { hot?.snapshot?.(() => ({ F: { ...F }, v: Object.fromEntries(FIELDS.map(id => [id, $(id).value])) })); }
function bind() {
  addEventListener("hashchange", route);
  document.addEventListener("click", e => { // dans une autre application : c'est elle qui ouvre la bonne page
    const g = e.target.closest("[data-go]"); if (!g || !inp) return;
    e.preventDefault(); e.stopPropagation(); emb?.emit?.({ app: "talos", go: g.dataset.go, ref: g.dataset.ref || "" });
  }, true);
  document.addEventListener("click", e => {
    const b = e.target.closest("button,[data-r]"); if (!b || b.closest("dialog")) return;
    if (b.dataset.r) return openTicket(b.dataset.r);
    if (b.dataset.pg) { S.page = +b.dataset.pg; renderWall(); rot(); return; }
    if (b.dataset.prRet) return pretReturn(b.dataset.prRet);
    if (b.dataset.prDel) return confirmBtn(b, () => { const p = S.p.get(b.dataset.prDel); if (p) store("pret", S.p, "hdv-pret", p, true).then(() => toast("Prêt supprimé", "trash", () => store("pret", S.p, "hdv-pret", p).then(() => toast("Prêt rétabli"), () => {})), () => {}); });
    if (b.dataset.matDel) return confirmBtn(b, () => matDel(b.dataset.matDel));
    if (b.dataset.matEdit) return mtOpen(b.dataset.matEdit);
    if (b.dataset.prEdit) return prOpen(b.dataset.prEdit);
    if (b.id === "x-add") return txOpen();
    if (b.dataset.txEdit) return txOpen(b.dataset.txEdit);
    if (b.dataset.txDone) return confirmBtn(b, () => txStatut(b.dataset.txDone, "resolu"));
    if (b.dataset.txOpen) return txStatut(b.dataset.txOpen, "travaux");
    if (b.dataset.txDel) return confirmBtn(b, () => txDelete(b.dataset.txDel));
    if (b.dataset.agOpen) return agOpen(b.dataset.agOpen);
    if (b.dataset.agNew != null) return agOpen(null, { type: b.dataset.agNew || "rdv", ...(b.dataset.agDate ? { d: b.dataset.agDate } : {}) });
    if (b.dataset.agF) { S.agHide.has(b.dataset.agF) ? S.agHide.delete(b.dataset.agF) : S.agHide.add(b.dataset.agF); return renderAgenda(); }
    if (b.dataset.agMode) { S.agMode = b.dataset.agMode; $("ag-q").value = ""; return renderAgenda(); }
    if (b.dataset.agWeek) { S.agRef = b.dataset.agWeek; S.agMode = "liste"; return renderAgenda(); }
    if (b.id === "ag-prev" || b.id === "ag-next") { const k = b.id === "ag-prev" ? -1 : 1, d = dISO(S.agRef); if (S.agMode === "mois") d.setMonth(d.getMonth() + k, 1); else d.setDate(d.getDate() + 7 * k); S.agRef = isoDay(d); return renderAgenda(); }
    if (b.id === "ag-today") { S.agRef = today(); return renderAgenda(); }
    if (b.dataset.dtab) { S.dtab = b.dataset.dtab; return renderValider(); }
    if (b.dataset.dmOk) return demAccept(b.dataset.dmOk);
    if (b.dataset.dmNo) { const c = b.closest(".dm"); c.querySelector(".dm-r").hidden = false; c.querySelector(".dm-r input").focus(); return; }
    if (b.dataset.dmNox) { b.closest(".dm-r").hidden = true; return; }
    if (b.dataset.dmNoc) return demRefuse(b.dataset.dmNoc);
    if (b.dataset.dmBack) { const x = S.dm.get(b.dataset.dmBack); if (x) demStore({ ...x, statut: "nouvelle", motif: "", by: "", decidedAt: 0 }).then(() => toast("Demande remise à valider"), () => {}); return; }
    if (b.dataset.dmDel) return confirmBtn(b, () => { const x = S.dm.get(b.dataset.dmDel); if (x) demStore({ ...x, statut: "supprimee", by: me(), decidedAt: Date.now() }).then(() => toast("Demande retirée de la liste"), () => {}); });
    if (b.id === "pr-dem-x") { S.prDem = null; drawPrDem(); $("pr-form").reset(); $("pr-sortie").value = today(); pretForm(false); return; }
    if (b.dataset.ptab) { S.ptab = b.dataset.ptab; return renderMat(); }
    if (b.id === "ag-past") { S.agPast = !S.agPast; return renderAgenda(); }
    if (b.dataset.cal) { S.calOff = (S.calOff || 0) + +b.dataset.cal; return renderDash(); }
    if (b.id === "x-dl") return downloadTravaux();
    if (b.dataset.i) return pick(b.dataset.c, b.dataset.i);
    if (b.dataset.cat) { F.cat = F.cat === b.dataset.cat ? "" : b.dataset.cat; F.item = ""; drawForm(); snap(); if (F.cat) $("f-type").focus(); return; }
    if (b.dataset.n && b.closest("#f-niv")) { F.niv = F.niv === b.dataset.n ? "" : b.dataset.n; drawForm(); snap(); return; }
    if (b.dataset.u && b.closest("#f-urg")) { F.urg = +b.dataset.u; F.urgSet = true; drawForm(); snap(); return; }
    if (b.dataset.s && b.closest("#f-src")) { F.src = b.dataset.s; drawForm(); snap(); return; }
    if (b.dataset.tab) { S.tab = b.dataset.tab; renderList(); }
  });
  $("f-q").addEventListener("input", () => { drawHits(); snap(); });
  $("f-q").addEventListener("keydown", e => { if (e.key === "Enter") { const h = $("f-hits").querySelector("[data-i]"); if (h) { e.preventDefault(); pick(h.dataset.c, h.dataset.i); } } else if (e.key === "Escape") { $("f-q").value = ""; drawHits(); } });
  $("f-type").addEventListener("input", () => { const v = $("f-type").value; if (v && v !== "__autre") pick(F.cat, v); else { F.item = v; if (v === "__autre") { $("f-sub").value = ""; $("f-sub").focus(); } drawSummary(); snap(); } });
  $("v-saisie").addEventListener("input", () => { drawSummary(); snap(); });
  $("f-save").addEventListener("click", () => submitForm(false));
  $("f-save2").addEventListener("click", () => submitForm(true));
  $("f-reset").addEventListener("click", resetForm);
  for (const id of ["s-q", "s-urg", "s-cat", "s-niv", "s-ass", "s-src", "s-tri"]) $(id).addEventListener("input", renderList);
  $("g-q").addEventListener("input", () => { $("s-q").value = $("g-q").value; S.tab = "tous"; if (location.hash !== "#demandes") location.hash = "demandes"; else renderList(); });
  $("v-equipe").addEventListener("submit", e => { const f = e.target.closest("form[data-as]"); if (!f) return; e.preventDefault(); const n = cleanName(f.querySelector("input").value); if (!n) return toast("Tapez ou choisissez un nom", "alert-triangle"); quickAssign(f.dataset.as, n); });
  $("v-equipe").addEventListener("change", e => { const i = e.target.closest("form[data-as] input"); if (i && agentNames().includes(i.value)) quickAssign(i.form.dataset.as, i.value); });
  $("v-equipe").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || b.tagName !== "BUTTON") return;
    if (b.dataset.r) return openTicket(b.dataset.r);
    if (b.type === "submit") return;
    if (b.dataset.sheet) return sheet(b.dataset.sheet);
    if (b.dataset.mail) return mailTasks(b.dataset.mail);
    if (b.dataset.see) { S.tab = "ouverts"; $("s-ass").value = b.dataset.see; location.hash = "demandes"; }
  });
  $("s-sync").addEventListener("click", () => syncQR(true)); $("q-sync").addEventListener("click", () => syncQR(true));
  $("dlg").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (e.target === $("dlg") || b?.id === "d-x") return $("dlg").close();
    if (!b) return;
    if (b.id === "d-save") return saveT();
    if (b.id === "d-mail") { const t = S.t.get(cur); if (t) mailOne(t); return; }
    if (b.id === "d-del") { $("d-bar").hidden = true; $("d-delbar").hidden = false; return $("d-del-no").focus(); }
    if (b.id === "d-del-no") { $("d-delbar").hidden = true; $("d-bar").hidden = false; return; }
    if (b.id === "d-del-ok") return delT(true);
    if (b.id === "d-restore") return delT(false);
    if (b.id === "d-purge") { if (b.dataset.sure) return purgeT(); b.dataset.sure = 1; b.innerHTML = '<i class="ti ti-alert-triangle"></i>Confirmer : effacer pour de bon'; b.className = "btn danger"; return; }
    if (b.dataset.q) return saveT(b.dataset.q);
    if (b.id === "d-note") return saveT(null, true);
  });
  $("dlg").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "d-com") { e.preventDefault(); saveT(null, true); } });
  $("dlg").addEventListener("close", () => cur = null);
  $("m-fs").addEventListener("click", () => { const w = $("mur"); (document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen?.())?.catch?.(() => toast("Plein écran refusé par le navigateur", "alert-triangle")); });
  document.addEventListener("fullscreenchange", () => setTimeout(renderMur, 150));
  for (const id of ["r-per", "r-du", "r-au"]) $(id).addEventListener("input", renderRapport);
  $("rep").addEventListener("click", e => { const r = e.target.closest("[data-r]"); if (r) openTicket(r.dataset.r); });
  $("r-dl").addEventListener("click", downloadReport);
  $("r-copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(synthese()); toast("Synthèse copiée"); } catch { toast("Copie refusée par le navigateur", "alert-triangle"); } });
  $("s-csv").addEventListener("click", () => offer("signalements-hdv.csv", csv(filtered()), "Export"));
  $("g-all").addEventListener("click", () => offer("tous-signalements-hdv.csv", csv(all().sort((a, b) => a.createdAt - b.createdAt)), "Export"));
  $("g-save").addEventListener("click", saveCfg);
  $("g-me-save").addEventListener("click", () => { LS.set("hdv-sig-nom", $("g-me").value.trim()); toast("Nom enregistré sur cet appareil"); render(); });
  $("q-copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(FORM_URL); toast("Lien copié"); } catch { toast("Copie refusée par le navigateur", "alert-triangle"); } });
  $("q-poster").addEventListener("click", () => downloadPoster("sig")); $("q2-poster").addEventListener("click", () => downloadPoster("dem"));
  addEventListener("resize", () => S.view === "mur" && renderMur());
  addEventListener("claude:export", e => S.ok && e.detail?.setRows?.("#s-list", filtered().map(t => ({ "Réf.": t.ref, Signalement: t.sub, Lieu: lieu(t), Urgence: URG[t.urg]?.nom, Statut: STA[t.statut]?.nom, Demandeur: [t.nom, t.service].filter(Boolean).join(" · "), Origine: SRC[t.source]?.[1], Intervenant: t.assign, Solution: t.solution }))));
}
const MAT_CATS = ["Informatique", "Audiovisuel et sonorisation", "Électricité", "Outillage", "Manutention", "Mobilier et évènementiel", "Communication et sécurité", "Divers"];
const MAT_ICO = { "Informatique": "device-laptop", "Audiovisuel et sonorisation": "device-projector", "Électricité": "plug", "Outillage": "tool", "Manutention": "truck-loading", "Mobilier et évènementiel": "armchair", "Communication et sécurité": "radio", "Divers": "package" };
S.m = new Map(); S.p = new Map(); S.a = new Map(); S.agMeta = {}; S.ptab = "cours"; S.page = 1;
const today = () => isoDay(new Date());
const pretOpen = p => !p.retour;
const pretLate = p => pretOpen(p) && p.retourPrevu && p.retourPrevu < today();
const outQty = id => [...S.p.values()].filter(p => pretOpen(p) && p.mat === id).reduce((s, p) => s + (+p.qte || 1), 0);
const outBy = id => [...S.p.values()].filter(p => pretOpen(p) && p.mat === id);
const uid = p => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const matSort = (a, b) => (MAT_CATS.indexOf(a.cat) + 1 || 99) - (MAT_CATS.indexOf(b.cat) + 1 || 99) || a.nom.localeCompare(b.nom, "fr");
async function store(col, map, key, obj, del) {
  const prev = map.get(obj.id);
  if (del) map.delete(obj.id); else map.set(obj.id, obj);
  if (S.local) { LS.set(key, Object.fromEntries(map)); render(); return; }
  try { if (del) await S.db.doc(col + "/" + obj.id).delete(); else await S.db.doc(col + "/" + obj.id).set(obj); render(); }
  catch (e) { prev ? map.set(obj.id, prev) : map.delete(obj.id); render(); toast("Enregistrement impossible (" + (e?.code || "erreur") + ")", "alert-triangle"); throw e; }
}
function confirmBtn(b, fn) {
  if (b.dataset.armed) { delete b.dataset.armed; fn(); return; }
  const o = b.innerHTML; b.dataset.armed = 1; b.classList.add("armed"); b.innerHTML = '<i class="ti ti-alert-triangle"></i>Confirmer ?';
  setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.classList.remove("armed"); b.innerHTML = o; } }, 3500);
}
const pretPill = p => !pretOpen(p) ? `<span class="pill p-ok">Rendu le ${esc(fmtISO(p.retour))}</span>` : pretLate(p) ? `<span class="pill p-late">En retard</span>` : `<span class="pill p-out">En prêt</span>`;
function renderMat() {
  const ps = [...S.p.values()], open = ps.filter(pretOpen), late = open.filter(pretLate), td = today(), ms = [...S.m.values()].sort(matSort);
  const wk = isoDay(new Date(Date.now() - 7 * 864e5));
  const k = [["package-export", open.length, "Prêts en cours", "k3"], ["alert-triangle", late.length, "En retard", "k1"], ["calendar-due", open.filter(p => p.retourPrevu === td).length, "Retours prévus aujourd'hui", "k2"], ["arrow-back-up", ps.filter(p => p.retour && p.retour >= wk).length, "Rendus sur 7 jours", "k5"]];
  $("p-kpi").innerHTML = k.map(([i, v, l, c]) => `<div class="kpi ${c}"><span class="ic"><i class="ti ti-${i}"></i></span><b>${v}</b><span>${l}</span></div>`).join("");
  const sel = $("pr-mat"), keep = sel.value, cats = [...new Set(ms.map(m => m.cat || "Divers"))];
  sel.innerHTML = `<option value="">Choisir le matériel…</option>` + cats.map(c => `<optgroup label="${esc(c)}">${ms.filter(m => (m.cat || "Divers") === c).map(m => { const o = outBy(m.id).length; return `<option value="${esc(m.id)}">${esc(m.nom)}${o ? " · déjà en prêt" : ""}</option>`; }).join("")}</optgroup>`).join("");
  if (keep && S.m.get(keep)) sel.value = keep;
  if (!$("pr-sortie").value) $("pr-sortie").value = td;
  showDispo();
  const tabs = [["cours", "En cours", pretOpen], ["retard", "En retard", pretLate], ["rendus", "Rendus", p => !pretOpen(p)], ["tous", "Tous", () => true]];
  $("pr-tabs").innerHTML = tabs.map(([id, n, f]) => `<button type="button" data-ptab="${id}" aria-pressed="${S.ptab === id}">${n}<em>${ps.filter(f).length}</em></button>`).join("");
  const f0 = tabs.find(t => t[0] === S.ptab)[2], q = norm($("pr-q").value || ""), f = p => f0(p) && (!q || norm([p.nom, p.emp, p.service, p.usage, p.notes].join(" ")).includes(q));
  const l = ps.filter(f).sort((a, b) => pretOpen(a) === pretOpen(b) ? (pretOpen(a) ? (a.retourPrevu || "9").localeCompare(b.retourPrevu || "9") : (b.retour || "").localeCompare(a.retour || "")) : pretOpen(a) ? -1 : 1);
  $("pr-list").innerHTML = l.map(p => { const m = S.m.get(p.mat); return `<tr><td><div class="cell-t"><span class="ci" style="background:var(--brand-l);color:var(--brand)"><i class="ti ti-${MAT_ICO[m?.cat] || "package"}"></i></span><div><div class="tt">${esc(p.nom)}${p.qte > 1 ? ` <span class="mut">×${p.qte}</span>` : ""}</div><div class="tm">${esc(p.usage || m?.cat || "")}${p.notes ? " · " + esc(p.notes) : ""}</div></div></div></td><td><div class="tt">${esc(p.emp)}</div><div class="tm">${esc([p.service, p.by && "prêté par " + p.by, p.rendPar && p.retour && "rendu à " + p.rendPar].filter(Boolean).join(" · "))}</div></td><td>${esc(fmtISO(p.sortie))}</td><td>${p.retourPrevu ? esc(fmtISO(p.retourPrevu)) : '<span class="mut">—</span>'}</td><td>${pretPill(p)}</td><td class="act">${pretOpen(p) ? `<button type="button" class="btn ok sm" data-pr-ret="${esc(p.id)}"><i class="ti ti-arrow-back-up"></i><span>Rendu</span></button>` : ""}<button type="button" class="btn sec sm" data-pr-edit="${esc(p.id)}" aria-label="Modifier ce prêt"><i class="ti ti-pencil"></i></button><button type="button" class="btn ghost-danger sm" data-pr-del="${esc(p.id)}" aria-label="Supprimer ce prêt"><i class="ti ti-trash"></i></button></td></tr>`; }).join("")
    || `<tr><td colspan="6">${empty("package", S.ptab === "cours" ? "Aucun matériel prêté en ce moment." : "Rien dans cette liste.")}</td></tr>`;
  $("mt-cat").innerHTML = MAT_CATS.map(c => `<option>${esc(c)}</option>`).join("");
  $("mt-list").innerHTML = ms.map(m => { const o = outBy(m.id); return `<tr><td><div class="cell-t"><span class="ci" style="background:var(--surface2);color:var(--ink2)"><i class="ti ti-${MAT_ICO[m.cat] || "package"}"></i></span><div class="tt">${esc(m.nom)}</div></div></td><td class="mut">${esc(m.cat || "")}</td><td>${o.length ? `<span class="pill p-out">En prêt · ${esc(o.map(p => p.emp).join(", "))}</span>` : '<span class="mut">—</span>'}</td><td class="act"><button type="button" class="btn sec sm" data-mat-edit="${esc(m.id)}" aria-label="Modifier ${esc(m.nom)}"><i class="ti ti-pencil"></i></button><button type="button" class="btn ghost-danger sm" data-mat-del="${esc(m.id)}" aria-label="Retirer ${esc(m.nom)}"><i class="ti ti-trash"></i></button></td></tr>`; }).join("")
    || `<tr><td colspan="4">${empty("package", "Aucun matériel dans la liste.")}</td></tr>`;
}
function showDispo() { const m = S.m.get($("pr-mat").value), o = m ? outBy(m.id) : []; $("pr-dispo").textContent = o.length ? `Déjà en prêt : ${o.map(p => p.emp + (p.qte > 1 ? " (×" + p.qte + ")" : "")).join(", ")}` : ""; }
async function pretSave(e) {
  e.preventDefault(); const v = id => $(id).value.trim();
  const m = S.m.get(v("pr-mat")); if (!m) return toast("Choisissez le matériel", "alert-triangle");
  const q = Math.max(1, Math.round(+v("pr-qte") || 1));
  const emp = cleanName(v("pr-emp")); if (!emp) return toast("Indiquez qui emprunte", "alert-triangle");
  if (v("pr-ret") && v("pr-ret") < (v("pr-sortie") || today())) return toast("La date de retour est avant la sortie", "alert-triangle");
  const p = { id: uid("p"), mat: m.id, nom: m.nom, qte: q, emp, service: v("pr-svc"), usage: v("pr-usage"), sortie: v("pr-sortie") || today(), retourPrevu: v("pr-ret"), retour: "", notes: v("pr-notes"), by: me(), createdAt: Date.now() };
  const dm = S.prDem ? S.dm.get(S.prDem) : null; if (dm) p.dem = dm.id;
  try { await store("pret", S.p, "hdv-pret", p); const keep = dm ? [v("pr-emp"), v("pr-svc"), v("pr-usage"), v("pr-sortie"), v("pr-ret")] : null; $("pr-form").reset(); $("pr-sortie").value = today();
    if (dm) { await demStore({ ...dm, statut: "acceptee", pretIds: [...(dm.pretIds || []), p.id], by: me(), decidedAt: Date.now() }); ["pr-emp", "pr-svc", "pr-usage", "pr-sortie", "pr-ret"].forEach((id, i) => $(id).value = keep[i]); drawPrDem(); } else pretForm(false);
    toast(`Prêt enregistré : ${m.nom}${dm ? " (demande acceptée)" : ""}`); } catch {}
}
async function pretReturn(id) { const p = S.p.get(id); if (!p) return; try { await store("pret", S.p, "hdv-pret", { ...p, retour: today(), rendPar: me() }); toast(`Retour enregistré : ${p.nom}`, "circle-check", () => store("pret", S.p, "hdv-pret", p).then(() => toast("Retour annulé : le prêt est de nouveau en cours"), () => {})); } catch {} }
async function matAdd(e) {
  e.preventDefault(); const nom = cleanName($("mt-nom").value); if (!nom) return toast("Indiquez le nom du matériel", "alert-triangle");
  if ([...S.m.values()].some(m => norm(m.nom) === norm(nom))) return toast("Ce matériel est déjà dans la liste", "alert-triangle");
  try { await store("mat", S.m, "hdv-mat", { id: uid("m"), nom, cat: $("mt-cat").value, createdAt: Date.now() }); $("mt-nom").value = ""; toast(`${nom} ajouté à la liste`); } catch {}
}
async function matDel(id) { const m = S.m.get(id); if (!m) return; if (outQty(id)) return toast(`${m.nom} est en prêt : enregistrez d'abord son retour`, "alert-triangle"); try { await store("mat", S.m, "hdv-mat", m, true); toast(`${m.nom} retiré de la liste`, "trash", () => store("mat", S.m, "hdv-mat", m).then(() => toast(`${m.nom} remis dans la liste`), () => {})); } catch {} }
const AGT = { rdv: ["Rendez-vous", "calendar-user", "#334155", 0], salle: ["Réservation", "door", "#52606f", 1], reunion: ["Réunion", "users", "#1a5fa6", 1], mariage: ["Mariage", "heart", "#b3246f", 1], ceremonie: ["Cérémonie", "confetti", "#6d3fa9", 1], evenement: ["Évènement", "star", "#0c7560", 1], conge: ["Congé", "beach", "#0e7490", 0], autre: ["Autre", "dots", "#52606f", 0] };
const AG_PH = { rdv: "Ex. Rendez-vous avec l'entreprise S3M", salle: "Ex. Réunion du service urbanisme", reunion: "Ex. Réunion de service, comité de pilotage…", mariage: "Ex. Mariage de M. … et de Mme …", ceremonie: "Ex. Cérémonie des vœux, réception…", evenement: "Ex. Exposition, Noël des enfants…", conge: "Prénom et nom", autre: "Intitulé" };
const SALLES = ["Salle des mariages", "Salle d'attente des mariages", "Salle du conseil", "Salle des commissions", "Salle de réunion", "Salle maquette", "Salon d'honneur", "Salons de l'Hôtel de Ville", "Accueil"];
const agAll = () => [...S.a.values()].filter(e => e && e.d && e.t);
const agLong = e => !!(e.df && e.df !== e.d);
const agType = e => AGT[e.type] ? e.type : /^mariage/i.test(e.t || "") ? "mariage" : "rdv";
const agPlace = e => e.salle || e.lieu || "";
const agTime = e => e.h ? (e.hf ? `${e.h} – ${e.hf}` : e.h) : agLong(e) ? "Plusieurs jours" : "Journée";
const agSort = (a, b) => (a.d + (a.h || "00")).localeCompare(b.d + (b.h || "00"));
const agOn = (e, s) => e.d <= s && (e.df || e.d) >= s;
const dayLabel = s => { const t = today(), tm = isoDay(new Date(Date.now() + 864e5)); return dISO(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + (s === t ? " · aujourd'hui" : s === tm ? " · demain" : ""); };
const addDays = (s, n) => { const d = dISO(s); d.setDate(d.getDate() + n); return isoDay(d); };
const monday = s => { const d = dISO(s), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return isoDay(d); };
const toMin = h => /^\d{1,2}:\d{2}/.test(h || "") ? +h.split(":")[0] * 60 + +h.split(":")[1].slice(0, 2) : null;
function agOverlap(a, b) {
  if ((a.df || a.d) < b.d || (b.df || b.d) < a.d) return false;
  const a1 = toMin(a.h), b1 = toMin(b.h); if (a1 == null || b1 == null) return true;
  const a2 = toMin(a.hf) ?? a1 + 60, b2 = toMin(b.hf) ?? b1 + 60; return a1 < b2 && b1 < a2;
}
function agConflicts(o, ignore) {
  const p = norm(agPlace(o)); if (!p || !o.d) return [];
  const ext = (S.accExt || []).map(e => ({ ...e, salle: e.s, ext: true }));
  return [...agAll(), ...ext].filter(e => e.id !== ignore && norm(agPlace(e)) === p && agOverlap(o, e));
}
S.agMode = S.agMode || "liste"; S.agRef = S.agRef || today(); S.agHide = S.agHide || new Set(); S.accExt = S.accExt || [];
S.reg = []; S.regCfg = {};
const regQ = t => { if (!t) return ""; const d = new Date(t), j = isoDay(d); return `${j === today() ? "" : fmtISO(j) + " à "}${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const regObj = x => x.objet ? (x.objet === "cle" ? "Clé" : "Badge") + (x.num ? " " + x.num : "") : "", regDu = x => x.objet && !x.rendu, regOuvert = x => !x.dep || regDu(x);
const regRetard = () => S.reg.filter(x => regDu(x) && (x.dep || isoDay(new Date(x.a)) < today()));
function renderRegistre() {
  const L = S.reg.slice().sort((a, b) => b.a - a.a), o = L.filter(regOuvert), q = norm($("rg-q").value.trim()), h = L.filter(x => !regOuvert(x) && (!q || norm([x.ent, x.nom, x.motif, x.lieu, regObj(x), x.by].join(" ")).includes(q)));
  const quoi = x => esc([x.motif, x.lieu].filter(Boolean).join(" · ")), sup = x => `<button type="button" class="btn ghost sm" data-rg-sup="${esc(x.id)}" aria-label="Supprimer la ligne ${esc(x.ent)}"><i class="ti ti-trash"></i></button>`;
  $("rg-cours").innerHTML = `<div class="card"><div class="card-h"><i class="ti ti-building" style="color:var(--brand)"></i><h2>Sur place ou badge à rendre</h2></div><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Arrivée</th><th>Entreprise</th><th>Motif et lieu</th><th>Badge ou clé</th><th></th></tr></thead><tbody>${o.map(x => `<tr><td>${esc(regQ(x.a))}<div class="small mut">${x.dep ? "parti " + esc(regQ(x.dep)) : "sur place"}</div></td><td><b>${esc(x.ent)}</b><div class="small mut">${esc(x.nom)}</div></td><td>${quoi(x)}</td><td>${regDu(x) ? `<b${x.dep ? ' style="color:var(--p1)"' : ""}>${esc(regObj(x))}</b><div class="small mut">pas encore rendu</div>` : esc(regObj(x))}</td><td style="white-space:nowrap;text-align:right">${x.dep ? "" : `<button type="button" class="btn sec sm" data-rg-dep="${esc(x.id)}">Noter le départ</button> `}${regDu(x) ? `<button type="button" class="btn sec sm" data-rg-ren="${esc(x.id)}">${x.objet === "cle" ? "Clé rendue" : "Badge rendu"}</button> ` : ""}${sup(x)}</td></tr>`).join("") || '<tr><td colspan="5" class="mut">Aucune entreprise sur place, aucun badge à rendre.</td></tr>'}</tbody></table></div></div>`;
  $("rg-h").innerHTML = h.slice(0, 300).map(x => `<tr><td>${esc(regQ(x.a))}<div class="small mut">noté par ${esc(x.by)}</div></td><td>${esc(regQ(x.dep))}</td><td><b>${esc(x.ent)}</b><div class="small mut">${esc(x.nom)}</div></td><td>${quoi(x)}</td><td>${esc(regObj(x))}${x.rendu ? `<div class="small mut">rendu ${esc(regQ(x.rendu))}</div>` : ""}</td><td>${sup(x)}</td></tr>`).join("") || `<tr><td colspan="6" class="mut">${q ? "Aucun passage trouvé." : "Aucun passage terminé."}</td></tr>`;
  $("rg-duree").hidden = window.TALOS_MOI?.role !== "admin"; if (document.activeElement !== $("rg-j")) $("rg-j").value = S.regCfg.jours ? String(S.regCfg.jours) : "";
}
const regFait = (quoi, i, x, dit) => TALOS.ecrit("registre", { quoi, i, ...x }).then(() => toast(dit), e => toast("Non enregistré : " + e.message, "alert-triangle"));
$("v-registre").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.rgDep) regFait("depart", d.rgDep, {}, "Départ noté"); else if (d.rgRen) regFait("rendu", d.rgRen, {}, "Retour noté"); else if (d.rgSup) confirmBtn(b, () => regFait("supprimer", d.rgSup, {}, "Ligne supprimée"));
  else if (b.id === "rg-dl") {
    const c = v => { v = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`; }, dt = t => t ? new Date(t).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "";
    offer(`registre-entreprises-${today()}.csv`, "\ufeff" + [["Arrivée", "Départ", "Entreprise", "Personne", "Motif", "Lieu", "Badge ou clé", "Rendu", "Noté par"], ...S.reg.slice().sort((a, b) => b.a - a.a).map(x => [dt(x.a), dt(x.dep), x.ent, x.nom, x.motif, x.lieu, regObj(x), dt(x.rendu), x.by])].map(l => l.map(c).join(";")).join("\r\n"), "Registre");
  }
});
$("rg-q").addEventListener("input", renderRegistre);
$("rg-j").addEventListener("change", async () => { const j = +$("rg-j").value; try { await S.db.doc("config/registre").set(j ? { jours: j } : {}); $("rg-j-m").textContent = "Enregistré."; } catch (e) { $("rg-j-m").textContent = "Non enregistré : " + e.message; } });
const hAff = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ""); return m ? +m[1] + "h" + (m[2] === "00" ? "" : m[2]) : ""; };
const jourLong = s => dISO(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/ 1 /, " 1er ");
const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
const agTrx = () => all().filter(t => isTrx(t) && t.datePrevue && OPEN.has(t.statut)).map(t => ({ id: t.ref, trx: true, type: "travaux", t: t.sub, d: t.datePrevue, df: t.dateFin && t.dateFin > t.datePrevue ? t.dateFin : t.datePrevue, lieu: placeOf(t), qui: t.presta || "", h: t.h || "", hf: t.hf || "" }));
const natOf = e => e.trx ? "travaux" : agType(e);
const NATS = { ...Object.fromEntries(Object.entries(AGT).map(([k, v]) => [k, v[0]])), travaux: "Travaux" };
const titreDe = e => { const m = natOf(e) === "mariage" && e.t.match(/^mariage\s+(?:de\s+|d['’]\s*)?(?=(?:M\.|Mme|Mlle|MM\.|Monsieur|Madame)\s)(.+)$/i); return m ? m[1].replace(/ et de (?=(?:M\.|Mme|Mlle|Monsieur|Madame)\s)/i, " et ") : e.t; };
const puce = e => `<span class="nat n-${natOf(e)}">${esc(NATS[natOf(e)])}</span>`;
S.com = S.com || []; S.agNat = S.agNat || ""; S.agN = S.agN || 12;
const comsDe = id => S.com.filter(c => c.res === "g-" + id).sort((a, b) => a.t - b.t);
const comNonLus = () => S.com.filter(c => !c.vu).sort((a, b) => a.t - b.t);
const comEvt = c => c.res?.startsWith("g-") ? S.a.get(c.res.slice(2)) : null;
const agOuvre = e => e.ext ? "" : e.trx ? `data-tx-edit="${esc(e.id)}"` : `data-ag-open="${esc(e.id)}"`;
const agTri = (a, b) => (estConge(b) - estConge(a)) || ((a.trx && (agLong(a) || !a.h)) - (b.trx && (agLong(b) || !b.h))) || agLong(a) - agLong(b) || (a.h ? 0 : 1) - (b.h ? 0 : 1) || (a.h || "").localeCompare(b.h || "") || a.t.localeCompare(b.t);
const agTout = () => [...agAll().map(e => ({ ...e, trx: false })), ...(S.accExt || []).map(e => ({ ...e, salle: e.s, ext: true, trx: false, type: "salle" })), ...agTrx()];
function agLigne(e, s) {
  const long = agLong(e), n = e.trx || e.ext ? [] : comsDe(e.id), nv = n.some(c => !c.vu);
  const fin = !long ? "" : `${s === e.df ? "dernier jour" : "jusqu'au " + (e.df.slice(0, 7) === s.slice(0, 7) ? +e.df.slice(8) : dISO(e.df).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(/^1 /, "1er "))}`;
  const quand = e.h ? `<b>${hAff(e.h)}</b>${e.hf ? `<small>à ${hAff(e.hf)}</small>` : ""}` : `<small${e.trx ? ' class="mq"' : ""}>${e.trx ? "horaire à préciser" : "journée"}</small>`;
  const ou = e.trx ? [e.lieu, e.qui ? `<b>${esc(e.qui)}</b>` : `<span class="mq">entreprise à préciser</span>`].map((x, i) => i ? x : esc(x)).filter(Boolean).join(" · ") : esc(agPlace(e));
  return `<button type="button" class="jl" ${agOuvre(e)}><span class="jt">${quand}</span>${puce(e)}<span class="jx"><strong>${esc(titreDe(e))}</strong>${ou || fin ? `<span>${[ou, fin].filter(Boolean).join(" · ")}</span>` : ""}</span><span class="jm">${n.length ? `<em class="${nv ? "nv" : ""}"><i class="ti ti-message"></i>${n.length}<span> message${n.length > 1 ? "s" : ""}</span></em>` : ""}${e.trx || e.acc || e.ext ? '<i class="ti ti-eye" title="Visible par l\'accueil"></i>' : ""}</span></button>`;
}
const jourTitre = s => { const td = today(), dem = addDays(td, 1); return s === td ? `<b>Aujourd'hui</b> ${jourLong(s)}` : s === dem ? `<b>Demain</b> ${jourLong(s)}` : `<b>${maj(jourLong(s))}</b>${s.slice(0, 4) !== td.slice(0, 4) && s.slice(5, 7) > "02" ? " " + s.slice(0, 4) : ""}`; };
const deFond = (e, s) => !e.trx && agLong(e) && s > today() && s !== e.d && s !== e.df;
const enCours = l => l.length ? `<p class="fond">Toujours en cours : ${l.map(e => e.ext ? esc(titreDe(e)) : `<button type="button" ${agOuvre(e)}>${esc(titreDe(e))}</button>`).join(" · ")}</p>` : "";
const agJour = (s, l0, vide, l = l0.filter(e => !estConge(e))) => `<section class="jr${s === today() ? " auj" : ""}"><h3><span>${jourTitre(s)}</span><button type="button" data-ag-new="" data-ag-date="${s}" aria-label="Ajouter le ${esc(jourLong(s))}" title="Ajouter ce jour-là"><i class="ti ti-plus"></i></button></h3>${congeLigne(l0.filter(estConge), s)}${l.filter(e => !deFond(e, s)).sort(agTri).map(e => agLigne(e, s)).join("") + enCours(l.filter(e => deFond(e, s))) || (S.agNat === "conge" && S.view === "agenda" ? "" : `<p class="rien">${vide || (l0.length ? "Rien d'autre de prévu." : "Rien de prévu.")}</p>`)}</section>`;
function agJours(L, de, max) {
  const fin = L.reduce((m, e) => (e.df || e.d) > m ? (e.df || e.d) : m, de), r = [];
  for (let s = de, i = 0; s <= fin && r.length <= max && i < 800; s = addDays(s, 1), i++) { const l = L.filter(e => agOn(e, s)); if (l.some(e => !deFond(e, s) || s === de) || s === today()) r.push([s, l]); }
  return r;
}
function agChip(e, mini) {
  return `<button type="button" class="agc${mini ? " mini" : ""}" ${agOuvre(e)} style="--c:var(--n-${natOf(e)})" title="${esc(NATS[natOf(e)] + " · " + e.t + (agPlace(e) ? " · " + agPlace(e) : ""))}">${mini ? "" : puce(e)}<span class="tm">${esc(e.h ? hAff(e.h) + (e.hf ? (mini ? "-" : " à ") + hAff(e.hf) : "") : DJ[e.dj] || "")}</span><b>${esc(titreDe(e))}</b>${!mini && agPlace(e) ? `<small>${esc(agPlace(e))}</small>` : ""}</button>`;
}
function renderMessages() {
  const l = comNonLus(); $("cnt-com").hidden = !l.length; $("cnt-com").textContent = l.length;
  $("ag-msg").hidden = !l.length;
  $("ag-msg").innerHTML = l.length ? `<h3><i class="ti ti-message"></i>${l.length > 1 ? l.length + " nouveaux messages" : "Nouveau message"} de l'accueil</h3>` + l.map(c => { const e = comEvt(c); return `<div class="ms"><div><b>${esc(c.txt)}</b><small>${esc(c.by || "Accueil")} · ${e ? `${esc(e.t)}, ${esc(jourLong(e.d))}` : "message général"}</small></div>${e ? `<button type="button" class="btn ghost sm" data-ag-open="${esc(e.id)}">Ouvrir</button>` : ""}<button type="button" class="btn sec sm" data-com-vu="${esc(c.id)}">Vu</button></div>`; }).join("") : "";
}
function drawAgComs() {
  const l = S.agEdit ? comsDe(S.agEdit) : []; $("agf-coms").hidden = !l.length;
  $("agf-coms").innerHTML = l.length ? "<b>Messages de l'accueil</b>" + l.map(c => `<div class="ms"><div><b>${esc(c.txt)}</b><small>${esc(c.by || "Accueil")} · ${esc(new Date(c.t).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}${c.vu && c.vuPar ? " · vu par " + esc(c.vuPar) : ""}</small></div>${c.vu ? "" : `<button type="button" class="btn sec sm" data-com-vu="${esc(c.id)}">Vu</button>`}<button type="button" class="btn ghost-danger sm" data-com-del="${esc(c.id)}" aria-label="Supprimer ce message"><i class="ti ti-trash"></i></button></div>`).join("") : "";
}
function renderAgenda() {
  renderMessages();
  const td = today(), q = norm($("ag-q").value.trim()), jours = S.agMode === "liste" || q;
  const L = agTout().filter(e => (!S.agNat || natOf(e) === S.agNat) && (!q || norm([NATS[natOf(e)], e.t, agPlace(e), e.org, e.qui].join(" ")).includes(q)));
  const nats = [...new Set(agTout().map(natOf))];
  $("ag-nat").innerHTML = '<option value="">Tout afficher</option>' + Object.entries(NATS).filter(([k]) => nats.includes(k) || k === S.agNat).map(([k, l]) => `<option value="${k}"${k === S.agNat ? " selected" : ""}>${esc(l)}</option>`).join("");
  document.querySelectorAll("#ag-mode button").forEach(b => b.setAttribute("aria-pressed", b.dataset.agMode === S.agMode));
  let per = "", html = "";
  if (jours) {
    const de = q ? "2000-01-01" : S.agRef, dep = q ? L.reduce((m, e) => e.d < m ? e.d : m, td) : de, r = agJours(L, dep, S.agN).filter(([, l]) => l.length || (!q && !S.agNat)), plus = r.length > S.agN;
    per = q ? `${L.length} résultat${L.length > 1 ? "s" : ""}` : S.agRef === td ? "À partir d'aujourd'hui" : "À partir du " + dISO(S.agRef).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    html = r.slice(0, S.agN).map(([s, l]) => agJour(s, l)).join("") || empty("calendar", q ? "Rien ne correspond à cette recherche." : "Rien de prévu.");
    if (plus) html += '<p class="suite"><button type="button" class="btn sec" id="ag-suite">Voir la suite</button></p>';
  } else if (S.agMode === "semaine") {
    const m = monday(S.agRef), days = [...Array(7)].map((_, i) => addDays(m, i)), f = (s, o) => dISO(s).toLocaleDateString("fr-FR", o);
    per = `Du ${f(m, { day: "numeric", month: "long" })} au ${f(days[6], { day: "numeric", month: "long" })}`;
    html = `<div class="agw">${days.map(s => { const l = L.filter(e => agOn(e, s)).sort(agTri);
      return `<div class="agw-d${s === td ? " td" : ""}${s < td ? " past" : ""}"><div class="agw-h"><span>${esc(f(s, { weekday: "short" }))}</span><b>${dISO(s).getDate()}</b><button type="button" class="agw-add" data-ag-new="" data-ag-date="${s}" aria-label="Ajouter le ${esc(jourLong(s))}"><i class="ti ti-plus"></i></button></div><div class="agw-l">${l.map(e => agChip(e)).join("")}</div></div>`; }).join("")}</div>`;
  } else {
    const r = dISO(S.agRef), st = monday(isoDay(new Date(r.getFullYear(), r.getMonth(), 1))), mo = r.getMonth();
    per = maj(r.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
    const cells = [...Array(42)].map((_, i) => addDays(st, i)), rows = dISO(cells[35]).getMonth() === mo ? 6 : 5;
    html = `<div class="agm"><div class="agm-h">${["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."].map(x => `<span>${x}</span>`).join("")}</div><div class="agm-g">${cells.slice(0, rows * 7).map(s => { const d = dISO(s), l = L.filter(e => agOn(e, s)).sort(agTri);
      return `<div class="agm-c${d.getMonth() !== mo ? " out" : ""}${s === td ? " td" : ""}"><button type="button" class="agm-n" data-ag-jour="${s}" title="Voir ce jour">${d.getDate()}</button>${l.slice(0, 3).map(e => agChip(e, true)).join("")}${l.length > 3 ? `<button type="button" class="agm-more" data-ag-jour="${s}">+ ${l.length - 3} autre${l.length > 4 ? "s" : ""}</button>` : ""}</div>`; }).join("")}</div></div>`;
  }
  $("ag-per").textContent = per; $("ag-main").innerHTML = html;
}
function renderJour() {
  renderConges(); const td = today(), L = agTout(), r = agJours(L, td, 3).slice(0, 3);
  $("j-prog").innerHTML = r.map(([s, l]) => agJour(s, l, "Rien de prévu aujourd'hui.")).join("");
  const dm = [...S.dm.values()].filter(x => x.statut === "nouvelle").length, ms = comNonLus().length, nv = sigs().filter(t => t.statut === "nouveau").length, ev = all().filter(t => isEvt(t) && t.statut === "nouveau" && !t.assign).length;
  const late = [...S.p.values()].filter(p => pretOpen(p) && pretLate(p)).length, tr = agTrx().filter(t => t.df >= td && !t.qui).length, pk = S.pk || 0, rr = regRetard().length, s = n => n > 1 ? "s" : "";
  const l = [[dm, "valider", "inbox", `demande${s(dm)} à valider`], [ms, "agenda", "message", `message${s(ms)} de l'accueil`], [nv, "demandes", "tool", `signalement${s(nv)} à prendre en charge`], [ev, "equipe", "list-check", `tâche${s(ev)} de préparation à attribuer`], [late, "materiel", "package-export", `prêt${s(late)} en retard`], [tr, "travaux", "calendar-event", `travaux sans entreprise indiquée`], [rr, "registre", "id-badge-2", `badge${s(rr)} ou clé${s(rr)} non rendu${s(rr)}`], [pk, "parking", "parking", `alerte${s(pk)} parking`]].filter(x => x[0]);
  $("j-faire").innerHTML = l.map(([n, h, i, t]) => `<a href="#${h}"><b>${n}</b><span>${t}</span><i class="ti ti-chevron-right"></i></a>`).join("") || '<p class="rien">Rien en attente.</p>';
}
const AJ = { tableau: ["Ajouter", () => $("aj-dlg").showModal()], agenda: ["Ajouter à l'agenda", () => agOpen(null, { type: "rdv" })], demandes: ["Nouveau signalement", () => location.hash = "saisie"], equipe: ["Nouveau signalement", () => location.hash = "saisie"], travaux: ["Ajouter des travaux", () => txOpen()], materiel: ["Noter un prêt", () => pretForm(true)], valider: ["Ajouter", () => $("aj-dlg").showModal()] };
function pretForm(o) { $("pr-card").hidden = !o; if (o) { $("pr-card").scrollIntoView({ block: "start" }); scrollTo(0, 0); $("pr-mat").focus(); } }
function menuPage(v) {
  const a = AJ[v]; $("top-new").hidden = !a; if (a) $("top-new").querySelector("span").textContent = a[0];
  const p = { equipe: "demandes", saisie: "demandes", registre: "travaux", entreprises: "travaux" }[v] || v;
  document.querySelectorAll(".side a").forEach(x => x.getAttribute("href") === "#" + p ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
  document.querySelectorAll(".vt a").forEach(x => x.toggleAttribute("aria-current", x.getAttribute("href") === "#" + v));
  if (matchMedia("(max-width:960px)").matches) $("nav-plus").open = false; else if ($("nav-plus").querySelector(".bas a:not(.tel)[aria-current]")) $("nav-plus").open = true;
  if (v !== "materiel") $("pr-card").hidden = true;
}
$("top-new").addEventListener("click", () => AJ[S.view]?.[1]());
$("aj-dlg").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b && e.target !== $("aj-dlg")) return; $("aj-dlg").close(); const k = b?.dataset.aj; if (!k) return;
  if (k === "travaux") return txOpen(); if (k === "saisie") { location.hash = "saisie"; return; }
  if (k === "pret") { location.hash = "materiel"; setTimeout(() => pretForm(true), 80); return; }
  agOpen(null, { type: k, d: today() });
});
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) { if (!e.target.closest("#nav-plus") && matchMedia("(max-width:960px)").matches) $("nav-plus").open = false; return; }
  const er = x => toast(x.message || "Action impossible", "alert-triangle");
  if (b.dataset.comVu) TALOS.ecrit("commentaire-vu", { i: b.dataset.comVu }).catch(er);
  else if (b.dataset.comDel) confirmBtn(b, () => TALOS.ecrit("commentaire-supprime", { i: b.dataset.comDel }).catch(er));
  else if (b.dataset.agJour) { S.agRef = b.dataset.agJour; S.agMode = "liste"; renderAgenda(); }
  else if (b.id === "ag-suite") { S.agN += 20; renderAgenda(); }
  else if (b.id === "pr-x") { S.prDem = null; drawPrDem(); $("pr-form").reset(); pretForm(false); }
  else if (b.id === "agf-trx") { const d = $("agf-d").value, t = $("agf-t").value; $("ag-dlg").close(); txOpen(); $("txf-d").value = d; $("txf-t").value = t; }
});
$("ag-q").addEventListener("input", renderAgenda); $("ag-nat").addEventListener("change", () => { S.agNat = $("ag-nat").value; renderAgenda(); });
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
const entNom = s => String(s || "").replace(/\([^)]*(\)|$)/g, "").replace(/[\s,;:·–-]*(?:(?<![\p{L}\d])(?:devis|facture|bon de commande|mails?|courriels?|t[ée]l)(?![\p{L}\d])|\d[\d\s.,]*\s*(?:€|euros?)).*$/iu, "").replace(/\s+/g, " ").replace(/^[\s,;:·–-]+|[\s,;:·–-]+$/g, "");
const entCle = s => { const m = norm(entNom(s)).split(/[^a-z0-9]+/).filter(Boolean), c = m.filter(x => !["sas", "sasu", "sarl", "eurl", "sa", "ets", "etablissements", "societe", "entreprise"].includes(x)); return (c.length ? c : m).join(" "); };
function entProche(a, b) {
  if (a === b) return true; if (Math.min(a.length, b.length) < 9 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}
function entListe() {
  const R = [], equipe = new Set([...S.cfg.equipe, ...(S.cfg.annuaire || []).map(x => x[0])].map(norm)), note = (brut, x) => { const nom = entNom(brut), k = entCle(brut); if (!k) return; let e = R.find(r => r.k === k) || R.find(r => entProche(r.k, k)); if (!e) R.push(e = { k, noms: new Map(), l: [] }); const n = e.noms.get(nom) || [0, 0]; e.noms.set(nom, [n[0] + 1, Math.max(n[1], x.t)]); e.l.push(x); };
  for (const t of all()) { if (t.deleted || isEvt(t)) continue; const brut = entNom(t.presta) ? t.presta : t.assign && !equipe.has(norm(t.assign)) ? t.assign : ""; if (!brut) continue;
    note(brut, { k: isTrx(t) || isTrxDone(t) ? "travaux" : "signalement", ref: t.ref, t: t.datePrevue ? +dISO(t.datePrevue) : t.createdAt, date: !!t.datePrevue, sub: t.sub, lieu: placeOf(t), st: t.statut, h: t.h, hf: t.hf }); }
  for (const x of S.reg) note(x.ent, { k: "passage", t: x.a, date: true, sub: x.motif || "Passage à l'accueil", lieu: x.lieu, nom: x.nom });
  return R.map(e => ({ ...e, nom: [...e.noms].sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])[0][0], l: e.l.sort((a, b) => b.t - a.t), vu: Math.max(...e.l.map(x => x.t)) })).sort((a, b) => b.vu - a.vu || a.nom.localeCompare(b.nom));
}
const entDe = s => { const k = entCle(s); if (!k) return null; const L = entListe(); return L.find(e => e.k === k) || L.find(e => entProche(e.k, k)) || null; };
const entCompte = e => { const n = q => e.l.filter(x => x.k === q).length, s = n => n > 1 ? "s" : ""; const t = n("travaux"), g = n("signalement"), p = n("passage"); return [t && `${t} travaux`, g && `${g} signalement${s(g)}`, p && `${p} passage${s(p)}`].filter(Boolean).join(" · "); };
const entLigne = x => { const c = `<span class="ed">${x.date ? esc(fmtD(x.t)) : "sans date"}${x.h ? `<small>${esc(horaire(x))}</small>` : x.k === "passage" ? `<small>${esc(hAff(hhmm(x.t)))}</small>` : ""}</span><span class="ex"><b>${esc(x.sub)}</b><small>${esc([x.lieu, x.nom].filter(Boolean).join(" · "))}</small></span><span class="es">${x.k === "passage" ? "Passage" : esc(STA[x.st]?.nom || "")}</span>`; return x.ref ? `<button type="button" class="el" data-ent-ref="${esc(x.ref)}">${c}</button>` : `<div class="el">${c}</div>`; };
function renderEntreprises() {
  const L = entListe(), q = norm($("en-q").value.trim()), r = L.filter(e => !q || norm([...e.noms.keys(), ...e.l.map(x => [x.sub, x.lieu, x.nom].join(" "))].join(" ")).includes(q)), ouv = new Set([...document.querySelectorAll("#en-l details[open]")].map(d => d.dataset.k));
  $("en-l").innerHTML = r.map(e => `<details class="card en" data-k="${esc(e.k)}"${ouv.has(e.k) || r.length === 1 ? " open" : ""}><summary><b>${esc(e.nom)}</b><span>${esc(entCompte(e))}</span></summary><div class="en-b">${e.l.map(entLigne).join("")}<button type="button" class="btn sec sm" data-ent-new="${esc(e.nom)}"><i class="ti ti-plus"></i>Ajouter des travaux avec cette entreprise</button></div></details>`).join("") || empty("building", q ? "Aucune entreprise ne correspond." : "Aucune entreprise enregistrée pour l'instant.");
}
$("v-entreprises").addEventListener("click", ev => { const b = ev.target.closest("button"); if (!b) return; if (b.dataset.entRef) { const t = S.t.get(b.dataset.entRef); if (t && isTrx(t) && OPEN.has(t.statut)) txOpen(t.ref); else openTicket(b.dataset.entRef); } else if (b.dataset.entNew) { txOpen(); $("txf-pr").value = b.dataset.entNew; entRappel(); } });
$("en-q").addEventListener("input", renderEntreprises);
const entCherche = q => { const T = entListe(); return (q ? T.filter(e => [...e.noms.keys()].some(n => norm(n).includes(q))).sort((a, b) => !norm(a.nom).startsWith(q) - !norm(b.nom).startsWith(q)) : T).slice(0, 7).map(e => ({ nom: e.nom, info: entCompte(e) })); };
function entRappel() { const e = entDe($("txf-pr").value), l = e ? e.l.filter(x => x.ref !== S.txEdit) : [], d = $("txf-hist"); d.hidden = !l.length; if (l.length) { d.querySelector("summary").textContent = `Déjà venue : ${entCompte({ l })}, voir l'historique`; d.querySelector("div").innerHTML = l.slice(0, 8).map(x => entLigne({ ...x, ref: "" })).join(""); } }
propose($("txf-pr"), v => entCherche(norm(v)), entRappel);
const hhmm = t => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const horaire = e => e.h ? hAff(e.h) + (e.hf ? " à " + hAff(e.hf) : "") : "";
const hPlus = (h, n) => { const m = Math.min(1439, toMin(h) + n); return pad(Math.floor(m / 60)) + ":" + pad(m % 60); };
const HOR = {};
function horaires(p, duree, change) {
  const h = $(p + "-h"), hf = $(p + "-hf"), box = $(p + "-hc"); const st = HOR[p] = { auto: false, jour: false, maj() { const d = toMin(hf.value) - toMin(h.value); box.querySelectorAll("button").forEach(b => { const c = b.dataset; b.setAttribute("aria-pressed", String(c.jour ? st.jour && !h.value : c.de ? h.value === c.de && hf.value === c.a : !!h.value && !!hf.value && d === +c.min)); }); box.classList.remove("manque"); } };
  h.addEventListener("input", () => { if (!h.value) { if (st.auto) hf.value = ""; st.maj(); return; } st.jour = false; if (!hf.value || st.auto) { hf.value = hPlus(h.value, st.duree || duree()); st.auto = true; } st.maj(); });
  hf.addEventListener("input", () => { st.auto = false; st.maj(); });
  box.addEventListener("click", ev => { const b = ev.target.closest("button"); if (!b) return; const c = b.dataset;
    if (c.jour) { h.value = hf.value = ""; st.jour = true; } else if (c.de) { h.value = c.de; hf.value = c.a; st.jour = st.auto = false; } else { st.duree = +c.min; st.jour = false; if (h.value) { hf.value = hPlus(h.value, st.duree); st.auto = true; } else h.focus(); }
    st.maj(); change?.(); });
}
const horPret = (p, neuf, h) => { const s = HOR[p]; s.auto = false; s.duree = 0; s.jour = !neuf && !h; s.maj(); };
horaires("agf", () => $("agf").dataset.type === "mariage" ? 30 : 60, () => agCheck());
horaires("txf", () => 120);
function sallesDe(lieu) {
  let t = norm(lieu).replace(/’/g, "'"); const r = [], si = (x, n) => x.test(t) && r.push(SALLES[n]);
  if (/attente/.test(t)) { r.push(SALLES[1]); t = t.replace(/(salle )?d.attente( des? mariages?)?/g, ""); }
  si(/salle (des? )?mariages?/, 0); si(/salle (du )?conseil/, 2); si(/salle (des? )?commissions?/, 3); si(/salle (des? )?reunions?/, 4); si(/maquette/, 5); si(/salons? d.honneur|tous les salons/, 6); si(/salons de l|tous les salons|^ *(les )?salons *$/, 7); si(/^ *accueil *$/, 8);
  return r;
}
function renderSallesWall() {
  const n = new Date(), td = today(), hm = pad(n.getHours()) + ":" + pad(n.getMinutes()), J = s => dISO(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const A = agAll().map(e => ({ ...e, S: sallesDe(e.salle || e.lieu) })).filter(e => e.S.length).sort(agSort), now = e => e.h && e.h <= hm && e.hf > hm, past = e => e.hf && e.hf <= hm;
  const row = (e, big, jour) => { const g = jour && now(e), p = jour && past(e), v = e.acc !== false, l = agLong(e);
    return `<div class="agr${big ? " big" : ""}${g ? " now" : ""}${p ? " past" : ""}"><div class="agt">${esc(hAff(e.h) || "Journée")}${e.h && e.hf ? `<small>à ${esc(hAff(e.hf))}</small>` : ""}</div>${v ? puce({ ...e, trx: false }) : '<span class="nat">Occupée</span>'}<div class="agx">${g ? '<em class="tag g">En ce moment</em>' : ""}<b>${esc(e.S.join(", "))}</b>${v || l ? `<span>${esc([v && titreDe(e), l && "jusqu'au " + dISO(e.df).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })].filter(Boolean).join(" · "))}</span>` : ""}</div></div>`; };
  const t = A.filter(e => e.d <= td && (e.df || e.d) >= td).sort((x, y) => past(x) - past(y) || agLong(x) - agLong(y) || (x.h || "").localeCompare(y.h || ""));
  $("m-sa1-t").textContent = "Aujourd'hui · " + J(td); $("m-sa1-n").textContent = t.length;
  wFill("m-sa1", t, e => row(e, true, true), "Aucune salle réservée aujourd'hui", "door");
  const libres = SALLES.slice(0, 8).filter(s => !t.some(e => e.S.includes(s)));
  $("m-sa-l").innerHTML = libres.length ? `<h4>Libres toute la journée</h4><p>${libres.map(esc).join(" · ")}</p>` : ""; $("m-sa-l").hidden = !libres.length;
  const fin = isoDay(new Date(Date.now() + 14 * 864e5)), L = []; let der = "", c = 0;
  for (const e of A.filter(e => e.d > td && e.d <= fin)) { if (e.d !== der) L.push({ hdr: J(der = e.d) }); L.push(e); c++; }
  $("m-sa2-n").textContent = c;
  wFill("m-sa2", L, e => e.hdr ? `<div class="agd">${esc(e.hdr)}</div>` : row(e), "Aucune réservation dans les 2 semaines", "calendar-check");
}
const estConge = e => !e.trx && !e.ext && e.type === "conge";
const DJ = { matin: "matin", apm: "après-midi" };
const congeDates = e => { const f = s => dISO(s).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }).replace(/ 1 /, " 1er "); return agLong(e) ? `du ${f(e.d)} au ${f(e.df)}` : f(e.d) + (e.dj ? ", " + DJ[e.dj] : ""); };
const congeLigne = (l, s) => l.length ? `<p class="cg"><i class="ti ti-beach"></i><b>En congé</b>${l.sort((a, b) => a.t.localeCompare(b.t)).map(e => `<button type="button" ${agOuvre(e)}>${esc(e.t)}${e.dj ? ` <small>${DJ[e.dj]}</small>` : agLong(e) ? ` <small>${s === e.df ? "dernier jour" : "jusqu'au " + dISO(e.df).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(/^1 /, "1er ")}</small>` : ""}</button>`).join("")}</p>` : "";
function renderConges() {
  const td = today(), dim = addDays(monday(td), 6), C = agAll().filter(e => estConge(e) && (e.df || e.d) >= td).sort((a, b) => a.d.localeCompare(b.d) || a.t.localeCompare(b.t));
  const li = e => `<button type="button" ${agOuvre(e)}><b>${esc(e.t)}</b><span>${esc(congeDates(e))}</span></button>`, bloc = (t, l, vide) => l.length || vide ? `<h3>${t}</h3>${l.map(li).join("") || `<p>${vide}</p>`}` : "";
  $("j-conges").innerHTML = bloc("Aujourd'hui", C.filter(e => e.d <= td), "Personne en congé") + bloc("Plus tard cette semaine", C.filter(e => e.d > td && e.d <= dim)) + bloc("Ensuite", C.filter(e => e.d > dim && e.d <= addDays(td, 35)).slice(0, 8));
}
function congeNoms(q) {
  const m = new Map(); for (const n of [...agAll().filter(estConge).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map(e => e.t), ...Object.keys(S.cfg.membres || {}), me()]) if (n && !m.has(norm(n))) m.set(norm(n), n);
  return [...m.values()].filter(n => norm(n).includes(norm(q))).slice(0, 8).map(nom => ({ nom }));
}
function congeForm(dj) {
  const c = $("agf").dataset.type === "conge"; $("agf").classList.toggle("conge", c);
  document.querySelector('label[for="agf-t"]').textContent = c ? "Qui est en congé ?" : "Intitulé"; document.querySelector('label[for="agf-d"]').textContent = c ? "Du" : "Date"; document.querySelector('label[for="agf-df"]').textContent = c ? "Au (inclus)" : "Jusqu'au";
  if (c) (document.querySelector("#agf .agf-g")).append($("agf-dfw")); else $("agf-multi").closest("label").after($("agf-dfw"));
  $("agf-dfw").hidden = !c && !$("agf-multi").checked; $("agf-cg").hidden = !c;
  if (dj !== undefined) $("agf-cg").dataset.dj = dj || ""; congeMaj();
}
function congeMaj() {
  const b = $("agf-cg"), long = $("agf-df").value > $("agf-d").value; if (long) b.dataset.dj = "";
  b.querySelectorAll("button").forEach(x => { x.setAttribute("aria-pressed", String(x.dataset.dj === (b.dataset.dj || ""))); x.disabled = long && !!x.dataset.dj; });
}
$("agf-cg").addEventListener("click", ev => { const b = ev.target.closest("button"); if (b) { $("agf-cg").dataset.dj = b.dataset.dj; congeMaj(); } });
for (const i of ["agf-d", "agf-df"]) $(i).addEventListener("input", congeMaj);
function congeVal() {
  const d = $("agf-d").value, f = $("agf-df").value;
  return { type: "conge", t: cleanName($("agf-t").value).slice(0, 80), d, df: f > d ? f : d, dj: f > d ? "" : $("agf-cg").dataset.dj || "", h: "", hf: "", salle: "", lieu: "", org: "", nb: "", n: "", log: "", acc: false };
}
function congeRefus(o) {
  if (!o.t) return "Indiquez qui est en congé"; if (!o.d) return "Indiquez la date"; const f = $("agf-df").value; if (f && f < o.d) return "La date de fin est avant la date de début";
  const x = agAll().find(e => estConge(e) && e.id !== S.agEdit && norm(e.t) === norm(o.t) && e.d <= o.df && (e.df || e.d) >= o.d && !(e.dj && o.dj && e.dj !== o.dj)); return x ? `${x.t} est déjà en congé ${agLong(x) ? "" : "le "}${congeDates(x)}` : "";
}
propose($("agf-t"), v => $("agf").dataset.type === "conge" ? congeNoms(v) : []);
function agOpen(id, preset) {
  const e = id ? S.a.get(id) : null; if (id && !e) return;
  S.agEdit = e ? id : null; S.agForce = "";
  const o = e ? { ...e, type: agType(e) } : { type: "rdv", d: S.view !== "agenda" || S.agRef < today() ? today() : S.agRef, ...(preset || {}) };
  if (!e && o.acc == null) o.acc = !!AGT[o.type]?.[3];
  $("agf-h1").textContent = e ? "Modifier" : "Ajouter à l'agenda";
  $("agf-ty").innerHTML = Object.entries(AGT).map(([k, [l, ic, c]]) => `<button type="button" data-agf-ty="${k}" aria-pressed="${k === o.type}" style="--c:${c}"><i class="ti ti-${ic}"></i>${esc(l)}</button>`).join("") + (e || S.agDem ? "" : '<button type="button" id="agf-trx" style="--c:#a84a06"><i class="ti ti-tools"></i>Travaux</button>');
  $("agf-pd").open = !!(o.org || o.nb || o.log || (e && agTasks(e.id).length)); drawAgComs();
  $("agf").dataset.type = o.type;
  $("agf-t").value = o.t || ""; $("agf-t").placeholder = AG_PH[o.type] || "";
  $("agf-d").value = o.d || today(); $("agf-h").value = o.h || ""; $("agf-hf").value = o.hf || ""; horPret("agf", !e, o.h);
  $("agf-multi").checked = !!(o.df && o.df !== o.d); $("agf-df").value = $("agf-multi").checked ? o.df : ""; $("agf-dfw").hidden = !$("agf-multi").checked;
  $("agf-s").value = agPlace(o); $("agf-org").value = o.org || ""; $("agf-nb").value = o.nb || ""; $("agf-n").value = o.n || ""; $("agf-log").value = o.log || ""; $("agf-acc").checked = !!o.acc;
  $("agf-del").hidden = !e; $("agf-del").innerHTML = '<i class="ti ti-trash"></i>Supprimer'; delete $("agf-del").dataset.armed;
  $("agf-meta").textContent = e?.by ? `Modifié par ${e.by}${e.updatedAt ? " le " + new Date(e.updatedAt).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : ""}` : e?.src || S.agMeta.source && e ? "Repris de l'ancien agenda" : "";
  const dm = S.agDem ? S.dm.get(S.agDem) : null;
  $("agf-dem").hidden = !dm; if (dm) $("agf-dem").innerHTML = `<i class="ti ti-inbox"></i><span>Demande reçue par QR code de <b>${esc(dm.nom)}</b>${dm.service ? " (" + esc(dm.service) + ")" : ""}. Elle sera marquée « acceptée » à l'enregistrement.</span>`;
  drawAgTasks(); agCheck(); congeForm(o.dj); if (o.type === "conge") $("agf-df").value = agLong(o) ? o.df : ""; congeMaj(); $("agf-save").innerHTML = '<i class="ti ti-check"></i>Enregistrer';
  if (!$("ag-dlg").open) $("ag-dlg").showModal(); setTimeout(() => $("agf-t").focus(), 30);
}
function agVal() {
  if ($("agf").dataset.type === "conge") return congeVal();
  const v = id => $(id).value.trim(), d = v("agf-d"), multi = $("agf-multi").checked, df = multi && v("agf-df") > d ? v("agf-df") : d, s = cleanName(v("agf-s"));
  return { type: $("agf").dataset.type || "rdv", t: v("agf-t").replace(/\s+/g, " ").slice(0, 160), d, h: v("agf-h"), hf: v("agf-hf"), df, salle: s, lieu: s, org: cleanName(v("agf-org")), nb: Math.max(0, Math.round(+v("agf-nb") || 0)) || "", n: v("agf-n").slice(0, 500), log: $("agf-log").value.trim().slice(0, 2000), acc: $("agf-acc").checked };
}
function agCheck() {
  const o = agVal(), c = agConflicts(o, S.agEdit), box = $("agf-conf");
  $("agf-accw").classList.toggle("warn", o.acc && !o.salle);
  box.hidden = !c.length;
  if (c.length) box.innerHTML = `<i class="ti ti-alert-triangle"></i><div><b>${esc(o.salle)} est déjà occupée sur ce créneau :</b>${c.slice(0, 4).map(e => `<div>${esc(dISO(e.d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }))} · ${esc(agTime(e))} · ${esc(e.t)}${e.ext ? " (écran de l'accueil)" : ""}</div>`).join("")}</div>`;
  if (S.agForce && S.agForce !== JSON.stringify([o.salle, o.d, o.df, o.h, o.hf])) { S.agForce = ""; $("agf-save").innerHTML = '<i class="ti ti-check"></i>Enregistrer'; }
  return c;
}
function agSetType(k) {
  if (!AGT[k]) return; const f = $("agf"), prev = f.dataset.type; f.dataset.type = k;
  document.querySelectorAll("#agf-ty button").forEach(b => b.setAttribute("aria-pressed", b.dataset.agfTy === k));
  $("agf-t").placeholder = AG_PH[k] || "";
  if (!S.agEdit && AGT[prev]?.[3] !== AGT[k][3]) $("agf-acc").checked = !!AGT[k][3];
  congeForm(); agCheck();
}
async function agSave(ev) {
  ev.preventDefault(); const o = agVal(), cg = o.type === "conge"; if (cg) { const r = congeRefus(o); if (r) return toast(r, "alert-triangle"); }
  if (!o.t || !o.d) return toast("Indiquez au moins l'intitulé et la date", "alert-triangle");
  if (o.h && o.hf && o.hf <= o.h && o.df === o.d) return toast("L'heure de fin est avant l'heure de début", "alert-triangle");
  if (!cg && !o.h && !HOR.agf.jour) { $("agf-hc").classList.add("manque"); $("agf-h").focus(); return toast("Indiquez l'heure, ou choisissez « Toute la journée »", "alert-triangle"); }
  if (o.acc && !o.salle) { $("agf-s").focus(); return toast("Indiquez la salle pour l'afficher sur l'écran de l'accueil", "alert-triangle"); }
  const c = agCheck(), sig = JSON.stringify([o.salle, o.d, o.df, o.h, o.hf]);
  if (c.length && S.agForce !== sig) { S.agForce = sig; $("agf-save").innerHTML = '<i class="ti ti-alert-triangle"></i>Enregistrer quand même'; return toast("Conflit de salle : vérifiez, puis cliquez à nouveau pour enregistrer quand même", "alert-triangle"); }
  const prev = S.agEdit ? S.a.get(S.agEdit) : null, id = S.agEdit || uid("ag");
  const e = { ...(prev || {}), ...o, id, by: me(), updatedAt: Date.now() }; if (!e.nb) delete e.nb;
  const demId = S.agDem; if (demId) e.dem = demId;
  try {
    await store("agd", S.a, "hdv-agd", e);
    if (demId && S.dm.get(demId)) await demStore({ ...S.dm.get(demId), statut: "acceptee", agId: id, by: me(), decidedAt: Date.now() });
    if (prev && prev.d !== e.d) { try { for (const t of agTasks(id).filter(t => OPEN.has(t.statut) && t.datePrevue === prev.d)) await patch(t, { datePrevue: e.d, journal: [...(t.journal || []), jr(`Évènement déplacé au ${fmtISO(e.d)}`)].slice(-100) }); } catch { toast("Une tâche de préparation n'a pas suivi la nouvelle date", "alert-triangle"); } }
    S.agDem = null; $("ag-dlg").close(); if (S.view === "agenda" && (S.agMode !== "liste" || e.d < S.agRef)) S.agRef = e.d; toast(prev ? "Modifié" : demId ? "Demande acceptée et ajoutée à l'agenda" : "Ajouté à l'agenda"); renderAgenda();
  } catch {}
}
function agDelete() {
  const b = $("agf-del"), e = S.a.get(S.agEdit); if (!e) return;
  confirmBtn(b, () => store("agd", S.a, "hdv-agd", e, true).then(async () => {
    $("ag-dlg").close(); renderAgenda();
    const tk = agTasks(e.id).filter(t => OPEN.has(t.statut));
    try { for (const t of tk) await patch(t, { deleted: true, deletedAt: Date.now(), deletedBy: me() || "" }); } catch {}
    toast(tk.length ? `Supprimé de l'agenda, avec ${tk.length} tâche${tk.length > 1 ? "s" : ""} de préparation` : "Supprimé de l'agenda", "trash", async () => {
      try { await store("agd", S.a, "hdv-agd", e); for (const t of tk) await patch(S.t.get(t.ref) || t, { deleted: false, deletedAt: null, deletedBy: "" }); toast("Rétabli dans l'agenda"); renderAll(); } catch {}
    });
  }, () => {}));
}
const accType = e => ({ mariage: "mariage", ceremonie: "ceremonie", evenement: "evenement", reunion: "reunion", salle: "salle" })[agType(e)] || "autre";
const accItems = () => agAll().filter(e => e.acc && agPlace(e)).sort(agSort).map(e => ({ id: e.id, t: e.t, type: accType(e), s: agPlace(e), d: e.d, h: e.h || "", hf: e.hf || "", df: agLong(e) ? e.df : "", n: e.n || "", by: e.by || "", maj: e.updatedAt || 0 }));
const accCall = (mode, extra) => ({ server: "Artifacts", tool: "render_artifact", input: { slug: S.accSlug, input: { mode, from: "talos", ...(extra || {}) } } });
async function renderAccSync() {
  const box = $("ag-sync"); if (!box) return;
  $("ag-sync-card").hidden = !S.accSlug || S.local;
  if (!S.accSlug || S.local || !S.agLoaded) return; // jamais avant le chargement complet de l'agenda : une liste vide effacerait l'écran de l'accueil
  const items = accItems(), j = JSON.stringify(items);
  if (!S.syncEmb) {
    if (S.syncBusy) return; S.syncBusy = true;
    try {
      const emb = await window.claude?.use?.("embed"); if (!emb?.render) { S.syncBusy = false; return; }
      S.syncAt = Date.now(); S.syncSent = j;
      S.syncEmb = await emb.render(box, accCall("sync", { sync: { at: S.syncAt, items } }));
      S.syncEmb.onMessage?.(m => { if (!m || typeof m !== "object" || typeof m.ack !== "number") return; S.syncAck = { at: m.ack, ok: !!m.ok, n: +m.n || 0, err: typeof m.err === "string" ? m.err.slice(0, 120) : "", t: Date.now() };
        S.accExt = Array.isArray(m.ext) ? m.ext.filter(x => x && typeof x.t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.d || "")).slice(0, 300).map(x => ({ id: "x-" + String(x.id).slice(0, 40), t: x.t.slice(0, 160), s: String(x.s || "").slice(0, 80), d: x.d, h: String(x.h || "").slice(0, 5), hf: String(x.hf || "").slice(0, 5), df: /^\d{4}-\d{2}-\d{2}$/.test(x.df || "") ? x.df : "" })) : [];
        drawSyncSt(); if (S.view === "agenda" && !$("ag-dlg").open) renderAgenda(); });
    } catch {}
    S.syncBusy = false; drawSyncSt(); return;
  }
  if (j !== S.syncSent) { S.syncAt = Date.now(); S.syncSent = j; try { S.syncEmb.update(accCall("sync", { sync: { at: S.syncAt, items } })); } catch {} }
  drawSyncSt();
}
function drawSyncSt() {
  const el = $("ag-sync-st"); if (!el) return; const a = S.syncAck, n = accItems().length;
  const hm = t => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (a && a.at === S.syncAt && a.ok) el.innerHTML = `<span class="pill p-ok"><i class="ti ti-check"></i>À jour à ${hm(a.t)} · ${a.n} réservation${a.n > 1 ? "s" : ""} affichée${a.n > 1 ? "s" : ""}</span>`;
  else if (a && a.at === S.syncAt) el.innerHTML = `<span class="pill p-late">Pas mis à jour : ${esc(a.err || "erreur")}</span>`;
  else el.innerHTML = `<span class="pill p-out">Envoi de ${n} réservation${n > 1 ? "s" : ""}…</span>`;
  clearTimeout(S.syncT); if (!(a && a.at === S.syncAt)) S.syncT = setTimeout(() => { if (!(S.syncAck && S.syncAck.at === S.syncAt)) el.innerHTML = `<span class="pill p-late">L'écran de l'accueil ne répond pas : vérifiez que vous y avez accès</span>`; }, 20000);
}
const isTrxDone = t => !!t.datePrevue && !isEvt(t);
function trxAct(t) {
  const r = esc(t.ref);
  if (!OPEN.has(t.statut)) return `<button type="button" class="btn sec sm" data-tx-open="${r}"><i class="ti ti-arrow-back-up"></i><span>Rouvrir</span></button>`;
  return `<button type="button" class="btn sec sm" data-tx-edit="${r}" aria-label="Modifier ou reporter"><i class="ti ti-pencil"></i><span>Modifier</span></button><button type="button" class="btn ok sm" data-tx-done="${r}" aria-label="Marquer terminé"><i class="ti ti-check"></i><span>Terminé</span></button><button type="button" class="btn ghost-danger sm" data-tx-del="${r}" aria-label="Supprimer"><i class="ti ti-trash"></i></button>`;
}
function nextTrxRef(d) {
  const y = (d || today()).slice(0, 4), n = all().concat([...S.t.values()]).map(t => (t.ref || "").match(new RegExp(`^TRX-${y}-(\\d+)$`))).filter(Boolean).map(m => +m[1]);
  return `TRX-${y}-${pad(Math.max(0, ...n) + 1)}`;
}
function txOpen(ref) {
  const t = ref ? S.t.get(ref) : null; S.txEdit = t ? ref : null;
  fillAgents();
  $("txf-h1").textContent = t ? "Modifier ou reporter des travaux" : "Ajouter des travaux";
  $("txf-niv").innerHTML = `<option value="">À préciser</option>` + NIVEAUX.map(n => `<option>${esc(n)}</option>`).join("");
  $("txf-lieu").innerHTML = `<option value="">À préciser</option>` + LIEUX_G.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(x => `<option>${esc(x)}</option>`).join("")}</optgroup>`).join("") + (t?.lieu && !LIEUX.includes(t.lieu) ? `<option>${esc(t.lieu)}</option>` : "");
  $("txf-cat").innerHTML = CATALOGUE.map(x => `<option value="${x.id}">${esc(x.nom)}</option>`).join("");
  $("txf-t").value = t?.sub || ""; $("txf-d").value = t?.datePrevue || ""; $("txf-df").value = t?.dateFin || ""; $("txf-h").value = t?.h || ""; $("txf-hf").value = t?.hf || ""; horPret("txf", !t, t?.h);
  $("txf-niv").value = t?.niveau || ""; $("txf-lieu").value = t?.lieu || ""; $("txf-prec").value = t?.prec || ""; $("txf-pr").value = t?.presta || "";
  $("txf-cat").value = t?.cat || "bati"; $("txf-as").value = t?.assign || ""; $("txf-cout").value = t?.cout ?? ""; $("txf-desc").value = t?.desc || ""; $("txf-accn").value = t?.accn || "";
  $("txf-del").hidden = $("txf-full").hidden = !t; $("txf-del").innerHTML = '<i class="ti ti-trash"></i>Supprimer'; delete $("txf-del").dataset.armed;
  $("txf-meta").textContent = t ? `${t.ref} · enregistré le ${fmtD(t.createdAt)}${t.nom ? " par " + t.nom : ""}` : ""; $("txf-hist").open = false; entRappel();
  if (!$("tx-dlg").open) $("tx-dlg").showModal(); setTimeout(() => $("txf-t").focus(), 30);
}
async function txSave(ev) {
  ev.preventDefault(); const v = id => $(id).value.trim();
  const sub = v("txf-t").replace(/\s+/g, " "); if (!sub) return toast("Indiquez les travaux", "alert-triangle");
  const d = v("txf-d"), df = d && v("txf-df") > d ? v("txf-df") : "";
  if (!d && v("txf-df")) return toast("Indiquez d'abord la date de début", "alert-triangle");
  const hd = v("txf-h"), hf = hd ? v("txf-hf") : ""; if (hd && hf && hf <= hd) return toast("L'heure de fin est avant l'heure de début", "alert-triangle");
  const as = cleanName(v("txf-as")), cout = v("txf-cout") === "" ? null : +v("txf-cout");
  const f = { sub, datePrevue: d || null, dateFin: df || null, niveau: v("txf-niv"), lieu: v("txf-lieu"), prec: v("txf-prec"), presta: v("txf-pr"), cat: v("txf-cat") || "bati", assign: as, cout, desc: v("txf-desc"), accn: v("txf-accn"), h: hd, hf };
  const t = S.txEdit ? S.t.get(S.txEdit) : null, now = Date.now();
  try {
    if (t) {
      const j = [];
      if ((f.datePrevue || "") !== (t.datePrevue || "")) j.push(jr(f.datePrevue ? (t.datePrevue ? `Reporté du ${fmtISO(t.datePrevue)} au ${fmtISO(f.datePrevue)}` : `Programmé le ${fmtISO(f.datePrevue)}`) : "Date retirée : en attente de programmation"));
      if (hd !== (t.h || "") || hf !== (t.hf || "")) j.push(jr(hd ? "Horaire : " + horaire({ h: hd, hf }) : "Horaire retiré"));
      if (as !== (t.assign || "")) j.push(jr(as ? `Suivi par ${as}` : "Suivi retiré"));
      const p = {}; for (const k in f) if ((f[k] ?? "") !== (t[k] ?? "")) p[k] = f[k];
      if (!Object.keys(p).length) { $("tx-dlg").close(); return; }
      p.journal = [...(t.journal || []), ...(j.length ? j : [jr("Travaux modifiés")])].slice(-100);
      await patch(t, p); toast("Travaux mis à jour");
    } else {
      const ref = nextTrxRef(d);
      await saveNew({ ref, createdAt: now, updatedAt: now, source: "constat", nom: me() || "", service: "Accueil et citoyenneté", tel: "", porte: "", nature: "I", libre: true, urg: 4, photo: null, photoUrls: [], statut: "travaux", solution: "", resolvedAt: null, minutes: null, ...f,
        journal: [jr("Travaux ajoutés depuis la rubrique Travaux"), ...(d ? [jr(`Programmé le ${fmtISO(d)}`)] : [])] });
      toast(`Travaux ${ref} ajoutés${d ? "" : " (en attente de programmation)"}`);
    }
    $("tx-dlg").close(); renderAll();
  } catch (e) { toast("Enregistrement refusé : " + (e?.message || e?.code || "erreur"), "alert-triangle"); }
}
async function txStatut(ref, st) {
  const t = S.t.get(ref); if (!t) return;
  const done = !OPEN.has(st);
  try { await patch(t, { statut: st, resolvedAt: done ? Date.now() : null, journal: [...(t.journal || []), jr(done ? "Travaux terminés" : "Travaux rouverts")].slice(-100) }); toast(done ? "Travaux marqués terminés" : "Travaux rouverts", done ? "circle-check" : "arrow-back-up", done ? () => txStatut(ref, t.statut) : null); renderAll(); }
  catch (e) { toast("Enregistrement refusé : " + (e?.message || e?.code || "erreur"), "alert-triangle"); }
}
async function txDelete(ref) {
  const t = S.t.get(ref); if (!t) return;
  try { await patch(t, { deleted: true, deletedAt: Date.now(), deletedBy: me() || "", journal: [...(t.journal || []), jr("Travaux supprimés")].slice(-100) }); if ($("tx-dlg").open) $("tx-dlg").close(); toast("Travaux supprimés (ils restent dans la Corbeille des signalements)", "trash", () => patch(S.t.get(ref), { deleted: false, deletedAt: null, deletedBy: "" }).then(() => { toast("Travaux rétablis"); renderAll(); }, () => {})); renderAll(); }
  catch (e) { toast("Suppression refusée : " + (e?.message || e?.code || "erreur"), "alert-triangle"); }
}
const agTasks = id => all().filter(t => t.agd === id && !t.deleted).sort((x, y) => (x.ref || "").localeCompare(y.ref || ""));
function tkBadge(e) { const l = agTasks(e.id); if (!l.length) return ""; const d = l.filter(t => !OPEN.has(t.statut)).length; return `<em class="tag tk"><i class="ti ti-list-check"></i>Préparation ${d}/${l.length}</em>`; }
function drawAgTasks() {
  const id = S.agEdit; $("agf-tk").hidden = !id; if (!id) return;
  const l = agTasks(id);
  $("agf-tkl").innerHTML = l.map(t => `<li data-tk="${esc(t.ref)}" class="${OPEN.has(t.statut) ? "" : "done"}"><i class="ti ti-${OPEN.has(t.statut) ? "square" : "square-check"}"></i><span>${esc(t.sub.replace(/^[^:]{0,60}:\s*/, ""))}</span><small class="mut">${esc(t.assign || "À attribuer")}</small>${stPill(t.statut)}</li>`).join("") || `<li class="mut" style="cursor:default">Aucune tâche pour l'instant.</li>`;
}
async function agTaskAdd() {
  const e = S.a.get(S.agEdit), txt = $("agf-tkn").value.trim().replace(/\s+/g, " "); if (!e) return; if (!txt) return toast("Écrivez la tâche", "alert-triangle");
  const y = (e.d || today()).slice(0, 4), n = [...S.t.values()].map(t => (t.ref || "").match(new RegExp(`^EVT-${y}-(\\d+)$`))).filter(Boolean).map(m => +m[1]), now = Date.now();
  const ref = `EVT-${y}-${pad(Math.max(0, ...n) + 1)}`;
  try {
    await saveNew({ ref, createdAt: now, updatedAt: now, source: "constat", nom: me() || "", service: "Accueil et citoyenneté", tel: "", niveau: "", lieu: "", porte: "", prec: agPlace(e) || "", cat: "salles", sub: `${e.t} : ${txt}`, nature: "B", libre: true, urg: 3, desc: `Préparation de « ${e.t} » (${fmtISO(e.d)}${e.h ? ", " + e.h : ""}).`, photo: null, photoUrls: [], statut: "nouveau", assign: "", solution: "", resolvedAt: null, minutes: null, cout: null, presta: "", datePrevue: e.d, agd: e.id, journal: [jr(`Tâche de préparation ajoutée depuis l'agenda`)] });
    $("agf-tkn").value = ""; drawAgTasks(); toast("Tâche ajoutée : elle est à attribuer dans Équipe et tâches");
  } catch (err) { toast("Enregistrement refusé : " + (err?.message || err?.code || "erreur"), "alert-triangle"); }
}
function prOpen(id) {
  const p = S.p.get(id); if (!p) return; S.prEdit = id; fillAgents();
  const ms = [...S.m.values()].sort(matSort);
  $("prf-mat").innerHTML = ms.map(m => `<option value="${esc(m.id)}">${esc(m.nom)}</option>`).join("") + (S.m.get(p.mat) ? "" : `<option value="${esc(p.mat)}">${esc(p.nom)}</option>`);
  $("prf-mat").value = p.mat; $("prf-emp").value = p.emp || ""; $("prf-svc").value = p.service || ""; $("prf-qte").value = p.qte || 1; $("prf-usage").value = p.usage || "";
  $("prf-sortie").value = p.sortie || ""; $("prf-ret").value = p.retourPrevu || ""; $("prf-rendu").value = p.retour || ""; $("prf-notes").value = p.notes || "";
  $("pr-dlg").showModal();
}
async function prfSave(ev) {
  ev.preventDefault(); const p = S.p.get(S.prEdit); if (!p) return; const v = id => $(id).value.trim();
  const emp = cleanName(v("prf-emp")); if (!emp) return toast("Indiquez qui emprunte", "alert-triangle");
  if (v("prf-ret") && v("prf-sortie") && v("prf-ret") < v("prf-sortie")) return toast("Le retour prévu est avant la sortie", "alert-triangle");
  const m = S.m.get(v("prf-mat")), rendu = v("prf-rendu");
  const n = { ...p, mat: v("prf-mat"), nom: m ? m.nom : p.nom, emp, service: v("prf-svc"), qte: Math.max(1, Math.round(+v("prf-qte") || 1)), usage: v("prf-usage"), sortie: v("prf-sortie") || p.sortie, retourPrevu: v("prf-ret"), retour: rendu, rendPar: rendu ? (p.rendPar || me()) : "", notes: v("prf-notes"), modBy: me(), modAt: Date.now() };
  try { await store("pret", S.p, "hdv-pret", n); $("pr-dlg").close(); toast(p.retour && !rendu ? "Prêt remis en cours" : "Prêt modifié"); } catch {}
}
function mtOpen(id) { const m = S.m.get(id); if (!m) return; S.mtEdit = id; $("mtf-cat").innerHTML = MAT_CATS.map(c => `<option>${esc(c)}</option>`).join(""); $("mtf-nom").value = m.nom; $("mtf-cat").value = m.cat || "Divers"; $("mt-dlg").showModal(); }
async function mtfSave(ev) {
  ev.preventDefault(); const m = S.m.get(S.mtEdit); if (!m) return; const nom = cleanName($("mtf-nom").value); if (!nom) return toast("Indiquez le nom", "alert-triangle");
  if ([...S.m.values()].some(x => x.id !== m.id && norm(x.nom) === norm(nom))) return toast("Ce nom est déjà dans la liste", "alert-triangle");
  try { await store("mat", S.m, "hdv-mat", { ...m, nom, cat: $("mtf-cat").value }); for (const p of [...S.p.values()].filter(p => p.mat === m.id && pretOpen(p) && p.nom !== nom)) await store("pret", S.p, "hdv-pret", { ...p, nom }); $("mt-dlg").close(); toast("Matériel modifié"); } catch {}
}
const FORM2_ID = "", FORM2_URL = new URL("demander.html", location.href.split("#")[0]).href;
S.dm = S.dm || new Map(); S.dtab = S.dtab || "nouvelle";
async function demStore(o) { await store("dem", S.dm, "hdv-dem", o); }
const DEM_ST = { nouvelle: ["À valider", "p-out"], acceptee: ["Acceptée", "p-ok"], refusee: ["Refusée", "p-late"] };
function jfDate(q) { const a = q?.answer; if (a && typeof a === "object" && a.year && a.month && a.day) return `${a.year}-${pad(+a.month)}-${pad(+a.day)}`; const s = String(q?.prettyFormat ?? a ?? ""); let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`; m = s.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/); return m ? `${m[3]}-${pad(+m[2])}-${pad(+m[1])}` : ""; }
function jfTime(q) { const a = q?.answer; if (a && typeof a === "object") { let h = +(a.hourSelect ?? NaN), mi = +(a.minuteSelect ?? 0); if (isNaN(h) && a.timeInput) [h, mi] = a.timeInput.split(":").map(Number); if (isNaN(h)) return ""; if (/pm/i.test(a.ampm || "") && h < 12) h += 12; if (/am/i.test(a.ampm || "") && h === 12) h = 0; return pad(h) + ":" + pad(mi || 0); } const m = String(a ?? q?.prettyFormat ?? "").match(/(\d{1,2})[:h](\d{2})\s*(am|pm)?/i); if (!m) return ""; let h = +m[1]; if (/pm/i.test(m[3] || "") && h < 12) h += 12; return pad(h) + ":" + m[2]; }
function parseDem(res) {
  for (const x of textsOf(res)) {
    const d = x?.data || x, md = d?.metadata;
    if (!md || md.type !== "submission" || String(md.form_id) !== FORM2_ID) continue;
    let a = md.answers; if (typeof a === "string") { try { a = JSON.parse(a); } catch { a = {}; } }
    const qs = Object.values(a || {}).filter(q => q?.text).map(q => [norm(q.text), q]);
    const q = k => qs.find(([t]) => t.startsWith(k))?.[1];
    const s = k => { const v = q(k); if (!v) return ""; const w = v.prettyFormat ?? v.answer; return (w && typeof w === "object" ? Object.values(w).join(" ") : String(w ?? "")).trim().slice(0, 600); };
    const created = Date.parse(String(md.created_at || "").replace(" ", "T") + "-05:00");
    const kind = /salle/i.test(s("que demandez")) ? "salle" : "pret";
    const o = { id: "jf-" + d.id, jf: String(d.id), kind, createdAt: created && created <= Date.now() + 6e5 ? created : Date.now(), nom: cleanName(s("votre nom")), service: cleanName(s("votre service")), tel: s("votre telephone").slice(0, 40), mail: s("votre adresse mail").slice(0, 120), com: s("commentaire"), statut: "nouvelle" };
    if (kind === "pret") Object.assign(o, { mat: s("materiel souhaite"), retrait: jfDate(q("date de retrait")), retour: jfDate(q("date de retour")), usage: s("pour quel usage") });
    else Object.assign(o, { salle: /je ne sais pas|autre/i.test(s("salle souhaitee")) ? "" : s("salle souhaitee"), d: jfDate(qs.find(([t]) => t === "date")?.[1]), h: jfTime(q("heure de debut")), hf: jfTime(q("heure de fin")), nb: s("nombre de personnes").replace(/\D/g, "").slice(0, 4), objet: s("objet de la reunion"), besoins: s("besoins particuliers") });
    return o;
  }
  return null;
}
async function syncDem() {
  const res = await S.mcp.callTool("Jotform", "list_submissions", { form_ids: [FORM2_ID], user_query: "Lister les dernières demandes de prêt ou de salle", filter: { date_filter: [], is_filtered_by_rules: false }, limit: 100 });
  const known = new Set([...S.dm.values()].map(x => x.jf)), ids = findIds(res, FORM2_ID).filter(i => i !== FORM2_ID && !known.has(i));
  let n = 0;
  for (const id of ids.slice(0, 25)) { let r; try { r = await S.mcp.callTool("Jotform", "fetch", { id }); } catch { continue; } const o = parseDem(r); if (!o || S.dm.has(o.id)) continue; try { await demStore(o); n++; } catch {} }
  if (n) toast(`${n} nouvelle${n > 1 ? "s" : ""} demande${n > 1 ? "s" : ""} de prêt ou de salle à valider`, "inbox");
}
const demLabel = x => x.kind === "salle" ? "Réservation de salle" : "Prêt de matériel";
function demCard(x) {
  const [sl, sc] = DEM_ST[x.statut] || DEM_ST.nouvelle, fd = s => s ? dISO(s).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long" }) : "date non précisée";
  const conf = x.kind === "salle" && x.statut === "nouvelle" ? agConflicts({ salle: x.salle, d: x.d, h: x.h, hf: x.hf }, null) : [];
  const what = x.kind === "salle"
    ? `<div class="dm-w"><i class="ti ti-door"></i><div><b>${esc(x.salle || "Salle non précisée")}</b><span>${esc(fd(x.d))}${x.h ? ` · ${esc(x.h)}${x.hf ? "–" + esc(x.hf) : ""}` : ""}${x.nb ? ` · ${esc(x.nb)} personnes` : ""}</span>${x.objet ? `<span>${esc(x.objet)}</span>` : ""}${x.besoins ? `<span class="mut">Besoins : ${esc(x.besoins)}</span>` : ""}</div></div>`
    : `<div class="dm-w"><i class="ti ti-package-export"></i><div><b>${esc(x.mat || "Matériel non précisé")}</b><span>Retrait ${esc(fd(x.retrait))} · retour ${esc(fd(x.retour))}</span>${x.usage ? `<span>${esc(x.usage)}</span>` : ""}</div></div>`;
  const mail = x.mail && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x.mail) ? `mailto:${encodeURIComponent(x.mail)}?subject=${encodeURIComponent("Votre demande : " + demLabel(x).toLowerCase())}&body=${encodeURIComponent(`Bonjour,\n\nVotre demande (${demLabel(x).toLowerCase()}${x.kind === "salle" && x.d ? ", " + fd(x.d) : ""}) est ${x.statut === "acceptee" ? "acceptée" : x.statut === "refusee" ? "refusée" + (x.motif ? " : " + x.motif : "") : "en cours d'étude"}.\n\nCordialement,\nLa Régie de l'Hôtel de Ville`)}` : "";
  return `<div class="dm${x.statut === "nouvelle" ? " new" : ""}" data-dm="${esc(x.id)}"><div class="dm-h"><span class="pill ${sc}">${sl}</span><b>${esc(demLabel(x))}</b><span class="sp small mut">Reçue le ${esc(new Date(x.createdAt).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }))}</span></div>
    <div class="dm-p"><i class="ti ti-user"></i><span><b>${esc(x.nom || "Nom non indiqué")}</b>${x.service ? " · " + esc(x.service) : ""}${x.tel ? ` · <a href="tel:${esc(x.tel.replace(/[^\d+]/g, ""))}">${esc(x.tel)}</a>` : ""}${x.mail ? " · " + esc(x.mail) : ""}</span></div>${what}
    ${x.com ? `<p class="small" style="margin:8px 0 0"><i class="ti ti-message"></i> ${esc(x.com)}</p>` : ""}
    ${conf.length ? `<div class="dm-c"><i class="ti ti-alert-triangle"></i>Déjà occupée : ${conf.slice(0, 3).map(e => esc(agTime(e) + " · " + e.t)).join(" ; ")}</div>` : ""}
    ${x.statut !== "nouvelle" ? `<p class="small mut" style="margin:8px 0 0">${x.statut === "acceptee" ? "Acceptée" : "Refusée"}${x.by ? " par " + esc(x.by) : ""}${x.decidedAt ? " le " + esc(new Date(x.decidedAt).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })) : ""}${x.motif ? " · Motif : " + esc(x.motif) : ""}${x.agId && S.a.get(x.agId) ? ` · <button type="button" class="linkbtn" data-ag-open="${esc(x.agId)}">voir dans l'agenda</button>` : ""}${(x.pretIds || []).length ? ` · ${x.pretIds.length} prêt${x.pretIds.length > 1 ? "s" : ""} enregistré${x.pretIds.length > 1 ? "s" : ""}` : ""}</p>` : ""}
    <div class="dm-a">${x.statut === "nouvelle" ? `<button type="button" class="btn pri sm" data-dm-ok="${esc(x.id)}"><i class="ti ti-check"></i>${x.kind === "salle" ? "Accepter et mettre à l'agenda" : "Accepter et enregistrer le prêt"}</button><button type="button" class="btn sec sm" data-dm-no="${esc(x.id)}"><i class="ti ti-x"></i>Refuser</button>` : x.statut === "refusee" || (x.statut === "acceptee" && !S.a.get(x.agId) && !(x.pretIds || []).some(i => S.p.get(i))) ? `<button type="button" class="btn ghost sm" data-dm-back="${esc(x.id)}"><i class="ti ti-arrow-back-up"></i>Remettre à valider</button>` : ""}${mail ? `<a class="btn ghost sm" href="${mail}"><i class="ti ti-mail"></i>Écrire au demandeur</a>` : ""}<button type="button" class="btn ghost sm dm-del" data-dm-del="${esc(x.id)}" title="Retirer de la liste"><i class="ti ti-trash"></i></button></div>
    <div class="dm-r" hidden><label class="small" for="dmr-${esc(x.id)}">Motif du refus (facultatif)</label><input id="dmr-${esc(x.id)}" maxlength="200" placeholder="Ex. salle déjà réservée, matériel indisponible"><div class="dm-a"><button type="button" class="btn danger sm" data-dm-noc="${esc(x.id)}">Confirmer le refus</button><button type="button" class="btn ghost sm" data-dm-nox="${esc(x.id)}">Annuler</button></div></div></div>`;
}
function renderValider() {
  const L = [...S.dm.values()].filter(x => x.statut !== "supprimee");
  const tabs = [["nouvelle", "À valider"], ["acceptee", "Acceptées"], ["refusee", "Refusées"]];
  $("dm-tabs").innerHTML = tabs.map(([k, l]) => `<button type="button" data-dtab="${k}" aria-pressed="${S.dtab === k}">${l}<em>${L.filter(x => x.statut === k).length}</em></button>`).join("");
  const l = L.filter(x => x.statut === S.dtab).sort((a, b) => S.dtab === "nouvelle" ? a.createdAt - b.createdAt : (b.decidedAt || b.createdAt) - (a.decidedAt || a.createdAt));
  $("dm-list").innerHTML = l.map(demCard).join("") || empty("inbox", S.dtab === "nouvelle" ? "Aucune demande à valider." : "Rien dans cette liste.");
  $("dm-form").href = FORM2_URL; $("dm-form").textContent = "Voir le formulaire des agents";
}
function demAccept(id) {
  const x = S.dm.get(id); if (!x) return;
  if (x.kind === "salle") {
    S.agDem = id; location.hash = "agenda";
    setTimeout(() => agOpen(null, { type: "salle", t: x.objet || "Réservation", d: x.d || today(), h: x.h || "", hf: x.hf || "", salle: x.salle || "", org: [x.nom, x.service].filter(Boolean).join(" · "), nb: x.nb || "", n: x.besoins || "", acc: true }), 60);
  } else {
    S.prDem = id; location.hash = "materiel";
    setTimeout(() => { $("pr-emp").value = x.nom || ""; $("pr-svc").value = x.service || ""; $("pr-usage").value = x.usage || ""; $("pr-sortie").value = x.retrait || today(); $("pr-ret").value = x.retour || ""; $("pr-notes").value = ""; drawPrDem(); pretForm(true); }, 60);
  }
}
function drawPrDem() {
  const x = S.prDem ? S.dm.get(S.prDem) : null, el = $("pr-dem"); el.hidden = !x; if (!x) return;
  const n = (x.pretIds || []).length;
  el.innerHTML = `<i class="ti ti-inbox"></i><span>Demande de <b>${esc(x.nom)}</b>${x.service ? " (" + esc(x.service) + ")" : ""} : <b>${esc(x.mat || "")}</b>. Choisissez le matériel et enregistrez un prêt par objet.${n ? ` <b>${n} prêt${n > 1 ? "s" : ""} déjà enregistré${n > 1 ? "s" : ""}.</b>` : ""}</span><button type="button" class="btn sec sm" id="pr-dem-x">${n ? "Terminé" : "Annuler"}</button>`;
}
async function demRefuse(id) {
  const x = S.dm.get(id); if (!x) return;
  const m = (document.getElementById("dmr-" + id)?.value || "").trim().slice(0, 200);
  try { await demStore({ ...x, statut: "refusee", motif: m, by: me(), decidedAt: Date.now() }); toast("Demande refusée"); } catch {}
}
const ROT_MS = 10000, PAGES = [["alert-triangle", "Signalements"], ["calendar-event", "Agenda"], ["package-export", "Matériel prêté"], ["calendar-check", "Travaux"], ["door", "Salles"]], SUITE = [1, 2, 5, 3, 4];
function renderPills() { $("m-pages").innerHTML = SUITE.map(p => [...PAGES[p - 1], p - 1]).map(([i, n, k]) => `<button type="button" data-pg="${k + 1}" class="${S.page === k + 1 ? "on" : ""}" aria-pressed="${S.page === k + 1}"><i class="ti ti-${i}"></i>${n}${S.page === k + 1 ? '<i class="bar"></i>' : ""}</button>`).join(""); }
function renderWall() {
  const w = $("mur"); if (w.dataset.page !== String(S.page)) { w.dataset.page = S.page; renderPills(); }
  renderMur();
  if (S.page === 2) renderAgWall(); else if (S.page === 3) renderMatWall(); else if (S.page === 4) renderTxWall(); else if (S.page === 5) renderSallesWall();
}
function rot() { clearTimeout(S.rotT); S.rotT = setTimeout(() => { if (S.view === "mur" && !$("dlg").open) { S.page = SUITE[(SUITE.indexOf(S.page) + 1) % SUITE.length]; renderWall(); } rot(); }, ROT_MS); }
function wFill(id, items, card, none, ico) {
  const el = $(id); if (items.length) return fitList(el, items, card);
  SCR.delete(id); el.innerHTML = `<div class="w-none"><i class="ti ti-${ico}"></i>${none}</div>`;
}
function renderAgWall() {
  const td = today(), n = new Date(), hm = pad(n.getHours()) + ":" + pad(n.getMinutes()), A = agAll().filter(e => !estConge(e));
  $("m-ag-t").textContent = S.agMeta.titre || "Agenda";
  const fmtL = s => dISO(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  const run = A.filter(e => agLong(e) && e.d <= td && e.df >= td).sort(agSort);
  const t1 = A.filter(e => e.d === td && !agLong(e)).sort(agSort);
  const isNow = e => e.h && e.h <= hm && (e.hf ? e.hf > hm : false), isPast = e => e.hf ? e.hf <= hm : (e.h && e.h < hm && false);
  const nxt = t1.find(e => e.h && e.h > hm);
  $("m-ag1-t").textContent = "Aujourd'hui · " + n.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  $("m-ag1-n").textContent = t1.length;
  const row = (e, big) => { const nw = e.d === td && isNow(e), ps = e.d === td && !nw && isPast(e), nx = e === nxt;
    return `<div class="agr${big ? " big" : ""}${nw ? " now" : ""}${ps ? " past" : ""}${nx ? " next" : ""}${/^mariage/i.test(e.t) ? " mar" : ""}"><div class="agt">${esc(hAff(e.h) || "Journée")}${e.hf && !agLong(e) ? `<small>à ${esc(hAff(e.hf))}</small>` : ""}</div>${puce({ ...e, trx: false })}<div class="agx">${nw ? '<em class="tag g">En ce moment</em>' : nx ? '<em class="tag b">À suivre</em>' : ""}<b>${esc(titreDe(e))}</b>${tkBadge(e)}${e.lieu || agLong(e) ? `<span>${e.lieu ? `<i class="ti ti-map-pin"></i>${esc(e.lieu)}` : ""}${agLong(e) ? `${e.lieu ? " · " : ""}jusqu'au ${esc(fmtL(e.df))}` : ""}</span>` : ""}</div></div>`; };
  const up = A.filter(e => e.d > td).sort(agSort)[0];
  if (t1.length) fitList($("m-ag1"), t1, e => row(e, true));
  else { SCR.delete("m-ag1"); $("m-ag1").innerHTML = `<div class="ag-empty"><i class="ti ti-calendar-check"></i><b>Aucun rendez-vous aujourd'hui</b>${up ? `<span>Prochain : ${esc(dISO(up.d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}${up.h ? " à " + esc(up.h) : ""}<br>${esc(up.t)}</span>` : ""}</div>`; }
  $("m-ag-run").innerHTML = run.length ? `<h4>Aussi en ce moment</h4>` + run.map(e => `<div><i class="ti ti-calendar-time"></i><span><b>${esc(e.t)}</b>${e.lieu ? " · " + esc(e.lieu) : ""}</span><em>${e.h ? esc(horaire(e)) + ", " : ""}jusqu'au ${esc(fmtL(e.df))}</em></div>`).join("") : "";
  $("m-ag-run").hidden = !run.length;
  const a3 = []; let c = 0;
  for (let i = 1; i <= 14 && c < 30; i++) { const s = isoDay(new Date(Date.now() + i * 864e5)), l = A.filter(e => e.d === s).sort(agSort); if (l.length) { a3.push({ hdr: (i === 1 ? "Demain · " : "") + dISO(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) }, ...l); c += l.length; } }
  $("m-ag3-n").textContent = c;
  wFill("m-ag3", a3, e => e.hdr ? `<div class="agd">${esc(e.hdr)}</div>` : row(e, false), "Rien de prévu dans les 2 semaines", "calendar-check");
}
function renderMatWall() {
  const ps = [...S.p.values()].filter(pretOpen), late = ps.filter(pretLate), td = today(), ms = [...S.m.values()].sort(matSort), wk = isoDay(new Date(Date.now() + 6 * 864e5));
  const k = [["package-export", ps.length, "En prêt", "c5"], ["alert-triangle", late.length, "En retard", "c1"], ["calendar-due", ps.filter(p => p.retourPrevu === td).length, "Retours aujourd'hui", "c2"], ["arrow-back-up", [...S.p.values()].filter(p => p.retour && p.retour >= isoDay(new Date(Date.now() - 7 * 864e5))).length, "Rendus sur 7 jours", "c6"]];
  $("m-mt-kpi").innerHTML = k.map(([i, v, l, c]) => `<div class="w-kpi ${c}"><span><i class="ti ti-${i}"></i>${l}</span><b>${v}</b></div>`).join("");
  const days = s => Math.round((dISO(td) - dISO(s)) / 864e5);
  const card = p => { const m = S.m.get(p.mat), lt = pretLate(p); return `<div class="w-card u${lt ? 1 : p.retourPrevu && p.retourPrevu <= wk ? 2 : 3}"><span class="ic"><i class="ti ti-${MAT_ICO[m?.cat] || "package"}"></i></span><b>${esc(p.nom)}${p.qte > 1 ? " ×" + p.qte : ""}</b><span class="age">${lt ? "+" + days(p.retourPrevu) + " j" : p.retourPrevu ? (p.retourPrevu === td ? "aujourd'hui" : esc(fmtISO(p.retourPrevu).slice(0, 5))) : "—"}</span><span class="loc"><i class="ti ti-user"></i> ${esc(p.emp)}${p.service ? " · " + esc(p.service) : ""}</span><span class="ft">Sorti le ${esc(fmtISO(p.sortie))}${p.retourPrevu ? " · retour prévu le " + esc(fmtISO(p.retourPrevu)) : " · retour non fixé"}${p.usage ? " · " + esc(p.usage) : ""}</span></div>`; };
  const byRet = (a, b) => (a.retourPrevu || "9").localeCompare(b.retourPrevu || "9");
  $("m-mt1-n").textContent = late.length; $("m-mt2-n").textContent = ps.length - late.length;
  wFill("m-mt1", late.sort(byRet), card, "Aucun retard", "circle-check");
  wFill("m-mt2", ps.filter(p => !pretLate(p)).sort(byRet), card, "Aucun matériel prêté", "circle-check");
  const back = [...S.p.values()].filter(p => p.retour && p.retour >= isoDay(new Date(Date.now() - 7 * 864e5))).sort((x, y) => y.retour.localeCompare(x.retour));
  $("m-mt3-n").textContent = back.length;
  wFill("m-mt3", back, p => { const m = S.m.get(p.mat); return `<div class="w-inv"><i class="ti ti-${MAT_ICO[m?.cat] || "package"}"></i><span>${esc(p.nom)}${p.qte > 1 ? " ×" + p.qte : ""} · ${esc(p.emp)}</span><em>${esc(fmtISO(p.retour).slice(0, 5))}</em></div>`; }, "Aucun retour ces 7 derniers jours", "arrow-back-up");
}

function renderTxWall() {
  const [p, w] = trxLists(), td = isoDay(new Date());
  $("m-tx1-n").textContent = p.length; $("m-tx2-n").textContent = w.length;
  const MO = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const card = t => { if (!OPEN.has(t.statut)) return fait(t); const d = dISO(t.datePrevue), f = t.dateFin && t.dateFin !== t.datePrevue ? dISO(t.dateFin) : null, now = t.datePrevue <= td && (t.dateFin || t.datePrevue) >= td;
    const dd = f ? (f.getMonth() === d.getMonth() ? `${d.getDate()}–${f.getDate()}` : `${d.getDate()} ${MO[d.getMonth()]} – ${f.getDate()}`) : String(d.getDate());
    return `<div class="w-tx${now ? " now" : ""}"><div class="dt"><b>${dd}</b><span>${MO[(f || d).getMonth()]} ${(f || d).getFullYear()}</span></div><div class="tx"><b>${esc(t.sub)}</b><span><i class="ti ti-map-pin"></i>${esc([horaire(t), placeOf(t) || "Lieu à préciser"].filter(Boolean).join(" · "))}</span>${now ? `<em>En cours</em>` : ""}${t.presta || t.assign ? `<small>${esc(t.presta || t.assign)}</small>` : ""}</div></div>`; };
  wFill("m-tx1", p.concat(finisMur(isTrx)), card, "Aucun travail daté", "calendar");
  wFill("m-tx2", w, t => `<div class="w-tx wait"><div class="dt"><i class="ti ti-hourglass"></i></div><div class="tx"><b>${esc(t.sub)}</b><span><i class="ti ti-map-pin"></i>${esc(placeOf(t) || "Lieu à préciser")}</span>${t.presta || t.assign ? `<small>${esc(t.presta || t.assign)}</small>` : ""}</div></div>`, "Tout est programmé", "circle-check");
}
async function renderAccueil() {
  const box = $("acc-emb"), op = $("acc-open");
  if (!S.accSlug) { $("acc-none").hidden = false; box.hidden = true; op.hidden = true; return; }
  $("acc-none").hidden = true; box.hidden = false; op.hidden = false; op.href = S.accSlug;
  if (S.accEmb && S.accEmbSlug === S.accSlug) return;
  S.accEmbSlug = S.accSlug;
  try {
    const emb = await window.claude?.use?.("embed"); if (!emb?.render) return;
    const call = { server: "Artifacts", tool: "render_artifact", input: { slug: S.accSlug, input: { mode: "gestion" } } };
    if (S.accEmb) S.accEmb.update(call); else S.accEmb = await emb.render(box, call);
  } catch {}
}

function bindExtra() {
  $("pr-form").addEventListener("submit", pretSave); $("mt-form").addEventListener("submit", matAdd); $("pr-mat").addEventListener("change", showDispo);
  $("agf").addEventListener("submit", agSave); $("agf").addEventListener("input", agCheck);
  $("agf-multi").addEventListener("change", () => { $("agf-dfw").hidden = !$("agf-multi").checked; if ($("agf-multi").checked && !$("agf-df").value) $("agf-df").value = addDays($("agf-d").value || today(), 1); agCheck(); });
  $("agf-ty").addEventListener("click", e => { const b = e.target.closest("[data-agf-ty]"); if (b) agSetType(b.dataset.agfTy); });
  $("agf-del").addEventListener("click", agDelete); $("agf-x").addEventListener("click", () => $("ag-dlg").close());
  $("ag-dlg").addEventListener("close", () => { S.agDem = null; S.agForce = ""; });
  $("txf").addEventListener("submit", txSave); $("txf-x").addEventListener("click", () => $("tx-dlg").close()); $("txf-c").addEventListener("click", () => $("tx-dlg").close());
  $("txf-del").addEventListener("click", () => confirmBtn($("txf-del"), () => txDelete(S.txEdit)));
  $("txf-full").addEventListener("click", () => { const r = S.txEdit; $("tx-dlg").close(); openTicket(r); });
  $("prf").addEventListener("submit", prfSave); $("prf-x").addEventListener("click", () => $("pr-dlg").close()); $("prf-c").addEventListener("click", () => $("pr-dlg").close());
  $("mtf").addEventListener("submit", mtfSave); $("mtf-x").addEventListener("click", () => $("mt-dlg").close()); $("mtf-c").addEventListener("click", () => $("mt-dlg").close());
  $("pr-q").addEventListener("input", renderMat);
  $("agf-tkb").addEventListener("click", agTaskAdd); $("agf-tkn").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); agTaskAdd(); } });
  $("agf-tkl").addEventListener("click", e => { const li = e.target.closest("[data-tk]"); if (!li) return; $("ag-dlg").close(); openTicket(li.dataset.tk); });
  for (const d of ["tx-dlg", "pr-dlg", "mt-dlg"]) $(d).addEventListener("click", e => { if (e.target === $(d)) $(d).close(); });
  rot();
}
function start(d) {
  $("deny-link").href = FORM_URL;
  bind(); initForm(); initList(); renderCat(); bindExtra();
  if (d?.F) { Object.assign(F, d.F); for (const [id, v] of Object.entries(d.v || {})) if ($(id)) $(id).value = v; drawForm(); }
  tickClock(); setInterval(tickClock, 1000);
  setInterval(() => { if (["mur", "tableau", "demandes"].includes(S.view) && !$("dlg").open) render(); }, 30000);
  route(); connect();
  (async () => { try { emb = await window.claude?.use?.("embed"); } catch {} if (!emb) return; emb.onInput?.(recv); recv(emb.input?.()); })();
}
async function connect() {
  const timer = setTimeout(() => { if (!S.loaded && S.ok) showMsg("Les données ne répondent pas encore…"); }, 10000);
  const use = n => (window.claude?.use?.(n) ?? Promise.resolve(null)).catch(() => null);
  const user = await use("user");
  if (user) { try { S.ok = !!(await user.canEdit()); } catch {} try { const p = await user.me(); S.acct = (p && typeof p.name === "string" && p.name.trim()) || ""; } catch {} }
  S.db = await use("db");
  if (!S.db && !user) { // hors de Claude : mode local
    S.local = true; S.ok = true; S.loaded = true;
    Object.values(LS.get("hdv-sig-v3", {})).forEach(t => S.t.set(t.ref, t)); Object.assign(S.cfg, LS.get("hdv-sig-cfg", {}));
    [["hdv-mat", S.m], ["hdv-pret", S.p], ["hdv-agd", S.a], ["hdv-dem", S.dm]].forEach(([k, m]) => Object.values(LS.get(k, {})).forEach(o => m.set(o.id, o))); S.agMeta = LS.get("hdv-agmeta", {});
    showMsg("Mode hors connexion : les signalements restent sur cet appareil.");
  }
  S.checked = true;
  route();
  if (S.local || !S.ok || !S.db) { clearTimeout(timer); return; }
  [S.assets, S.dl, S.mcp] = await Promise.all([use("assets"), use("downloads"), use("mcp")]);
  drawForm(); render();
  const fail = e => { clearTimeout(timer); S.loaded = true; showMsg(e?.code === "revoked" ? "La connexion aux données a été interrompue ; l'affichage peut être ancien." : "Les signalements n'ont pas pu être chargés (" + (e?.code || "erreur") + ")."); renderAll(); };
  S.db.doc("config/main").onSnapshot(s => { if (s.exists) { const c = s.data(); S.cfg = { equipe: c.equipe || [], membres: c.membres || {}, annuaire: c.annuaire || [], services: c.services?.length ? [...c.services] : SERVICES.slice(), sla: { 1: 2, 2: 24, 3: 120, 4: 360, ...(c.sla || {}) } }; fillServices(); renderAll(); } }, () => {});
  let owner = false; try { owner = !!(await user?.isOwner?.()); } catch {}
  S.db.doc("config/accueil").onSnapshot(s => { const u = s.exists ? s.data().slug : ""; S.accSlug = typeof u === "string" && /^https:\/\/claude\.ai\/artifact\//.test(u) ? u : ""; }, () => {});
  if (owner) S.db.doc("config/apps").onSnapshot(s => { S.apps = s.exists && Array.isArray(s.data().list) ? s.data().list.filter(a => a && typeof a.u === "string") : []; drawApps(); }, () => {});
  let synced = false;
  for (const [col, map] of [["mat", S.m], ["pret", S.p], ["agd", S.a], ["dem", S.dm]]) S.db.collection(col).onSnapshot(s => { if (col === "agd" && !s.metadata?.fromCache) S.agLoaded = true; for (const ch of s.docChanges()) ch.type === "removed" ? map.delete(ch.doc.id) : map.set(ch.doc.id, { ...ch.doc.data(), id: ch.doc.id }); renderAll(); }, () => {});
  const maj2 = () => { renderMessages(); if ($("ag-dlg").open) drawAgComs(); else if (["agenda", "tableau"].includes(S.view)) render(); };
  S.db.collection("com").onSnapshot(s => { S.com = s.docs.map(d => ({ ...d.data(), id: d.id })); maj2(); }, () => {});
  S.db.collection("reg").onSnapshot(s => { S.reg = s.docs.map(d => ({ ...d.data(), id: d.id })); if (["registre", "tableau", "entreprises"].includes(S.view)) render(); }, () => {});
  S.db.doc("config/registre").onSnapshot(d => { S.regCfg = d.data() || {}; if (S.view === "registre") render(); }, () => {});
  S.db.collection("res").onSnapshot(s => { S.accExt = s.docs.filter(d => !d.id.startsWith("g-")).map(d => { const x = d.data(); return { id: "x-" + d.id, t: x.t || "", s: x.s || "", d: x.d || "", h: x.h || "", hf: x.hf || "", df: x.df || "" }; }).filter(x => x.t && x.d); maj2(); }, () => {});
  S.db.doc("config/agenda").onSnapshot(s => { S.agMeta = s.exists ? s.data() : {}; renderAll(); }, () => {});
  S.db.collection("sig").onSnapshot(s => {
    for (const ch of s.docChanges()) ch.type === "removed" ? S.t.delete(ch.doc.id) : S.t.set(ch.doc.id, { ...ch.doc.data(), ref: ch.doc.id });
    if (!s.metadata.fromCache && !S.loaded) { S.loaded = true; clearTimeout(timer); showMsg(""); }
    renderAll();
    if (!synced && S.loaded && S.mcp && inp?.vue !== "cartes") { synced = true; syncQR(false); setInterval(() => syncQR(false), 3 * 60e3); }
  }, fail);
}
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
