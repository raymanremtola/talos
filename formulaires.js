"use strict";
// Formulaires publics (QR codes) : ils déposent une demande et ne lisent rien.
{
const $ = id => document.getElementById(id), { url, cle } = window.TALOS_CFG;
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function api(action, args) {
  let r; try { r = await fetch(url + "/rest/v1/rpc/talos", { method: "POST", headers: { "Content-Type": "application/json", apikey: cle }, body: JSON.stringify({ jeton: "", action, args }) }); } catch { throw new Error("Le serveur ne répond pas. Vérifiez votre connexion."); }
  const o = await r.json().catch(() => null); if (!r.ok || !o) throw new Error("Envoi impossible pour le moment. Réessayez dans un instant."); if (o.erreur) throw new Error(o.erreur); return o;
}
const envoi = (f, fn) => $(f)?.addEventListener("submit", async ev => { ev.preventDefault(); const b = $(f).querySelector("button.pri"); b.disabled = true; $("e").textContent = ""; try { await fn(); } catch (e) { $("e").textContent = e.message; } b.disabled = false; });

// ===== Formulaire public =====
if ($("s")) {
  const opt = (l, v = "") => `<option value="${esc(l)}">${esc(v || l)}</option>`;
  $("s-cat").innerHTML = '<option value="">Choisir…</option>' + CATALOGUE.map(c => opt(c.id, c.nom)).join("");
  $("s-niveau").innerHTML = '<option value="">Choisir…</option>' + NIVEAUX.map(n => opt(n)).join("");
  $("s-lieu").innerHTML = '<option value="">Choisir…</option>' + LIEUX_G.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(x => opt(x)).join("")}</optgroup>`).join("");
  $("svc").innerHTML = SERVICES.map(x => opt(x)).join("");
  $("s-urg").insertAdjacentHTML("beforeend", URG.slice(1).map(u => `<label><input type="radio" name="urg" value="${u.n}" required>${esc(u.nom)}</label>`).join(""));
  const reduit = async f => { const b = await createImageBitmap(f), k = Math.min(1, 1400 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .75).split(",")[1]; };
  envoi("s", async () => {
    const o = Object.fromEntries(["nom", "service", "tel", "cat", "desc", "niveau", "lieu", "porte", "prec", "site"].map(k => [k, $("s-" + k).value])); o.urg = +document.querySelector("[name=urg]:checked").value;
    const f = $("s-photo").files[0]; if (f) { try { o.photo = await reduit(f); } catch { throw new Error("Cette photo ne peut pas être lue. Retirez-la ou choisissez-en une autre."); } }
    const r = await api("signaler", o); $("ref").textContent = r.ref; $("s").hidden = true; $("ok").hidden = false; scrollTo(0, 0);
  });
  $("encore").addEventListener("click", () => { $("s").reset(); $("s").hidden = false; $("ok").hidden = true; });
}
// ===== Demande de prêt ou de salle =====
if ($("d")) {
  $("svc").innerHTML = SERVICES.map(x => `<option value="${esc(x)}">`).join("");
  $("d-salle").innerHTML = '<option value="">Je ne sais pas</option>' + ["Salle du conseil", "Salle des mariages", "Salle des commissions", "Salle de réunion", "Salle maquette", "Salon d'honneur", "Salons de l'Hôtel de Ville"].map(x => `<option>${esc(x)}</option>`).join("");
  const kind = () => document.querySelector("[name=kind]:checked")?.value;
  const montre = () => { for (const k of ["pret", "salle"]) { $("b-" + k).hidden = kind() !== k; $("b-" + k).disabled = kind() !== k; } };
  $("d-kind").addEventListener("change", montre);
  const j = new Date().toLocaleDateString("sv"); for (const i of ["retrait", "retour", "d"]) $("d-" + i).min = j;
  envoi("d", async () => {
    const o = Object.fromEntries(["nom", "service", "tel", "mail", "com", "site", ...(kind() === "pret" ? ["mat", "retrait", "retour", "usage"] : ["salle", "d", "h", "hf", "objet", "nb", "besoins"])].map(k => [k, $("d-" + k).value])); o.kind = kind();
    const r = await api("demander", o); $("ref").textContent = r.ref; $("d").hidden = true; $("ok").hidden = false; scrollTo(0, 0);
  });
  $("encore").addEventListener("click", () => { $("d").reset(); montre(); $("d").hidden = false; $("ok").hidden = true; });
}
}
