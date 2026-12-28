"use strict";
// Relie les pages Talos à la base : lien secret, lecture en direct, écritures, photos. Tous les droits sont vérifiés par la base, pas ici.
{
const { url, cle } = window.TALOS_CFG, page = location.pathname.split("/").pop() || "index.html", accueil = /^accueil/.test(page);
const LS = { get: k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
let incluse = false; try { incluse = window !== parent && !!parent.TALOS; } catch {}
// Le lien secret est lu dans l'adresse, gardé sur cet appareil, puis retiré de la barre d'adresse.
let coffre = accueil ? "talos-accueil" : "talos-gestion";
const m = location.hash.match(/^#lien=([0-9a-f]{64})$/);
let jeton = m ? m[1] : "";
if (m) { LS.set(coffre, jeton); history.replaceState(null, "", location.pathname); }
else if (accueil && (incluse || !LS.get(coffre))) { coffre = "talos-gestion"; jeton = LS.get(coffre); }
else jeton = LS.get(coffre);
addEventListener("hashchange", () => { if (/^#lien=/.test(location.hash)) location.reload(); });

async function brut(action, args) {
  let r; try { r = await fetch(url + "/rest/v1/rpc/talos", { method: "POST", cache: "no-store", referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json", apikey: cle }, body: JSON.stringify({ jeton, action, args: args || {} }) }); }
  catch { throw Object.assign(new Error("pas de connexion au serveur"), { code: "hors_ligne" }); }
  const o = await r.json().catch(() => null);
  if (!r.ok || !o) throw Object.assign(new Error("le serveur ne répond pas (" + r.status + ")"), { code: "hors_ligne" });
  if (o.erreur) throw Object.assign(new Error(o.erreur), { code: o.code });
  return o;
}
const cols = {}, abos = new Set(); let pret = false, v = 0, encours = null, minuterie = 0, bouge = Date.now(), refus = false, okMoi, koMoi;
const moi = new Promise((ok, ko) => { okMoi = ok; koMoi = ko; }); moi.catch(() => {});
const copie = o => structuredClone(o), dsnap = (id, d) => ({ id, exists: d != null, data: () => d == null ? undefined : copie(d) });
function alerte(vus) { for (const x of [...abos]) if (!vus || (x.id ? vus.has(x.col + "/" + x.id) : vus.has(x.col))) x.go(); }
function perdu() { refus = true; clearTimeout(minuterie); LS.set(coffre, ""); if (pret) location.reload(); else koMoi(new Error("lien")); }
async function releve() {
  try {
    const r = await brut("flux", { v });
    if (r.init) for (const k in cols) delete cols[k];
    const vus = new Set(); for (const { c, i, d } of r.ch) { const x = cols[c] ||= new Map(); d == null ? x.delete(i) : x.set(i, d); vus.add(c).add(c + "/" + i); }
    if (r.ch.length) bouge = Date.now();
    v = r.v; etat(true);
    if (!pret || r.init) { pret = true; window.TALOS_MOI = r.moi; okMoi(r.moi); alerte(); } else if (vus.size) alerte(vus);
  } catch (e) { if (e.code === "lien") return perdu(); etat(false); }
}
// Une seule lecture à la fois ; une demande faite pendant une lecture en déclenche une autre juste après.
let encore = false;
function maintenant() { if (refus) return Promise.resolve(); if (encours) { encore = true; return encours; } clearTimeout(minuterie); encours = (async () => { do { encore = false; await releve(); } while (encore && !refus); encours = null; if (!refus) minuterie = setTimeout(maintenant, document.hidden ? 30000 : Date.now() - bouge < 6e5 ? 4000 : 10000); })(); return encours; }
document.addEventListener("visibilitychange", () => { if (!document.hidden && pret) maintenant(); });
addEventListener("online", maintenant);
let bande = null, rate = 0;
function etat(ok) { if (ok) { rate = 0; bande?.remove(); bande = null; return; } if (++rate < 2 || bande || incluse) return; bande = document.createElement("div"); bande.setAttribute("role", "status"); bande.textContent = "Connexion perdue : l'affichage peut être ancien. Nouvel essai en cours…"; bande.style.cssText = "position:fixed;z-index:9999;left:0;right:0;bottom:0;background:#b45309;color:#fff;text-align:center;padding:8px;font-weight:700"; document.body.append(bande); }
async function appel(action, args) { try { return await brut(action, args); } catch (e) { if (e.code === "lien") perdu(); throw e; } }
const ecrit = async (action, args) => { const r = await appel(action, args); maintenant(); return r; };
const abonne = x => { abos.add(x); if (pret) queueMicrotask(() => abos.has(x) && x.go()); return () => abos.delete(x); };
const db = {
  doc(p) { const [c, i] = p.split("/"); return { set: o => ecrit("mettre", { c, i, o }), update: o => ecrit("completer", { c, i, o }), delete: () => ecrit("retirer", { c, i }),
    onSnapshot(f) { let av; return abonne({ col: c, id: i, go() { const d = cols[c]?.get(i), j = JSON.stringify(d ?? null); if (j === av) return; av = j; f(dsnap(i, d)); } }); } }; },
  collection(col, tri) {
    const neuf = () => { const i = "p" + Date.now().toString(36) + crypto.randomUUID().replace(/-/g, "").slice(0, 12); return { id: i, ...db.doc(col + "/" + i) }; };
    const ordre = l => { if (!tri) return l; const { champ, sens = 1, max = Infinity } = tri; if (champ) l.sort((a, b) => sens * String(a[1][champ] ?? "").localeCompare(String(b[1][champ] ?? ""))); return l.slice(0, max); };
    return { doc: neuf, add: async o => { const d = neuf(); await d.set(o); return d; }, orderBy: (champ, s) => db.collection(col, { ...tri, champ, sens: s === "desc" ? -1 : 1 }), limit: max => db.collection(col, { ...tri, max }), onSnapshot(f) { let av = null; return abonne({ col, go() {
    const c = cols[col] || new Map(), ch = [], n = new Map(); for (const [id, d] of c) { const j = JSON.stringify(d); n.set(id, j); if (av?.get(id) !== j) ch.push({ type: av?.has(id) ? "modified" : "added", doc: dsnap(id, d) }); }
    if (av) for (const id of av.keys()) if (!n.has(id)) ch.push({ type: "removed", doc: dsnap(id, null) });
    if (av && !ch.length) return; av = n; f({ docs: ordre([...c]).map(([id, d]) => dsnap(id, d)), docChanges: () => ch, metadata: { fromCache: false } }); } }); } }; },
};
const b64 = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(new Error("photo illisible")); r.readAsDataURL(f); });
const S = {
  db: () => db,
  user: async () => ({ canEdit: async () => (await moi).role !== "accueil", isOwner: async () => (await moi).role === "admin", me: async () => ({ name: (await moi).nom }) }),
  assets: () => ({ upload: async f => appel("photo-ajout", { data: await b64(f) }) }),
};
window.claude = { use: async n => S[n] ? S[n]() : null };
window.TALOS = { appel, ecrit, moi };
// Photos : lues avec le lien, jamais accessibles par une simple adresse.
const vues = new Map();
function photo(im) { const i = im.dataset.photo; if (!i || im.src) return; if (!vues.has(i)) vues.set(i, appel("photo", { i }).then(p => `data:${p.type};base64,${p.data}`)); vues.get(i).then(s => { im.src = s; }, () => { vues.delete(i); im.alt = "Photo indisponible"; }); }
new MutationObserver(l => { for (const x of l) for (const n of x.addedNodes) if (n.nodeType === 1) { if (n.matches("img[data-photo]")) photo(n); n.querySelectorAll("img[data-photo]").forEach(photo); } }).observe(document.documentElement, { childList: true, subtree: true });
if (!jeton) { refus = true; koMoi(new Error("lien")); } else maintenant();
moi.then(x => { if (x.role === "accueil" && !accueil) { LS.set("talos-gestion", ""); LS.set("talos-accueil", jeton); location.replace("accueil.html"); } }, () => {});
}
