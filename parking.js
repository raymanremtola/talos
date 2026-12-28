"use strict";
{
/* Aucune donnée personnelle ici : cartes, mouvements, rappels et réglages sont dans la base privée. */
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const clone=o=>JSON.parse(JSON.stringify(o));
const iso=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fd=s=>/^\d{4}-\d\d-\d\d/.test(s||'')?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';
const dd=s=>Math.round((new Date(s+'T12:00')-new Date(iso()+'T12:00'))/864e5);
const pl=(n,s,p)=>n+' '+(n>1?(p||s+'s'):s);
const ST={attr:'Attribuées',pret:'En prêt',dispo:'Disponibles',hs:'Hors service'},S1={attr:'Attribuée',pret:'En prêt',dispo:'Disponible',hs:'Hors service'};
const VIS={dup:'deux cartes pour une personne',date:'prêt sans date de retour',name:'nom incomplet',plate:'pas de plaque'};
let db,cards=[],rems=[],moves=[],min=3,loaded=false,state='load',sel='attr',cat='',only='',dl=null,undo=null,pend=false,want=null,busy=false;
const out=c=>c.st=='attr'||c.st=='pret',by=id=>cards.find(c=>c.id==id),nameOf=c=>c.holder||c.label||'Carte '+c.num;
const srt=a=>a.slice().sort((x,y)=>(x.cat=='Élu'?0:1)-(y.cat=='Élu'?0:1)||nameOf(x).localeCompare(nameOf(y),'fr',{numeric:true}));

/* Enregistrement : la fiche, puis la ligne d'historique */
const toast=(t,u)=>{undo=u||null;const e=$('#toast');e.firstChild.textContent=t;e.lastChild.hidden=!u;try{e.hidePopover()}catch{}e.showPopover();clearTimeout(toast.t);toast.t=setTimeout(()=>{try{e.hidePopover()}catch{}},u?9000:4500)};
const strip=c=>{const x=clone(c);delete x.id;return x};
async function guard(f,free){if(!db||!loaded){toast('Les données ne sont pas encore chargées.');return false}if(busy&&!free){toast('Enregistrement en cours, un instant.');return false}
 busy=true;try{await f();return true}catch(e){toast(e?.code=='quota_exceeded'?'La base est pleine : rien n\'a été enregistré.':'Enregistrement impossible. Vérifie la connexion et recommence.');return false}finally{busy=false}}
/* ch = [[carte, modifications]], une ligne d'historique par carte */
const save=(ch,type,detail,msg)=>guard(async()=>{const prev=[],mv=[];
 for(const [c,p] of ch){prev.push([c.id,strip(c)]);await db.doc('cards/'+c.id).set({...strip(c),...p,up:new Date().toISOString()});
  const r=db.collection('moves').doc();await r.set({at:new Date().toISOString(),card:c.id,num:p.num||c.num,who:p.holder||c.holder||'',type:p._t||type,detail:p._d??detail??''});mv.push(r)}
 toast(msg||'Enregistré',()=>guard(async()=>{for(const [i,d] of prev)await db.doc('cards/'+i).set(d);for(const r of mv)await r.delete();toast('Annulé : tout est revenu comme avant.')}))});
const BLANK={holder:'',role:'',cat:'',plate:'',due:'',since:'',left:false,ok:{}};
const giveBack=c=>save([[c,{...BLANK,st:'dispo'}]],'Rendue','Remise au coffre',nameOf(c)+' : carte remise au coffre');
const kill=(c,why,off)=>[c,{...BLANK,st:'hs',label:c.holder?'Ancienne carte '+c.holder:c.label||'',why,vinci:off?'off':'on'}];

/* Alertes */
const badNum=n=>!/^\d{9,10}$/.test(n||'');
function alerts(){const A=[],add=(l,k,c,t,s,x)=>A.push({l,k,c,t,s,x});
 const B=(a,id,t,m='',k='')=>`<button data-a="${a}" data-id="${esc(id)}" ${m?`data-m="${esc(m)}"`:''} class="${k}">${esc(t)}</button>`;
 const Q=(id,f,ph,ty='text')=>`<input id="qi-${f}-${esc(id)}" type="${ty}" placeholder="${ph}" aria-label="${ph}">`+B('quick',id,'Valider',f,'pri');
 const seen={},per={};
 for(const c of cards){(seen[c.num]??=[]).push(c);if(out(c)&&c.holder)(per[norm(c.holder)]??=[]).push(c)}
 for(const c of cards){const n=nameOf(c),o=c.ok||{};
  if(out(c)&&c.left)add('r','left',c,n+' : carte à récupérer','Personne partie · carte '+c.num,B('back',c.id,'Carte rendue','','pri')+B('open',c.id,'Non rendue','lost'));
  if(c.st=='pret'&&c.due){const j=dd(c.due);if(j<0)add('r','late',c,n+' : retour en retard de '+pl(-j,'jour'),'Prévu le '+fd(c.due)+' · carte '+c.num,B('back',c.id,'Carte rendue','','pri')+Q(c.id,'due','Nouvelle date','date'));
   else if(j<=7)add('o','soon',c,n+' : retour '+(j?'dans '+pl(j,'jour'):'aujourd\'hui'),'Prévu le '+fd(c.due)+' · carte '+c.num,B('back',c.id,'Carte rendue'))}
  if(c.st!='hs'&&badNum(c.num))add('r','num',c,(c.holder?n:c.label?'Carte '+c.label:'Carte')+' : numéro anormal',`${c.num||'Aucun numéro'} · ${String(c.num||'').length} caractères au lieu de 9 ou 10`,Q(c.id,'num','Numéro relu sur la carte'));
  if(c.st=='hs'&&c.vinci!='off')add('r','off',c,'Carte '+c.num+' à désactiver chez Vinci',(c.label||'Carte')+' · '+(c.why||'Hors service'),B('off',c.id,'C\'est fait'));
  if(c.st=='pret'&&!c.due&&!o.date)add('o','date',c,n+' : prêt sans date de retour','Carte '+c.num,Q(c.id,'due','Date de retour','date')+B('ok',c.id,'Sans limite','date'));
  if(out(c)&&!/\s/.test((c.holder||'').trim())&&!o.name)add('o','name',c,n+' : nom complet manquant',[c.role,'carte '+c.num].filter(Boolean).join(' · '),Q(c.id,'holder','NOM Prénom')+B('ok',c.id,'Laisser ainsi','name'));
  if(out(c)&&!c.role)add('o','role',c,n+' : fonction manquante','Carte '+c.num,Q(c.id,'role','Fonction'));
  if(out(c)&&!c.cat)add('o','cat',c,n+' : catégorie manquante','Carte '+c.num,B('open',c.id,'Compléter'))}
 for(const k in seen)if(k&&seen[k].length>1)add('r','same',seen[k][0],'Numéro '+k+' en double','Il figure sur '+seen[k].length+' fiches',seen[k].map(c=>B('open',c.id,nameOf(c))).join(''));
 for(const k in per){const g=per[k];if(g.length>1&&!g.every(c=>c.ok?.dup))add('r','dup',g[0],g[0].holder+' a '+g.length+' cartes actives',g.map(c=>c.num+(/véhicule/i.test(c.role)?' (véhicule'+(c.plate?' '+c.plate:'')+')':c.plate?' ('+c.plate+')':'')).join(' et '),g.map(c=>B('keep',c.id,'Garder '+c.num)).join('')+B('okdup',g[0].id,'Tout garder'))}
 const s=cards.filter(c=>c.st=='dispo').length;if(loaded&&cards.length&&s<min)add('r','stock',null,s?'Plus que '+pl(s,'carte')+' au coffre':'Aucune carte au coffre','Seuil d\'alerte : '+min,'');
 const np=cards.filter(c=>out(c)&&!c.plate&&!c.ok?.plate).length;if(np)add('o','plate',null,pl(np,'carte')+' sans plaque connue','À compléter au fil des demandes','<button data-a="np">Voir la liste</button>');
 for(const r of rems)if(!r.done&&r.kind!='vinci'){const j=r.due?dd(r.due):null,late=j!=null&&j<=0;add(late?'r':'p','rem',null,r.text,r.due?(late?'Rappel du ':'Rappel prévu le ')+fd(r.due):'',B('rdone',r.id,'Réglé')+B('rdel',r.id,'Supprimer','','dan'))}
 return A}
const RO=['left','late','num','same','off','dup','stock','rem','soon','date','name','role','cat','plate'];

/* Affichage */
const row=(c,A)=>{const m=A.filter(a=>a.c?.id==c.id||(a.k=='dup'&&a.c&&norm(a.c.holder)==norm(c.holder)&&out(c)));const f=m.find(a=>a.l=='r')||m[0];
 const T={left:'À récupérer',late:'En retard',num:'Numéro à vérifier',same:'En double',off:'À désactiver',dup:'2 cartes',soon:'Retour proche',date:'Sans date',name:'Nom à compléter',role:'Fonction à compléter',cat:'À compléter'};
 const nm=`<button class="nm" data-a="open" data-id="${esc(c.id)}">${esc(c.st=='dispo'?(c.label?'Carte '+c.label:'Carte'):nameOf(c))}</button>${f?`<span class="dot ${f.l=='r'?'':'o'}">${T[f.k]||'À voir'}</span>`:''}`;
 const b=(a,t,x='')=>`<button data-a="${a}" data-id="${esc(c.id)}" ${x}>${t}</button>`,num=`<td class="num">${esc(c.num)}</td>`,o=`<tr data-id="${esc(c.id)}"><td>${nm}</td>`;
 if(c.st=='dispo')return o+num+`<td class="ac">${b('open','Attribuer','data-m="attr"')}${b('open','Prêter','data-m="pret"')}</td></tr>`;
 if(c.st=='hs')return o+num+`<td class="w2">${esc(c.why||'')}${c.vinci!='off'?', encore active chez Vinci':', désactivée'}</td><td class="ac">${c.vinci!='off'?b('off','Désactivée'):''}</td></tr>`;
 return o+num+`<td class="w2 mut">${esc(c.role)}</td><td class="hm">${esc(c.cat)}</td><td class="pl w2">${esc(c.plate)}</td>${c.st=='pret'?`<td class="w2">${c.due?'Retour '+fd(c.due):c.ok?.date?'Sans limite':'<span class="mut">Retour à fixer</span>'}</td>`:''}<td class="ac">${b('back','Rendre')}</td></tr>`};
const HEAD={attr:['Titulaire','Numéro','Fonction','Catégorie','Véhicule',''],pret:['Titulaire','Numéro','Fonction','Catégorie','Véhicule','Retour prévu',''],dispo:['Carte','Numéro',''],hs:['Carte','Numéro','Situation','']};
function drawCards(A){
 $('#bays').innerHTML=Object.keys(ST).map(k=>`<button data-a="sel" data-m="${k}" aria-pressed="${sel==k&&!$('#q').value.trim()&&!only}"><b>${loaded?cards.filter(c=>c.st==k).length:'–'}</b>${ST[k]}</button>`).join('');
 document.querySelectorAll('#seg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c==cat));
 const r=A.filter(a=>a.l=='r').length,g=$('#go');g.hidden=!r;g.innerHTML=r?`<span>${pl(r,'alerte prioritaire','alertes prioritaires')}</span><button class="lk" data-a="goal">Voir et traiter</button>`:'';
 const L=$('#list');
 if(!loaded){L.innerHTML=`<p class="empty">${{load:'Chargement des cartes…',slow:'Le chargement prend du temps. Les cartes s\'afficheront dès qu\'elles arrivent.',no:'Accès réservé : ce lien ne donne pas accès au parking.',err:'Lecture impossible. Recharge la page.'}[state]}</p>`;return}
 if(!cards.length){L.innerHTML='<p class="empty">Aucune carte visible. Ajoute la première carte avec le bouton ci-dessous.</p>';return}
 const q=norm($('#q').value),qq=q.replace(/[\s-]/g,'');
 const hit=c=>(!cat||!out(c)||c.cat==cat)&&(!only||(out(c)&&!c.plate&&!c.ok?.plate))&&(!q||norm([c.holder,c.role,c.num,c.label,c.note].join(' ')).includes(q)||(qq&&norm(c.plate).replace(/[\s-]/g,'').includes(qq)));
 const ks=q||only?Object.keys(ST):[sel];let h=only?'<p class="go" style="background:var(--soft);color:var(--ink)"><span>Cartes sans plaque connue</span><button class="lk" data-a="np0">Tout afficher</button></p>':'',tot=0;
 for(const k of ks){const a=srt(cards.filter(c=>c.st==k&&hit(c)));tot+=a.length;if(!a.length&&(q||only))continue;
  h+=`<div class="hd"><h2>${ST[k]} <span>${pl(a.length,'carte')}</span></h2>${k=='dispo'?`<label class="stk">M'alerter en dessous de <input id="min" type="number" min="0" max="99" value="${min}"> cartes</label>`:''}</div>`+(a.length?`<table><thead><tr>${HEAD[k].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${a.map(c=>row(c,A)).join('')}</tbody></table>`:'<p class="empty">Aucune carte ici.</p>')}
 L.innerHTML=h+(tot||!(q||only)?'':'<p class="empty">Aucune carte ne correspond à cette recherche.</p>')}
const vin=()=>rems.filter(r=>r.kind=='vinci').sort((a,b)=>(a.ord||0)-(b.ord||0));
function vinciMsg(){const L=[...cards.filter(c=>c.st=='hs'&&c.vinci!='off').map(c=>`Carte ${c.num} : à désactiver`),...vin().filter(r=>!r.done).map(r=>r.text)];
 return `Bonjour,\n\nMerci de bien vouloir effectuer les corrections suivantes sur les cartes de parking de l'Hôtel de Ville de Clichy :\n\n${L.map(x=>'- '+x).join('\n')}\n\nMerci de me confirmer lorsque c'est fait.\n\nCordialement`}
function drawAlerts(A){const S=A.slice().sort((a,b)=>RO.indexOf(a.k)-RO.indexOf(b.k));
 const sec=(l,t,e)=>{const a=S.filter(x=>x.l==l);return `<h2>${t} <span>${a.length||''}</span></h2>`+(a.length?`<ul class="al">${a.map(x=>`<li class="${l}"><div><strong>${esc(x.t)}</strong><span class="mut">${esc(x.s)}</span></div><div class="x">${x.x}</div></li>`).join('')}</ul>`:`<p class="empty">${e}</p>`)};
 const v=vin(),o=v.filter(r=>!r.done).length;
 $('#alb').innerHTML=!loaded?'<p class="empty">Chargement des alertes…</p>':sec('r','À traiter en priorité','Rien d\'urgent.')+sec('p','Points à vérifier et rappels','Aucun rappel en attente.')+sec('o','Fiches à compléter','Toutes les fiches sont complètes.')+
 `<div class="hd"><h2>À signaler à Vinci <span>${o||''}</span></h2><button data-a="copy">Copier le message pour Vinci</button></div>`+(v.length?`<ul class="al">${v.map(r=>`<li class="${r.done?'done':''}"><label><input type="checkbox" id="vk-${esc(r.id)}" data-v="${esc(r.id)}" ${r.done?'checked':''}><span>${esc(r.text)}</span></label></li>`).join('')}</ul>`:'<p class="empty">Rien à signaler.</p>')}
const hrow=m=>{const d=new Date(m.at);return `<tr><td class="num">${fd(iso(d))} <span class="mut" style="font-weight:400">${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}</span></td><td><strong>${esc(m.type)}</strong></td><td>${esc(m.who)}</td><td class="num">${esc(m.num)}</td><td class="w2 mut">${esc(m.detail)}${m.par?' · par '+esc(m.par):''}</td></tr>`};
function drawHist(){const q=norm($('#hq').value),a=moves.filter(m=>!q||norm([m.who,m.num,m.type,m.detail].join(' ')).includes(q));
 $('#hist').innerHTML=a.length?`<table><thead><tr><th>Date</th><th>Mouvement</th><th>Titulaire</th><th>Numéro</th><th>Détail</th></tr></thead><tbody>${a.map(hrow).join('')}</tbody></table>`:'<p class="empty">Aucun mouvement.</p>'}
/* Liens avec le suivi du service et Talos.
   Intégrée dans une autre application, la page reçoit {vue:'resume'|'complet',q,aller,n} et n'émet que des compteurs et des dates, jamais de nom ni de numéro. */
let emb=null,ein=null,inN=null,sent='';
function relay(A){if(!ein||!loaded)return;const n=k=>cards.filter(c=>c.st==k).length,red=A.filter(a=>a.l=='r');
 const dates=[...cards.filter(c=>c.st=='pret'&&c.due).map(c=>[c.due,'retour d\'une carte prêtée']),...rems.filter(r=>!r.done&&r.kind!='vinci'&&r.due).map(r=>[r.due,'rappel à traiter'])].slice(0,40);
 const o={app:'parking',rouge:red.length,total:A.length,attr:n('attr'),pret:n('pret'),dispo:n('dispo'),dates},j=JSON.stringify(o);
 if(j!=sent){sent=j;emb?.emit?.(o)}
 if(ein.vue=='resume')$('#res').innerHTML=`<button data-a="ouvrir" ${red.length?'data-m="alertes"':''}><h2>Parking <small>Ouvrir</small></h2><div class="fig"><span class="${red.length?'r':''}"><b>${red.length}</b>${red.length>1?'alertes prioritaires':'alerte prioritaire'}</span><span><b>${o.attr+o.pret}</b>cartes en service</span><span><b>${o.dispo}</b>au coffre</span></div>${red.length?`<ul>${red.slice().sort((a,b)=>RO.indexOf(a.k)-RO.indexOf(b.k)).slice(0,3).map(a=>`<li>${esc(a.t)}</li>`).join('')}</ul>`:'<p class="mut" style="margin:4px 0 0">Rien d\'urgent.</p>'}</button>`}
function recv(x){if(!x||!['resume','complet'].includes(x.vue))return;ein=x;sent='';document.body.classList.toggle('res',x.vue=='resume');document.body.classList.add('emb');
 if(x.vue=='resume'){emb.fit?.(true);if(!loaded)$('#res').innerHTML='<button disabled><h2>Parking</h2><p class="mut" style="margin:0">Chargement…</p></button>'}
 else if(x.n!=inN){inN=x.n;if(typeof x.q=='string'){only='';cat='';$('#q').value=x.q.slice(0,80);location.hash='cartes'}else if(x.aller=='alertes')location.hash='alertes'}
 draw()}
let tlOn=false;async function talos(){if(tlOn||ein||!emb||$('#v-alertes').hidden)return;tlOn=true;
 try{}catch{}}
(async()=>{try{emb=await window.claude?.use?.('embed')}catch{}if(!emb)return;emb.onInput?.(recv);recv(emb.input?.());talos()})();
function draw(){const f=document.activeElement;if(f?.matches?.('#alb input:not([type=checkbox]),#min')){pend=true;return}pend=false;
 const A=alerts(),n=A.length;$('#na').textContent=n;$('#na').hidden=!n;try{if(parent!==window)parent.TALOS_PARKING?.(loaded?A.filter(a=>a.l=='r').length:0)}catch{}drawCards(A);drawAlerts(A);drawHist();relay(A);
 const u=k=>[...new Set(cards.map(c=>c[k]).filter(Boolean))].sort().map(x=>`<option value="${esc(x)}">`).join('');$('#dl-n').innerHTML=u('holder');$('#dl-f').innerHTML=u('role')}
document.addEventListener('focusout',()=>setTimeout(()=>pend&&draw(),250));
function route(){const v=['cartes','alertes','historique'].includes(location.hash.slice(1))?location.hash.slice(1):'cartes';
 for(const k of ['cartes','alertes','historique'])$('#v-'+k).hidden=k!=v;document.querySelectorAll('nav:not(.ext) a').forEach(a=>a.getAttribute('href')=='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));talos()}
addEventListener('hashchange',()=>{route();scrollTo(0,0)});

/* Volet */
let D={};const dlg=$('#dlg');
const inp=(k,t,v,x='',c='')=>`<label class="${c}">${t}<input id="d-${k}" value="${esc(v)}" ${x}></label>`;
const person=(c={})=>inp('holder','Titulaire',c.holder,'required list="dl-n" autocomplete="off" placeholder="NOM Prénom"','l')+inp('role','Fonction',c.role,'list="dl-f" autocomplete="off"','l')+`<label>Catégorie<select id="d-cat">${['','Administration','Élu'].map(x=>`<option value="${x}" ${x==(c.cat||'')?'selected':''}>${x||'À choisir'}</option>`).join('')}</select></label>`+inp('plate','Plaque du véhicule',c.plate,'autocomplete="off" placeholder="AA-123-BB"');
const stock=id=>srt(cards.filter(c=>c.st=='dispo'&&!badNum(c.num)||c.id==id)).map(c=>`<option value="${esc(c.id)}" ${c.id==id?'selected':''}>${esc(c.num+(c.label?' (carte '+c.label+')':''))}</option>`).join('');
const pick=(id,t='Carte à remettre')=>`<label class="l">${t}<select id="d-card" required>${stock(id)||'<option value="">Aucune carte au coffre</option>'}</select></label>`;
function open(m,id){const c=by(id);D={m,id};let t,s='',b;
 if(m=='attr'||m=='pret'){t=m=='attr'?'Attribuer une carte':'Prêter une carte';b=`<form class="f">${pick(id)}${person()}${m=='pret'?inp('due','Date de retour prévue','','type="date"','l'):''}<div class="warn l" id="d-w"></div><button class="pri l">${m=='attr'?'Attribuer':'Prêter'}</button></form>`}
 else if(m=='add'){t='Ajouter une nouvelle carte';s='Elle sera rangée au coffre';b=`<form class="f">${inp('num','Numéro complet de la carte','','required inputmode="numeric" autocomplete="off"','l')}${inp('label','Repère écrit sur la carte, facultatif','','','l')}<div class="warn l" id="d-w"></div><button class="pri l">Ajouter au coffre</button></form>`}
 else if(!c)return;
 else if(m=='lost'){t='Mettre hors service';s=nameOf(c)+' · '+c.num;b=`<form class="f"><label class="l">Motif<select id="d-why">${['Perdue','Volée','Non rendue','Ne fonctionne plus','Carte en double'].map(x=>`<option>${x}</option>`).join('')}</select></label><label class="ck l"><input type="checkbox" id="d-off"> Déjà désactivée chez Vinci</label><button class="pri l">Mettre hors service</button></form>`}
 else if(m=='swap'){t='Remplacer la carte';s=nameOf(c)+' · '+c.num;b=`<form class="f">${pick('','Nouvelle carte')}<label class="l">Pourquoi remplacer l'ancienne<select id="d-why">${['Perdue','Volée','Ne fonctionne plus'].map(x=>`<option>${x}</option>`).join('')}</select></label><button class="pri l">Remplacer</button></form>`}
 else{t=nameOf(c);s=S1[c.st]+' · '+c.num;const B=(a,x,k='',mm='')=>`<button data-a="${a}" data-id="${esc(c.id)}" class="${k}" ${mm?`data-m="${mm}"`:''}>${x}</button>`;
  const h=moves.filter(x=>x.card==c.id),ig=Object.keys(c.ok||{}).filter(k=>c.ok[k]&&VIS[k]);
  b=`<div class="acts">${out(c)?B('back','Rendue au coffre','pri')+B('open','Remplacer la carte','','swap')+B('open','Perdue ou hors service','','lost')+B('left',c.left?'Annuler le départ':'Personne partie'):c.st=='dispo'?B('open','Attribuer','pri','attr')+B('open','Prêter','pri','pret')+B('open','Mettre hors service','','lost'):(c.vinci!='off'?B('off','Désactivée chez Vinci','pri'):'')+B('tosafe','Remettre en service, au coffre')}</div>
  <h3>Fiche</h3><form class="f">${inp('num','Numéro',c.num,'required inputmode="numeric" autocomplete="off"','l')}${out(c)?person(c)+(c.st=='pret'?inp('due','Date de retour prévue',c.due,'type="date"','l'):'')+`<label class="ck l"><input type="checkbox" id="d-np" ${c.ok?.plate?'checked':''}> Pas de véhicule attitré</label>`:inp('label','Nom ou repère',c.label,'','l')}${inp('note','Note',c.note,'maxlength="500"','l')}<div class="warn l" id="d-w"></div><button class="pri l">Enregistrer la fiche</button></form>
  ${ig.length?`<h3>Alertes ignorées</h3><p class="mut">${esc(ig.map(k=>VIS[k]).join(', '))} <button class="lk" data-a="reok" data-id="${esc(c.id)}">Réactiver</button></p>`:''}
  <h3>Historique de la carte</h3>${h.length?`<ul class="hi">${h.map(x=>`<li><strong>${esc(x.type)}</strong> le ${fd(iso(new Date(x.at)))}${x.who?' · '+esc(x.who):''}<br><span class="mut">${esc(x.detail)}</span></li>`).join('')}</ul>`:'<p class="mut">Aucun mouvement depuis la reprise de la liste.</p>'}
  ${out(c)?'':`<h3>Fiche créée par erreur</h3>`+B('del','Supprimer la fiche','dan')}`}
 dlg.innerHTML=`<div class="dh"><div><h2 id="dt">${esc(t)}</h2>${s?`<p>${esc(s)}</p>`:''}</div><button data-a="close">Fermer</button></div><div class="db">${b}</div>`;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;const f=dlg.querySelector(m=='view'?'.acts button':'form input,form select');f?.focus()}
const val=k=>$('#d-'+k)?.value.trim()??'';
const plate=p=>p.toUpperCase().split(/[,;\/]+/).map(x=>{const y=x.replace(/[\s-]/g,'');return /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(y)?y.slice(0,2)+'-'+y.slice(2,5)+'-'+y.slice(5):x.trim()}).filter(Boolean).join(', ');
function check(){const w=$('#d-w');if(!w)return;const n=val('num').replace(/\s/g,''),h=norm(val('holder')),a=[];
 if(n&&cards.some(c=>c.num==n&&c.id!=D.id))a.push('Ce numéro existe déjà.');else if(n&&badNum(n))a.push('Un numéro comporte 9 ou 10 chiffres.');
 if(h){const o=cards.filter(c=>out(c)&&norm(c.holder)==h&&c.id!=D.id);if(o.length)a.push('Cette personne a déjà la carte '+o.map(c=>c.num).join(', ')+'.')}
 w.textContent=a.join(' ')}
dlg.addEventListener('input',check);
dlg.addEventListener('click',e=>{if(e.target==dlg)dlg.close()});
dlg.addEventListener('submit',async e=>{e.preventDefault();const {m,id}=D;let c=by(id),ok;
 const P=()=>({holder:val('holder'),role:val('role'),cat:val('cat'),plate:plate(val('plate'))});
 if(m=='attr'||m=='pret'){c=by(val('card'));if(!c){toast('Aucune carte disponible au coffre.');return}
  const p=P(),due=m=='pret'?val('due'):'';ok=await save([[c,{...BLANK,...p,st:m,due,since:iso()}]],m=='attr'?'Attribuée':'Prêtée',[p.role,p.plate,due&&'retour prévu le '+fd(due)].filter(Boolean).join(' · '),`Carte ${c.num} ${m=='attr'?'attribuée':'prêtée'} à ${p.holder}`);if(ok){sel=m;clear()}}
 else if(m=='add'){const n=val('num').replace(/\s/g,'');if(cards.some(x=>x.num==n)){toast('Ce numéro existe déjà.');return}
  ok=await guard(async()=>{const r=db.collection('cards').doc();await r.set({...BLANK,num:n,label:val('label'),st:'dispo',note:''});await db.collection('moves').add({at:new Date().toISOString(),card:r.id,num:n,who:'',type:'Ajoutée',detail:'Nouvelle carte au coffre'});toast('Carte '+n+' ajoutée au coffre')});if(ok){sel='dispo';clear()}}
 else if(m=='lost'){const w=val('why'),off=$('#d-off').checked;ok=await save([kill(c,w,off)],'Hors service',w,'Carte '+c.num+' hors service'+(off?'':', à désactiver chez Vinci'))}
 else if(m=='swap'){const n=by(val('card'));if(!n){toast('Aucune carte disponible au coffre.');return}const w=val('why'),k=kill(c,w,false);k[1]._t=undefined;
  const p={};for(const f of ['holder','role','cat','plate','due','st','note'])p[f]=c[f]??'';
  ok=await swap(c,n,p,w)}
 else{const n=val('num').replace(/\s/g,'');if(cards.some(x=>x.num==n&&x.id!=id)){toast('Ce numéro existe déjà.');return}
  const p={num:n,note:val('note')};if(out(c))Object.assign(p,P(),c.st=='pret'?{due:val('due')}:{},{ok:{...c.ok,plate:$('#d-np').checked}});else p.label=val('label');
  const N={num:'numéro',holder:'titulaire',role:'fonction',cat:'catégorie',plate:'plaque',due:'date de retour',label:'repère',note:'note'},df=Object.keys(N).filter(k=>k in p&&(p[k]||'')!=(c[k]||''));
  if(!df.length&&!!c.ok?.plate==!!(p.ok?.plate)){dlg.close();return}
  ok=await save([[c,p]],'Fiche modifiée',df.map(k=>N[k]+' : '+((k=='due'?fd(p[k]):p[k])||'vide')).join(' · '),'Fiche enregistrée')}
 if(ok)dlg.close()});
const swap=(c,n,p,w)=>guard(async()=>{const a=strip(c),b=strip(n),k=kill(c,w,false)[1],at=()=>new Date().toISOString();
 await db.doc('cards/'+n.id).set({...b,...p,ok:c.ok||{},left:false,since:iso()});await db.doc('cards/'+c.id).set({...a,...k});
 const r=[db.collection('moves').doc(),db.collection('moves').doc()];
 await r[0].set({at:at(),card:c.id,num:c.num,who:c.holder,type:'Hors service',detail:w+', remplacée par '+n.num});await r[1].set({at:at(),card:n.id,num:n.num,who:c.holder,type:'Attribuée',detail:'Remplace la carte '+c.num});
 toast('Carte remplacée. L\'ancienne est à désactiver chez Vinci.',()=>guard(async()=>{await db.doc('cards/'+c.id).set(a);await db.doc('cards/'+n.id).set(b);for(const x of r)await x.delete();toast('Annulé : tout est revenu comme avant.')}))});
const clear=()=>{$('#q').value='';cat='';only='';location.hash='cartes';draw()};

/* Exports */
const lib=u=>new Promise((y,n)=>{const s=document.createElement('script');s.src=u;s.onload=y;s.onerror=n;document.head.append(s)});
const tables=()=>[['attr',['Titulaire','Fonction','Catégorie','Numéro','Véhicule'],c=>[c.holder,c.role,c.cat,c.num,c.plate]],['pret',['Titulaire','Fonction','Catégorie','Numéro','Véhicule','Retour prévu'],c=>[c.holder,c.role,c.cat,c.num,c.plate,fd(c.due)]],['dispo',['Carte','Situation','Numéro'],c=>[c.label?'Carte '+c.label:'Carte','Au coffre',c.num]],['hs',['Carte','Situation','Numéro'],c=>[c.label||'Carte',(c.why||'')+(c.vinci=='off'?', désactivée':', à désactiver chez Vinci'),c.num]]].map(([k,h,f])=>[ST[k],h,srt(cards.filter(c=>c.st==k)).map(c=>f(c).map(x=>x||''))]);
async function out2(kind){if(!loaded)return toast('Les données ne sont pas encore chargées.');dl??={save:async({filename:f,data:d})=>{const u=URL.createObjectURL(new Blob([d],{type:f.endsWith('.pdf')?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),l=document.createElement('a');l.href=u;l.download=f;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),3e4)}};if(!dl)return toast('Téléchargement indisponible dans cette vue.');
 toast('Préparation du fichier…');let data;const name='Cartes parking Hôtel de Ville '+iso();
 try{if(kind=='xls'){if(!window.XLSX)await lib('xlsx.full.min.js');const wb=XLSX.utils.book_new();for(const [t,h,r] of tables()){const ws=XLSX.utils.aoa_to_sheet([h,...r]);ws['!cols']=h.map((_,i)=>({wch:Math.min(48,Math.max(h[i].length,...r.map(x=>String(x[i]).length))+2)}));XLSX.utils.book_append_sheet(wb,ws,t)}data=XLSX.write(wb,{type:'array',bookType:'xlsx'})}
 else{if(!window.jspdf)await lib('jspdf.umd.min.js');if(!window.jspdf.jsPDF.API.autoTable)await lib('jspdf.plugin.autotable.min.js');
  const d=new jspdf.jsPDF({unit:'mm',format:'a4'});d.setFont('helvetica','bold');d.setFontSize(17);d.text('Parking de l\'Hôtel de Ville : cartes d\'accès',14,17);d.setFont('helvetica','normal');d.setFontSize(10);d.text('Situation au '+fd(iso()),14,23);let y=31;
  for(const [t,h,r] of tables()){if(!r.length)continue;if(y>255){d.addPage();y=18}d.setFont('helvetica','bold');d.setFontSize(13);d.setTextColor(15,112,183);d.text(t+' : '+pl(r.length,'carte'),14,y);d.setTextColor(0);
   d.autoTable({head:[h],body:r,startY:y+2.5,margin:{left:14,right:14,bottom:15},styles:{font:'helvetica',fontSize:9,cellPadding:1.7,lineColor:[215,222,228],lineWidth:.1,textColor:20},headStyles:{fillColor:[15,112,183],textColor:255},alternateRowStyles:{fillColor:[244,248,251]},rowPageBreak:'avoid'});y=d.lastAutoTable.finalY+11}
  const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);d.setFontSize(9);d.setFont('helvetica','normal');d.text('Page '+i+' sur '+n,196,290,{align:'right'})}data=d.output('blob')}
 await dl.save({filename:name+(kind=='xls'?'.xlsx':'.pdf'),data});toast('Fichier prêt')}
 catch(e){if(e?.code!='declined')toast('Le fichier n\'a pas pu être créé. Recommence dans un instant.')}}

/* Actions */
const setRem=(r,p)=>guard(async()=>{const o=strip(r);await db.doc('reminders/'+r.id).set({...o,...p});toast(p.done?'C\'est noté':'Remis dans la liste',()=>guard(async()=>{await db.doc('reminders/'+r.id).set(o);toast('Annulé')}))},true);
document.addEventListener('click',async e=>{const b=e.target.closest('button');
 if(!b){const t=e.target.closest('tr[data-id]');if(t&&!String(getSelection()))open('view',t.dataset.id);return}
 if(b.dataset.c!=null){cat=b.dataset.c;return draw()}
 const {a,id,m}=b.dataset,c=by(id);
 if(a=='sel'){sel=m;$('#q').value='';only='';draw()}
 else if(a=='goal')location.hash='alertes';
 else if(a=='np'){only='np';$('#q').value='';location.hash='cartes';draw()}
 else if(a=='np0'){only='';draw()}
 else if(a=='new'){if(loaded)open(m,'');else toast('Les données ne sont pas encore chargées.')}
 else if(a=='open')open(m||'view',id);
 else if(a=='close')dlg.close();
 else if(a=='undo'){const u=undo;undo=null;u?.()}
 else if(a=='back'){if(await giveBack(c))dlg.close()}
 else if(a=='off'){if(await save([[c,{vinci:'off'}]],'Désactivée','Confirmée chez Vinci','Carte '+c.num+' notée désactivée'))dlg.close()}
 else if(a=='tosafe'){if(await save([[c,{...BLANK,st:'dispo',label:'',why:'',vinci:''}]],'Remise en service','Rangée au coffre'))dlg.close()}
 else if(a=='left'){if(await save([[c,{left:!c.left}]],c.left?'Départ annulé':'Départ signalé',c.left?'':'Carte à récupérer',c.left?'Départ annulé':'Alerte créée : carte à récupérer'))dlg.close()}
 else if(a=='keep'){const g=cards.filter(x=>out(x)&&x.id!=id&&norm(x.holder)==norm(c.holder));save(g.map(x=>kill(x,'Carte en double',false)),'Hors service','Carte en double, '+c.num+' conservée',c.holder+' garde la '+c.num+'. L\'autre est à désactiver chez Vinci.')}
 else if(a=='okdup'){const g=cards.filter(x=>out(x)&&norm(x.holder)==norm(c.holder));save(g.map(x=>[x,{ok:{...x.ok,dup:true}}]),'Cartes confirmées','Plusieurs cartes, situation normale')}
 else if(a=='ok')save([[c,{ok:{...c.ok,[m]:true}}]],'Alerte ignorée',VIS[m]||'');
 else if(a=='reok'){if(await save([[c,{ok:{}}]],'Alertes réactivées',''))dlg.close()}
 else if(a=='quick'){const i=document.getElementById('qi-'+m+'-'+id),v=i.value.trim();if(!v){i.focus();return toast('Remplis d\'abord le champ.')}
  const x=m=='num'?v.replace(/\s/g,''):v;if(m=='num'&&(badNum(x)||cards.some(k=>k.num==x&&k.id!=id)))return toast(badNum(x)?'Un numéro comporte 9 ou 10 chiffres.':'Ce numéro existe déjà.');
  i.blur();save([[c,{[m]:x}]],m=='due'?'Date de retour fixée':'Fiche modifiée',m=='due'?fd(x):{num:'numéro',holder:'titulaire',role:'fonction'}[m]+' : '+x)}
 else if(a=='del'){if(b.dataset.s){const o=strip(c);if(await guard(async()=>{await db.doc('cards/'+id).delete();const r=await db.collection('moves').add({at:new Date().toISOString(),card:id,num:c.num,who:'',type:'Fiche supprimée',detail:c.label||''});toast('Fiche supprimée',()=>guard(async()=>{await db.doc('cards/'+id).set(o);await r.delete();toast('Fiche rétablie')}))}))dlg.close()}else{b.dataset.s=1;b.textContent='Confirmer la suppression'}}
 else if(a=='rdone')setRem(rems.find(r=>r.id==id),{done:true});
 else if(a=='rdel'){const r=rems.find(x=>x.id==id),o=strip(r);guard(async()=>{await db.doc('reminders/'+id).delete();toast('Rappel supprimé',()=>guard(async()=>{await db.doc('reminders/'+id).set(o);toast('Rappel rétabli')}))})}
 else if(a=='copy'){try{await navigator.clipboard.writeText(vinciMsg());toast('Message copié : colle-le dans un mail.')}catch{toast('Copie refusée par le navigateur.')}}
 else if(a=='ouvrir')emb?.emit?.({app:'parking',go:'parking',aller:m||''});
 else if(a=='pdf'||a=='xls')out2(a)});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset?.v){const r=rems.find(x=>x.id==t.dataset.v);if(r)setRem(r,{done:t.checked}).then(k=>k||draw())}
 if(t.id=='min'){const v=Math.max(0,Math.min(99,parseInt(t.value)||0));t.blur();guard(async()=>{await db.doc('settings/main').set({min:v});toast('Seuil enregistré : '+v)})}});
$('#fr').addEventListener('submit',async e=>{e.preventDefault();const t=$('#r-t').value.trim(),d=$('#r-d').value;if(t&&await guard(async()=>{await db.collection('reminders').add({text:t,due:d,kind:'moi',done:false,at:new Date().toISOString()});toast('Rappel ajouté')}))e.target.reset()});
$('#q').addEventListener('input',draw);$('#hq').addEventListener('input',drawHist);

/* Démarrage */
const vals=()=>Object.fromEntries([...document.querySelectorAll('#dlg input,#dlg select,#q,#hq,#r-t,#r-d')].map(e=>[e.id,e.type=='checkbox'?e.checked:e.value]));
const fill=v=>{for(const k in v||{}){const e=document.getElementById(k);if(e)e.type=='checkbox'?e.checked=v[k]:e.value=v[k]}};
window.claude?.hot?.snapshot?.(()=>({sel,cat,only,D:dlg.open?D:null,v:vals()}));
async function start(s){if(s){sel=s.sel||sel;cat=s.cat||'';only=s.only||'';fill(s.v);want=s}
 route();draw();
 const tm=setTimeout(()=>{if(!loaded&&state=='load'){state='slow';draw()}},10000);
 try{if(parent!==window)document.body.classList.add('emb');if((await TALOS.moi).parking)db=await window.claude.use('db')}catch{}
 if(!db){clearTimeout(tm);state='no';return draw()}
 const err=()=>{clearTimeout(tm);if(!loaded){state='err';draw()}else toast('La liaison avec les données est coupée. Recharge la page.')},A=s=>s.docs.map(d=>({...d.data(),id:d.id}));
 db.collection('cards').limit(1000).onSnapshot(s=>{if(s.empty&&s.metadata.fromCache)return;clearTimeout(tm);cards=A(s);loaded=true;draw();if(want?.D){open(want.D.m,want.D.id);fill(want.v)}want=null},err);
 db.collection('reminders').limit(500).onSnapshot(s=>{rems=A(s);draw()},err);
 db.collection('moves').orderBy('at','desc').limit(5000).onSnapshot(s=>{moves=A(s);draw()},err);
 db.collection('sig').onSnapshot(s=>{const L=s.docs.map(d=>({...d.data(),id:d.id})).filter(t=>(t.cat=='badge'||t.lieu=='Parking')&&!t.deleted&&!['resolu','clos','rejete'].includes(t.statut)).sort((a,b)=>b.createdAt-a.createdAt);
  $('#tl').innerHTML=L.length?`<ul class="al">${L.map(t=>`<li><div><strong>${esc(t.sub)}</strong><span class="mut">${esc([t.nom,t.service,'reçu le '+fd(iso(new Date(t.createdAt)))].filter(Boolean).join(' · '))}</span></div></li>`).join('')}</ul>`:'<p class="empty">Aucune demande de carte en cours.</p>'},err);
 db.doc('settings/main').onSnapshot(s=>{if(s.exists&&Number.isFinite(s.data().min)){min=s.data().min;draw()}},err)}
const hot=window.claude?.hot;hot?.ready?hot.ready(start):start(hot?.data);
}
