// Bia: conta própria, sem usar nada do sorteio. Soma dezembro, janeiro e fevereiro: 3 x renda - (cada compra de verdade UMA vez) - (cada conta sem compra, uma vez por mês).
// Uso: node entregas/calmo/qa/kk1-oraculo.mjs [casos] [semente] [iguais]. "iguais": o valor à mão é sempre o do banco. Sai com 1 se houver caso errado. Banco + à mão sem conta criada não é cobrado (limite antigo, D3).
const R=process.env.REAL_DIR||new URL('../../..',import.meta.url).pathname;const L=await import(R+'/web/src/logic.js'),O=await import(R+'/web/src/of.js');
const N=+process.argv[2]||20000,SEM=+process.argv[3]||1,DIF=process.argv[4]!=='iguais';
const H='2027-01-20',o={today:H,agora:9},tx=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`,c=v=>Math.round(v*100);
const YMS=['2026-12','2027-01','2027-02'],NOMES=['Luz','Agua','Escola'];
let a;const f=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296},p=x=>f()<x,i=(x,y)=>x+Math.floor(f()*(y-x+1)),de=l=>l[i(0,l.length-1)];
const left=e=>YMS.reduce((s,ym)=>s+c(L.monthPace({...e,conferir:(x,y)=>O.bancoNaSemana(e,x,y),conferirMes:m=>O.bancoNoMes(e,m)},ym,H).left),0);
const rev=e=>O.casarFila(e,{today:H});
const tipos=new Map();const bad=(k,S,t)=>{if(!tipos.has(k))tipos.set(k,[]);tipos.get(k).push([S,t])};let passos=0,resp=0;
for(let n=0;n<N;n++){a=(SEM*7919*100003+n*2654435761)>>>0;
 const ws=de([0,1]),K=i(1,3),contas=[],ev=[],real=[];
 for(let k=0;k<K;k++){const v=c(100+k*150+i(0,40)+i(0,99)/100)/100,kind=de(['conta','conta','assinatura','parcela']),day=i(1,28),ct={id:'f'+k,kind,name:NOMES[k],v,day,first:'2026-12',off:false,paid:{},...(kind==='parcela'?{n:12}:{})};contas.push(ct);ev.push({t:'c',k});
  const ym='2027-01',due=`${ym}-${String(day).padStart(2,'0')}`,temM=p(.7),temB=p(.5);if(!temM&&!temB)continue;
  const tol=Math.max(2,v*.05)*.9,perto=()=>kind==='parcela'&&p(.5)?v:c(v+(f()*2-1)*tol)/100,mv=p(.4)?v:perto(),bv=temM&&(!DIF||p(.5))?mv:perto(),d=L.addDays(due,i(-4,4)),db=p(.6)?d:L.addDays(due,i(-4,4));if(d>H&&temB)continue;
  const r={k,vals:[],n:real.length+1};if(temM)r.vals.push(mv),ev.push({t:'m',r,v:mv,d,nome:de(['',NOMES[k],'Coisa'])});if(temB&&db<=H&&db>='2027-01-01')r.vals.push(bv),ev.push({t:'b',r,v:bv,d:db});if(r.vals.length)real.push(r);r.md=d;r.bd=db;r.mv=mv;r.bv=bv;r.temM=temM;}
 for(let k=i(0,2);k>0;k--){const v=c(700+real.length*61+k*200+i(0,40))/100,r={k:-1,vals:[v],n:real.length+1};real.push(r);ev.push({t:'m',r,v,d:`2027-01-${String(i(2,20)).padStart(2,'0')}`,nome:'Coisa'})}
 for(let j=ev.length-1;j>0;j--){const q=i(0,j);[ev[j],ev[q]]=[ev[q],ev[j]]}
 const on=ev.some(x=>x.t==='b')||p(.5);
 let e={cfg:{income:[{id:'i',name:'S',v:4650,day:5}],ws,rules:{'luz exemplo':'casa','agua exemplo':'casa','escola exemplo':'casa'},closes:{}},fixed:[],goals:[],plan:[],entries:[],of:{ini:on?'2027-01-01':'',cur:{},fila:[],visto:{},esp:{},rend:{},nao:{},plc:{}}};
 const chegou=new Map(),criada=new Set(),log=[];
 const conf=(quando)=>{passos++;let lo=3*465000,hi=lo;for(const k of criada){const base=c(contas[k].v),r=real.find(x=>x.k===k&&chegou.get(x)?.length);if(r){const l=chegou.get(r).map(c);lo-=2*base+Math.max(base,...l);hi-=2*base+Math.min(base,...l)}else{lo-=3*base;hi-=3*base}}
  for(const r of real){const l=chegou.get(r);if(!l?.length||criada.has(r.k))continue;if(l.length>1)return true;lo-=Math.max(...l.map(c));hi-=Math.min(...l.map(c))}
  const x=left(e);if(x<lo-1||x>hi+1){const falta=hi-x>0?hi-x:lo-x;const rr=real.filter(r=>criada.has(r.k)&&chegou.get(r)?.length>1);const df=rr.some(r=>r.mv!==r.bv),lg=rr.some(r=>Math.abs(L.dayDiff(r.md,r.bd))>3);bad(`${quando}: ${x<lo?'conta a mais':'some dinheiro'} | trio com valores ${df?'diferentes':'iguais'}, ${lg?'mais de 3 dias':'ate 3 dias'}${rr.length?'':' (sem trio)'}`,n,`${log.join(' ; ')} => app ${x/100}, certo ${lo/100}..${hi/100}, perguntas ${JSON.stringify(O.jaEntrou(e).map(q=>[q.conta||q.mao,q.v]))}, fila ${e.of.fila.map(z=>z.m)}`);return false}return true};
 let ok=true;const quemE=(id)=>real.find(r=>tx(r.n)===id);
 const responde=()=>{const q=O.jaEntrou(e)[0],fi=e.of.fila[0];if(!q&&!fi)return false;resp++;let y;
  if(fi){const r=quemE(fi.id),m=e.entries.find(z=>z.id==='m'+r.n&&!z.of);y=O.responder(e,fi.id,m?{tipo:'mesmo',entry:m.id}:fi.m==='dup'?{tipo:'outro'}:criada.has(r.k)?{tipo:'fixa',id:'f'+r.k,ym:'2027-01'}:{tipo:'grupo',g:'casa'},o)?.estado;log.push(`fila ${fi.m}: ${m?'mesmo':'...'}`)}
  else{const x=e.entries.find(z=>z.id===q.entry),r=x.id[0]==='m'?real[+x.id.slice(1)-1]:quemE(x.of),sim=q.conta?q.conta==='f'+r.k&&q.ym==='2027-01':q.mao==='m'+r.n;y=O.responderJaEntrou(e,q,sim?'mesmo':'outro',o);log.push(`${q.conta||q.mao} ${q.ym||''} ${q.v}: ${sim?'mesmo':'outro'}`)}
  if(!y){bad('recusada',n,log.join(' ; '));return false}e=rev(y);return true};
 for(const x of ev){
  if(x.t==='c'){criada.add(x.k);e=rev({...e,fixed:p(1)?[...e.fixed,contas[x.k]]:0});log.push(`conta ${contas[x.k].kind} ${contas[x.k].v} dia ${contas[x.k].day}`)}
  if(x.t==='m'){e=rev({...e,entries:[...e.entries,{id:'m'+x.r.n,d:x.d,v:x.v,g:'casa',n:x.nome,t:'out'}]});chegou.set(x.r,[...(chegou.get(x.r)||[]),x.v]);log.push(`mao ${x.v} em ${x.d} "${x.nome}"`)}
  if(x.t==='b'){e=rev(O.aplicar(e,O.decidir(e,[{of:tx(x.r.n),d:x.d,v:x.v,dir:'out',desc:`${NOMES[x.r.k].toUpperCase()} EXEMPLO`,st:'ok',op:'',parc:null,meu:false,amb:false,ref:'aaaaaaaaaaa1',tipo:'conta'}],{today:H}),o).estado);chegou.set(x.r,[...(chegou.get(x.r)||[]),x.v]);log.push(`banco ${x.v} em ${x.d}`)}
  if(!(ok=conf('esperando')))break; if(p(.3)){responde();if(!(ok=conf('depois de responder')))break}}
 if(ok){for(let j=0;j<20&&responde();j++);conf('no fim')}
}
console.log(`${N} casos, ${passos} conferências, ${resp} respostas`);for(const [k,l] of tipos){console.log(`${l.length} x ${k}`);for(const [n,t] of l.sort((x,y)=>x[1].length-y[1].length).slice(0,4))console.log(`   caso ${n}: ${t}`)}
process.exit(tipos.size ? 1 : 0);
