"use strict";
{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ROLES = { accueil: "Accueil : consulter, commenter et tenir le registre", gestion: "Gestion : tout modifier", admin: "Administration" };
const quand = t => t ? new Date(t).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Jamais";
let L = [];
async function dessine() {
  const r = await TALOS.appel("liens"); L = r.liens;
  $("tb").innerHTML = L.map(l => `<tr><td><b>${esc(l.nom)}</b>${l.id === r.moi ? " (votre lien)" : ""}</td><td>${esc(ROLES[l.role])}${l.parking ? " · Parking" : ""}</td><td>${esc(quand(l.vu))}</td><td><div class="btns"><button type="button" data-a="lien-remplacer" data-id="${l.id}">Remplacer</button>${l.id === r.moi ? "" : `<button type="button" class="dan" data-a="lien-retirer" data-id="${l.id}">Retirer</button>`}</div></td></tr>`).join("");
  $("jr").innerHTML = r.journal.map(j => `<tr><td>${esc(quand(j.t))}</td><td>${esc(j.qui)}</td><td>${esc(j.action)}</td><td>${esc(j.cible)}</td></tr>`).join("");
  $("sv").textContent = r.sauvegardes.length ? `Une copie des données est gardée chaque jour pendant 30 jours. Dernière copie : ${new Date(r.sauvegardes[0]).toLocaleDateString("fr-FR")}.` : "";
}
const dit = e => { $("e").textContent = e.message; };
function montre(r) { const u = new URL(r.role === "accueil" ? "accueil.html" : "./", location.href); u.hash = "lien=" + r.jeton; $("neuf-t").textContent = "Lien de " + r.nom; $("neuf-m").textContent = u.href; $("neuf").hidden = false; scrollTo(0, 0); }
TALOS.moi.then(m => m.role === "admin" ? dessine().catch(dit) : location.replace("./"), () => location.replace("./"));
$("c").addEventListener("submit", async ev => { ev.preventDefault(); $("e").textContent = ""; try { montre(await TALOS.appel("lien-creer", { nom: $("c-n").value, role: $("c-r").value })); $("c").reset(); await dessine(); } catch (e) { dit(e); } });
$("tb").addEventListener("click", async ev => {
  const b = ev.target.closest("button[data-a]"); if (!b) return;
  if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = "Confirmer : l'ancien lien ne marchera plus"; setTimeout(() => b.isConnected && dessine().catch(dit), 6000); return; }
  try { const r = await TALOS.appel(b.dataset.a, { id: b.dataset.id }); if (r.jeton) { montre(r); if (r.moi) { localStorage.setItem("talos-gestion", r.jeton); $("cop").dataset.moi = 1; $("tb").innerHTML = ""; return; } } await dessine(); } catch (e) { dit(e); }
});
$("cop").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("neuf-m").textContent); $("cop").textContent = "Lien copié"; setTimeout(() => { $("cop").textContent = "Copier le lien"; }, 2500); } catch { getSelection().selectAllChildren($("neuf-m")); } });
$("exp").addEventListener("click", async () => { $("exp").disabled = true; try { const o = await TALOS.appel("export"), p = {}; for (const i of o.photos) p[i] = await TALOS.appel("photo", { i }); o.photos = p; const u = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: "application/json" })), l = document.createElement("a"); l.href = u; l.download = `talos-sauvegarde-${new Date().toLocaleDateString("sv")}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 30000); } catch (e) { dit(e); } $("exp").disabled = false; });
}
