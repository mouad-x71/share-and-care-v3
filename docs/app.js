
const root=document.getElementById('app'), assets=n=>'assets/'+n+'.webp'
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const icons={home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',heart:'M12 21 4 13C-3 6 6 0 12 7c6-7 15-1 8 6z',box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',shirt:'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3q-4 6-8 0z',pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0q0 4-8 12zM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',user:'M4 21v-2q0-5 8-5t8 5v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',flag:'M5 22V3q4-2 8 0t7 0v11q-3 2-7 0t-8 0',check:'M21 12a9 9 0 1 1-5-8M8 11l4 4 9-10',plus:'M12 4v16M4 12h16',menu:'M3 6h18M3 12h18M3 18h18',swap:'M3 7h17l-4-4M21 17H4l4 4'}
const ico=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[n]}"/></svg>`
const roles={d:'Donateur',p:'Organisme',a:'Équipe'}, status=['Annoncé','Collecté','Trié','Attribué','Reçu','Annulé','Écarté']
const cats=['Manteaux','Pulls','Pantalons','T-shirts','Robes','Vestes','Vêtements de sport','Autres vêtements']
const brand=`<a class="brand" href="#home"><img alt="" src="${assets(0)}">Share & Care</a>`
const date=x=>new Date(x+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'})
const sum=(ds,k='qty')=>ds.reduce((a,d)=>a+Number(d[k]||0),0)

const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(URL_API) &&
  /^sb_publishable_[\w-]{12,}$/.test(KEY) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(CONTACT)
const storageKey='sc:'+URL_API+location.pathname
const toast=document.getElementById('toast')
let db,uid,me,r,session,timer,busy=false,recoveryEmail=''
try { session=JSON.parse(sessionStorage.getItem(storageKey)) } catch {}
function saveSession(s){
  session=s?{access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||Date.now()/1000+s.expires_in}:null
  try {
    if(session)sessionStorage.setItem(storageKey,JSON.stringify(session))
    else sessionStorage.removeItem(storageKey)
  } catch {}
}
function logout(){saveSession(null);db=uid=me=r=null;go('login')}
function msg(x){toast.textContent=x;clearTimeout(timer);timer=setTimeout(()=>toast.textContent='',7000)}
async function api(path,data,access='',method='POST'){
  if(!configured)throw Error('Service indisponible.')
  const ctrl=new AbortController(), timeout=setTimeout(()=>ctrl.abort(),18000)
  try {
    const response=await fetch(URL_API.replace(/\/$/,'')+path,{
      method,signal:ctrl.signal,redirect:'error',
      headers:{apikey:KEY,'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},
      body:JSON.stringify(data)
    })
    const result=await response.json().catch(()=>({}))
    if(!response.ok){
      const messages={invalid_credentials:'E-mail ou mot de passe incorrect.',email_not_confirmed:'Confirmez votre adresse par e-mail.',otp_expired:'Code invalide ou expiré.',weak_password:'Choisissez un mot de passe plus robuste.',same_password:'Choisissez un nouveau mot de passe.',P0002:'Lot modifié. Actualisez la page.',23514:'Vérifiez les valeurs saisies.'}
      const message=response.status===429?'Trop de tentatives. Réessayez plus tard.':result.code==='P0001'?result.message:messages[result.error_code||result.code]
      const err=Error(message||'Opération impossible. Vérifiez vos informations ou contactez l’équipe.')
      err.status=response.status
      throw err
    }
    return result
  } catch(e){
    if(!e.status)throw Error('Connexion interrompue. Actualisez avant de recommencer pour éviter un doublon.')
    throw e
  } finally {clearTimeout(timeout)}
}
async function run(op='read',v={}){
  if(!session)throw Error('Connectez-vous pour continuer.')
  if(session.expires_at<Date.now()/1000+60){
    try{saveSession(await api('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token}))}
    catch(e){if([400,401,403].includes(e.status)){logout();throw Error('Session expirée. Reconnectez-vous.')}throw e}
  }
  try{
    const next=await api('/rest/v1/rpc/sharecare',{op,v},session.access_token)
    if(!next.users?.[next.uid])throw Error('Profil indisponible. Contactez l’équipe.')
    db=next;uid=db.uid;me=db.users[uid];r=me.role
  }catch(e){if(e.status===401)logout();throw e}
}
function accessPage(page){
  const reg=page==='signup',forgot=page==='forgot',change=page==='password'
  const email=field('Adresse e-mail','email',change?recoveryEmail:'','required type="email" autocomplete="email"')
  const password=field(change?'Nouveau mot de passe':'Mot de passe','password','',`required type="password" ${reg||change?'minlength="10" autocomplete="new-password"':'autocomplete="current-password"'}`)
  const notice=`<details><summary>Utilisation de vos données</summary><p>L’équipe utilise votre nom, votre e-mail et votre contact pour organiser la collecte. Le nom des organismes accompagne leurs besoins. Les données sont hébergées sur Supabase. Pour consulter, corriger ou supprimer vos données, écrivez à ${esc(CONTACT)}.</p></details>`
  let content
  if(!configured)content='<h1>Ouverture prochaine</h1><p>Les inscriptions seront disponibles une fois la plateforme configurée.</p>'
  else if(session)content='<h1>Votre espace</h1>'+form('resume','','Ouvrir mon espace')+form('logout','','Se déconnecter')
  else if(forgot||change)content='<h1>Réinitialiser mon mot de passe</h1>'+form(change?'password':'forgot',email+(change?field('Code reçu par e-mail','code','','required inputmode="numeric" autocomplete="one-time-code"')+password:''),change?'Enregistrer':'Recevoir un code')+'<p><a href="#login">Retour à la connexion</a> · <a href="#'+(change?'forgot':'password')+'">'+(change?'Renvoyer le code':'J’ai un code')+'</a></p>'
  else content=`<div class="tabs"><a href="#login" class="${reg?'':'chosen'}">Connexion</a><a href="#signup" class="${reg?'chosen':''}">Inscription</a></div><h1>${reg?'Créer mon compte':'Bienvenue'}</h1><p>${reg?'Les organismes sont vérifiés par l’équipe.':'Connectez-vous pour retrouver votre espace.'}</p>${form(reg?'signup':'login',(reg?select('Je suis','role',[['d','Donateur ou bénévole'],['p','Organisme bénéficiaire']])+field('Nom ou raison sociale','name'):'')+email+password+(reg?'<small>10 caractères minimum</small>':'<a class="link" href="#forgot">Mot de passe oublié ?</a>'),reg?'Créer mon compte':'Se connecter →')}${notice}`
  root.innerHTML=`<main class="access"><div class="cover">${brand}<div><span class="tag">Collecte solidaire de vêtements</span><h2>Donnez avec le cœur,<br><em>partagez le bonheur.</em></h2></div><img src="${assets('hero')}" alt=""></div><section>${content}${configured?'<small class="gap">Besoin d’aide ? '+esc(CONTACT)+'</small>':''}</section></main>`
}

const btn=(url,title,i='',white=false)=>`<a class="btn ${white?'white':''}" href="#${url}">${i?ico(i):''}${title}</a>`
const badge=(t,c=0)=>`<span class="tag c${c}">${esc(t)}</span>`
const icon=(i,c=0)=>`<span class="icon c${c}">${ico(i)}</span>`
const field=(t,n,val='',attr='required maxlength="100"')=>`<label>${t}<input name="${n}" value="${esc(val)}" ${attr}></label>`
const select=(t,n,options)=>`<label>${t}<select required name="${n}">${options.map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select></label>`
const form=(op,body,t,id='',s='')=>`<form data-op="${op}" data-id="${esc(id)}" data-s="${s}">${body}<button class="btn gap">${t}</button></form>`
const panel=(title,body,url='')=>`<section class="card"><div class="row head"><h2>${title}</h2>${url?`<a href="#${url}">Tout voir →</a>`:''}</div>${body}</section>`
const list=(arr,fn)=>arr.map(fn).join('')||'<p>Aucun élément pour le moment.</p>'
const needFor=g=>db.needs.find(n=>n.id===g.need)
const active=n=>!n.closed&&n.left>0&&n.enabled
const bar=(n,total)=>`<div class="bar"><i style="width:${Math.min(100,n/total*100)}%"></i></div>`
function go(path){location.hash=path;render()}
function render(){
document.body.className='';scrollTo(0,0)
let [page,id]=location.hash.slice(1).split('/')
if(!db)return accessPage(page)
let donor=r==='d',partner=r==='p',admin=r==='a'
let nav={home:['Tableau de bord','home'],...(donor?{give:['Faire un don','heart']}:{}),gifts:[donor?'Mes dons':partner?'Mes réceptions':'Gestion des lots','box'],needs:[partner?'Mes besoins':'Besoins des organismes','shirt'],point:['Point de collecte','pin'],campaign:['La campagne','flag'],...(admin?{accounts:['Comptes et accès','user']}:{}),profile:['Mon profil','user']}
let parent={lot:'gifts',request:'needs',publish:'needs',poster:'campaign',planning:'campaign'}[page]||page
if(!Object.hasOwn(nav,parent))page=parent='home'
let ds=db.gifts.filter(g=>admin||(partner?needFor(g)?.owner===uid:g.owner===uid))
let ns=db.needs.filter(n=>!partner||n.owner===uid)
let g=ds.find(g=>g.id===id),n=ns.find(n=>n.id===id)
let giftRow=g=>`<a class="item row" href="#lot/${g.id}"><div class="flex">${icon('shirt',cats.indexOf(g.cat)%4)}<div>${esc(g.cat)} · ${esc(g.size)}<small>${partner?g.good:g.qty} pièces · ${date(g.date)}</small></div></div>${badge(status[g.s],g.s)} ›</a>`
let needRow=n=>`<a class="item row" href="#request/${n.id}"><div>${esc(n.cat)} · ${esc(n.size)}<small>${esc(n.org)}</small></div>${badge(!n.enabled?'Suspendu':n.closed?'Fermé':!n.left?'Couvert':n.left+' à pourvoir')} ›</a>`
let progress=panel('Objectif collectif',`<div class="row"><div><b class="number">${db.total}</b> / 200 vêtements</div>${badge(Math.floor(db.total/2)+' %')}</div>${bar(db.total,200)}<small>Pièces collectées avant le tri</small>`)
let title=nav[parent]?.[0]||'Choisir un espace',body='',back=''
let cta=donor?btn('give','Faire un don','plus'):partner?btn('publish','Publier un besoin','plus'):btn('gifts','Gérer les lots','box')
if(page==='home'){
title='Bonjour, '+esc(me.name)
let stats=donor?[['box',ds.filter(g=>g.s!==5).length,'Dons enregistrés'],['shirt',sum(ds.filter(g=>[1,2,3,4,6].includes(g.s))),'Pièces déposées'],['heart',sum(ds.filter(g=>g.s===4),'good'),'Pièces remises']]:partner?[['shirt',ns.filter(active).length,'Besoins ouverts'],['box',ds.filter(g=>g.s===3).length,'Lots à recevoir'],['check',sum(ds.filter(g=>g.s===4),'good'),'Pièces reçues']]:[['box',sum(ds.filter(g=>g.s===1)),'Pièces à trier'],['shirt',sum(ds.filter(g=>g.s===2),'good'),'Pièces en stock'],['check',sum(ds.filter(g=>g.s===4),'good'),'Pièces remises']]
body=`<div class="hero"><img alt="" src="${assets('hero')}"><span class="tag">● &nbsp; Collecte solidaire de vêtements</span><h2>Donnez avec le cœur,<br><em>partagez le bonheur.</em></h2>${cta}</div><div class="stats">${stats.map(([i,v,t],j)=>`<a href="#${partner?['needs','gifts/3','gifts/4'][j]:admin?['gifts/1','gifts/2','gifts/4'][j]:j===2?'gifts/4':'gifts'}" class="card tile flex">${icon(i,j)}<div><strong>${v}</strong><small>${t}</small></div></a>`).join('')}</div><div class="two">${panel(donor?'Mes derniers dons':nav.gifts[0],list(ds.slice(0,3),giftRow),'gifts')}<div>${progress}<div class="gap">${panel('Besoins ouverts',list(ns.filter(active).slice(0,2),needRow),'needs')}</div></div></div>`
}


else if(page==='gifts'){
let filter=Number(id)
body=`<div class="flex wrap head"><a href="#gifts">Tous</a>${status.map((t,i)=>partner&&![3,4].includes(i)?'':`<a href="#gifts/${i}" class="tag ${filter===i?'done':''}">${t}</a>`).join('')}</div>`+
(donor?cta:'')+'<label>Rechercher par référence, taille ou catégorie<input type="search" id="search"></label><div class="card" id="results">'+list(ds.filter(g=>!id||g.s===filter),giftRow)+'</div><p hidden id="empty">Aucun résultat.</p>'
}
else if(page==='lot'&&g){
back='gifts';title=esc(g.cat)+' · '+esc(g.size)
let s=g.s,target=needFor(g),matches=ns.filter(n=>active(n)&&n.cat===g.cat&&n.size===g.size&&n.left>=g.good)
let action=(j,t,b='')=>form('step',b,t,g.id,j)
let controls=admin&&s===0?action(1,'Confirmer la collecte','<p>Vérifiez la quantité, la taille et la catégorie. En cas d’écart, annulez le lot et demandez une nouvelle déclaration.</p>'):admin&&s===1?action(2,'Enregistrer le tri',field('Pièces en bon état après contrôle','good',g.qty,'required type="number" min="0" max="'+g.qty+'"')+'<small>Les autres pièces seront écartées. Saisissez 0 pour écarter tout le lot.</small>'):admin&&s===2?(matches.length?action(3,'Attribuer le lot',select('Besoins compatibles','need',matches.map(n=>[n.id,n.org+' · '+n.left+' à pourvoir']))):'<p>Aucun besoin ouvert ne correspond à la taille, à la catégorie et au volume du lot entier.</p>'+btn('needs','Consulter les besoins')):partner&&me.ok&&s===3?action(4,'Confirmer la réception','<p>Confirmez uniquement après avoir reçu toutes les pièces attribuées.</p>'):donor&&s===0?btn('point','Où déposer mon don ?','pin'):''
if(!partner&&s===0)controls+=action(5,'Annuler ce don')
if(admin&&s===3)controls+=action(2,'Retirer l’attribution')
let contact=u=>u?`<p>${esc(u.name)}<small>${esc(u.contact||u.email||'Contact non renseigné')}</small></p>`:''
body='<div class="two">'+panel(g.id,`${badge(status[s],s)}<p>Déclaré le ${date(g.date)} · ${g.qty} pièces</p>${[2,3,4,6].includes(s)?'<b>'+g.good+' retenues · '+(g.qty-g.good)+' écartées</b>':''}${target?'<p>Destinataire · '+esc(target.org)+'</p>':''}${admin?contact(db.users[g.owner])+contact(db.users[target?.owner]):''}${controls}`)+panel('Parcours du lot',(s===5?[0,5]:s===6?[0,1,6]:[0,1,2,3,4]).map(j=>`<div class="step"><span class="avatar ${j<=s?'done':''}">${j<=s?'✓':j+1}</span>${status[j]} ${g.dates?.[j]?'<small class="when">'+date(g.dates[j])+'</small>':''}</div>`).join(''))+'</div>'
}
else if(page==='needs')body=(partner?cta:'')+'<div class="card gap">'+list(donor?ns.filter(active):ns,needRow)+'</div>'
else if(page==='request'&&n){
back='needs';title=esc(n.org)
body=panel(esc(n.cat)+' · '+esc(n.size),badge(active(n)?'Ouvert':n.closed?'Fermé':n.left?'Suspendu':'Couvert')+`<p>${n.qty} pièces demandées · ${n.left} à pourvoir · ${n.qty-n.left-n.received} en attente de remise · ${n.received} reçues</p>${bar(n.qty-n.left,n.qty)}`+(donor&&active(n)?btn('give/'+n.id,'Proposer un don','heart'):admin||partner&&me.ok?form('close','',n.closed?'Rouvrir le besoin':'Fermer le besoin',n.id):''))
if(admin&&active(n))body+='<br>'+panel('Lots compatibles',list(ds.filter(g=>g.s===2&&g.cat===n.cat&&g.size===n.size&&g.good<=n.left),giftRow))
}
else if(page==='give'||page==='publish'&&partner){
back=donor?'gifts':'needs';title=donor?'Faire un don':'Publier un besoin'
let sizes=['Naissance','3 mois','6 mois','12 mois','18 mois',...Array.from({length:15},(_,i)=>(i+2)+' ans'),'XS','S','M','L','XL','XXL','3XL','Taille unique']
let choice=(t,k,a)=>select(t,k,[[n?.[k]||'',n?.[k]||'Choisir…'],...a.filter(x=>x!==n?.[k]).map(x=>[x,x])])
body=partner&&!me.ok?btn('profile','Compléter mon profil'):panel('Vêtements',form(donor?'gift':'need','<p>Créez un lot par catégorie et par taille. '+(donor?'Privilégiez de petits lots. L’équipe choisira le destinataire après le tri.':'Le nom de votre organisme sera visible par les donateurs.')+'</p>'+choice('Catégorie','cat',cats)+choice('Taille','size',sizes)+field('Nombre de pièces','qty',1,'type="number" required min="1" max="1000"')+(donor?'<label><input required type="checkbox"> Mes vêtements sont propres et en bon état.</label>':''),donor?'Enregistrer mon don':'Publier le besoin'))
}
else if(page==='point')body=panel('Adresse, horaires et contact',admin?form('info',`<label>Informations visibles par tous les membres<textarea required maxlength="1500" name="info">${esc(db.info)}</textarea></label>`,'Enregistrer'):`<p class="pre">${esc(db.info||'Le lieu sera communiqué par l’équipe. Attendez sa publication avant de vous déplacer.')}</p>${btn('gifts',nav.gifts[0],'box')}`)
else if(page==='campaign'){
body=`<div class="two"><div>${panel('Un vêtement, un sourire',`<img width="96" src="${assets(2)}" alt="Share & Care"><p>Nous collectons des vêtements pour les familles en difficulté, les enfants orphelins et les personnes en situation de précarité. Les organismes partenaires assurent le relais auprès des bénéficiaires.</p><b>Les objectifs sur 30 jours</b><p>Sensibiliser 100 étudiants, collecter au moins 200 vêtements, tout trier en 4 jours et remettre les pièces retenues en 3 jours.</p>${btn('planning','Planning et budget','flag',true)}`)}<br>${progress}</div><a href="#poster"><img class="full" src="${assets(3)}" alt="Ouvrir l’affiche de la collecte">Voir et télécharger l’affiche →</a></div>`
}
else if(page==='poster'){back='campaign';title='Affiche de campagne';body=`<a class="btn" href="${assets(3)}" download="Share-Care.webp">Télécharger l’affiche</a><br><img class="full narrow gap" src="${assets(3)}" alt="Collecte solidaire de vêtements">`}
else if(page==='planning'){back='campaign';title='Planning et budget';body=panel('Calendrier prévisionnel','<p>J1–7 · Préparation<br>J8–14 · Collecte et relances<br>J15–18 · Tri et préparation de la remise<br>J19–21 · Distribution<br>J22–26 · Bilan<br>J27–30 · Marge de sécurité</p><img class="full" alt="Diagramme de Gantt" src="'+assets(4)+'">')+'<br>'+panel('Budget prévu · 2 925 DH','Affiches 225 DH · Flyers 250 DH · Sacs 1 000 DH · Cartons 850 DH · Transport 400 DH · Matériel de tri 200 DH')}
else if(page==='profile')body=panel(roles[r],form('profile',field('Nom ou raison sociale','name',me.name)+field('Ville et contact pour la coordination','contact',me.contact)+'<small>Coordonnées visibles par votre compte et l’équipe. Le nom des organismes accompagne leurs besoins. Tout changement du nom ou du contact de l’organisme nécessite une nouvelle validation.</small>','Enregistrer'))+'<br>'+(form('logout','','Se déconnecter'))
else if(page==='accounts')body='<p>Vérifiez l’identité de chaque organisme avant de lui ouvrir l’accès. Une suspension bloque les nouvelles attributions et les confirmations.</p><div class="grid">'+Object.entries(db.users).map(([k,u])=>panel(esc(u.name),badge(roles[u.role])+`<p>${esc(u.contact||'Contact non renseigné')}<small>${esc(u.email)}</small></p>`+(u.role==='p'?badge(u.ok?'Validé':'Accès restreint',u.ok?0:1)+form('allow','',u.ok?'Suspendre':'Valider l’organisme',k):''))).join('')+'</div>'
else body=btn('home','Retour au tableau de bord')
document.title=(nav[parent]?.[0]||'Espaces')+' · Share & Care'
root.innerHTML=`<div class="shade"></div><aside>${brand}<div class="label">ESPACE ${roles[r].toUpperCase()}</div><nav>${Object.entries(nav).map(([k,[t,i]])=>`<a href="#${k}" class="${k===parent?'active':''}">${ico(i)}${t}</a>`).join('')}</nav><br><a class="promo" href="#poster"><div class="art"></div>L’affiche de la collecte ↗</a></aside><div class="main"><header><div class="flex"><button aria-label="Menu" class="menu btn white">${ico('menu')}</button><b>${roles[r]}</b><span class="desktop"> / &nbsp; ${nav[parent]?.[0]||'Espaces'}</span></div><div class="flex">${'<button class="btn white" id="reload">Actualiser</button>'}<a class="avatar" aria-label="Mon profil" href="#profile">${esc(me.name.slice(0,1).toUpperCase())}</a></div></header><main>${partner&&!me.ok?'<p>Accès restreint. Complétez votre profil pour permettre à l’équipe de vérifier votre organisme.</p>':''}${back?'<a class="link" href="#'+back+'">← '+nav[back][0]+'</a>':''}<h1>${title}</h1><div class="${['give','publish','profile','point','request'].includes(page)?'narrow':''}">${body}</div></main></div>`
}


async function guard(fn){
if(busy)return
busy=true;root.inert=true;root.setAttribute('aria-busy','true')
try{await fn()}catch(e){msg(e.message)}finally{busy=false;root.inert=false;root.removeAttribute('aria-busy')}
}
root.onclick=e=>{
if(e.target.closest('.menu,.shade'))document.body.classList.toggle('open')
let a=e.target.closest('a')
if(a&&a.hash===location.hash)document.body.className=''
if(e.target.id==='reload')guard(async()=>{await run();render();msg('Données actualisées')})
}
root.oninput=e=>{
if(e.target.id!=='search')return
let count=0
for(let a of document.querySelectorAll('#results a')){
let show=(a.textContent+a.hash).toLowerCase().includes(e.target.value.trim().toLowerCase())
a.style.display=show?'':'none';count+=show}
document.getElementById('empty').hidden=count>0
}
root.onsubmit=e=>{
e.preventDefault()
let {op,id,s}=e.target.dataset,v=Object.fromEntries(new FormData(e.target))
if(Object.values(v).some(x=>!x.trim()))return msg('Complétez les champs.')
guard(async()=>{

if(op==='logout'){
 const access=session?.access_token
 logout()
 if(access)await api('/auth/v1/logout?scope=local',{},access).catch(()=>msg('Session effacée de cet onglet. Révocation serveur non confirmée.'))
 return
}
if(op==='resume'){await run();return go('home')}
if(op==='forgot'){
 await api('/auth/v1/recover',{email:v.email})
 recoveryEmail=v.email;go('password')
 return msg('Si un compte existe, un code vous sera envoyé.')
}
if(op==='password'){
 const result=await api('/auth/v1/verify',{type:'recovery',email:v.email,token:v.code.trim()})
 try{await api('/auth/v1/user',{password:v.password},result.access_token,'PUT')}
 catch(e){go('forgot');throw Error(e.message+' Demandez un nouveau code.')}
 finally{await api('/auth/v1/logout?scope=global',{},result.access_token).catch(()=>{})}
 recoveryEmail='';go('login');return msg('Mot de passe modifié. Reconnectez-vous.')
}
if(op==='signup'||op==='login'){
 const {email,password,name,role}=v
 const res=await api('/auth/v1/'+(op==='signup'?'signup':'token?grant_type=password'),{email,password,...(name?{data:{name,role}}:{})})
 if(!res.access_token){go('login');return msg('Consultez votre e-mail pour confirmer votre inscription.')}
 saveSession(res);render();await run();return go('home')
}

if(['step','allow','close'].includes(op)&&!e.target.dataset.ready){
 e.target.dataset.ready=1
 e.target.querySelector('button').textContent='Confirmer'
 let cancel=document.createElement('button')
 cancel.type='button';cancel.className='btn white';cancel.textContent='Retour';cancel.onclick=render
 e.target.append(' ',cancel)
 return
}
if(id)v.id=id
if(op==='step'){
const current=db.gifts.find(g=>g.id===id)
v.prev=current.s;v.rev=current.rev
v.s=v.good!==undefined&&+v.good===0?6:+s
}
if(op==='allow'){v.ok=!db.users[id].ok;v.verified=db.users[id].name;v.contact=db.users[id].contact}
if(op==='close')v.closed=!db.needs.find(n=>n.id===id).closed
await run(op,v)
go(op==='gift'?'lot/'+db.gifts[0].id:op==='need'?'request/'+db.needs[0].id:op==='profile'?'home':location.hash.slice(1))
msg(op==='gift'?'Don annoncé. Gardez la référence pour le dépôt.':'Enregistré')
})
}
window.onhashchange=render

const callback=new URLSearchParams(location.hash.slice(1))
if(callback.has('access_token')||callback.has('error')){
 history.replaceState(null,'',location.pathname+'#login')
 msg(callback.has('error')?'Lien expiré ou invalide. Contactez l’équipe.':'Adresse confirmée. Connectez-vous.')
}
render()
if(configured&&session)guard(async()=>{await run();render()})
