const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync('docs/app.js','utf8')
assert(!/localStorage|scDemo|changer d’espace|seed\(/i.test(src))
function setup(config){
 const app={},location={hash:'',pathname:'/collecte/'}
 const ctx=vm.createContext({document:{body:{},getElementById:()=>app},location,window:{},URLSearchParams,scrollTo(){}})
 const run=s=>vm.runInContext(s,ctx)
 run(config+'\n'+src)
 return {run,app,view(path){location.hash='#'+path;run('render()');return app.innerHTML}}
}
const empty=setup('const URL_API="",KEY="",CONTACT=""')
assert(!empty.view('signup').includes('<form'))
const {view,run}=setup('const URL_API="https://test.supabase.co",KEY="sb_publishable_123456789012",CONTACT="qa@example.org"')
assert(!view('signup').includes('value="a"'))
for(const p of ['login','signup','forgot','password'])assert(view(p).includes('data-op="'+p+'"'))
for(const role of ['p','d','a']){
 run(`uid='u';r='${role}';me={name:'<iframe>',ok:true,role:r};db={users:{u:me},needs:[],gifts:[],total:0}`)
 assert(!view('home').includes('<iframe>'))
 for(const p of ['gifts','needs','point','profile','campaign','poster','planning','accounts','publish','give'])assert(view(p).includes('<main>'))
 assert.equal(view('accounts').includes('Vérifiez l’identité'),role==='a')
 run("db.needs=[{id:'N',owner:uid,enabled:true,cat:'Pulls',size:'L',left:2,qty:3,received:0}];db.gifts=[{id:'G',owner:uid,need:'N',cat:'Pulls',size:'L',qty:1,good:1,date:'2026-12-01',s:3,rev:3}]")
 for(const p of ['home','request/N','gifts','needs','lot/G'])view(p)
 assert.equal(view('lot/G').includes('Confirmer la réception'),role==='p')
 assert.equal(view('lot/G').includes('Retirer l’attribution'),role==='a')
}
console.log('OK · configuration, accès, écrans, rôles et échappement')
