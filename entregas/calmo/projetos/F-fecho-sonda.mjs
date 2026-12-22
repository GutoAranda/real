// Sonda do fecho (Kaká): F6-B1, F6-B2, F6-L1 e F6-L2 com números diferentes dos do teste, e o caso aberto (item 1 de PENDENCIAS.md). Dados inventados.
// Uso: node entregas/calmo/projetos/F-fecho-sonda.mjs   As linhas ERRADO são do caso aberto.
import { pathToFileURL } from 'node:url';
const R=new URL('../../../web/src/',import.meta.url).href, A=pathToFileURL((process.env.ARANDA_DIR||'/home/user/gutoaranda/treinos-custo')+'/web/src/data/').href;
const {weekInfo,umPorRef,mergeDoc,stampDoc}=await import(R+'logic.js'); const {aplicar,decidir,casarFila,filaNaSemana,responder}=await import(R+'of.js'); const {aplicarCustos}=await import(A+'real.js');
const H='2027-01-13',O={today:H,agora:1},id=n=>'00000000-0000-4000-8000-00000000000'+n;
const base=(renda,plan,x={})=>({cfg:{income:[{id:'i',name:'S',v:renda,day:5}],ws:1,rules:{},closes:{'2027-01-04':{to:'zero',at:'2027-01-11',v:0}}},fixed:[],goals:[],plan,entries:[],of:{ini:'2027-01-01',cur:{},fila:[],visto:{},esp:{},rend:{},nao:{},plc:{}},...x});
const it=(n,v,nm)=>({id:id(n),d:'2027-01-12',v,t:'out',n:nm,m:'grupo',ref:'aaaaaaaaaaa1',tp:'conta',st:'ok'});
const lin=(n,v,nm)=>({of:id(n),d:'2027-01-12',v,dir:'out',desc:nm,st:'ok',op:'',parc:null,meu:false,amb:false,ref:'aaaaaaaaaaa1',tipo:'conta'});
const sobra=e=>Math.round(weekInfo({...e,conferir:(a,b)=>filaNaSemana(e.of,a,b,e.plan,e.fixed)},H,H).sobra*100)/100;
const p=(nome,esp,ob)=>console.log(Math.abs(esp-ob)<.005?'ok    ':'ERRADO',nome,'| esperado',esp,'| obtido',ob);
// renda 4.340/31*7 = 980
for(const [nm,g] of [['outro grupo','lazer'],['sem grupo',undefined]]){ let e=base(4340,[{id:'v',src:'livre',name:'Oculos',d:'2027-01-15',v:312.4,...(g?{g}:{})}]); e.of.fila=[it(1,37.65,'OTICA EXEMPLO'),it(2,312.4,'OTICA EXEMPLO')]; e=casarFila(e,{today:H}); p('B1 '+nm+' antes',629.95,sobra(e)); const r=responder(e,id(1),{tipo:'grupo',g:'saude'},O).estado; p('B1 '+nm+' depois de responder 37,65',629.95,sobra(r)); p('B1 '+nm+' "e o plano"',629.95,sobra(responder(r,id(2),{tipo:'plano',plan:'v',g:'saude'},O).estado)); p('B1 '+nm+' "e outra coisa"',317.55,sobra(responder(r,id(2),{tipo:'grupo',g:'saude'},O).estado)); }
const chega=(plan,v)=>{const e=base(4340,plan); e.cfg.rules={'mercearia exemplo':'comida'}; return aplicar(e,decidir(e,[lin(1,v,'MERCEARIA EXEMPLO')],{today:H}),O).estado};
const tar=v=>({id:'ar-55',src:'aranda',ref:55,name:'Tarefa',d:'2027-01-14',v});
p('B2 custo 23,70 e gasto 23,70 ensinado',956.3,sobra(chega([tar(23.7)],23.7)));
p('B2 custo 100, gasto 104 (dentro de 5%)',876,sobra(chega([tar(100)],104)));
p('B2 custo 100, gasto 94 (fora de 5%: dois gastos)',786,sobra(chega([tar(100)],94)));
// ABERTO: gasto entrou antes, plano chega depois
for(const [nm,pl] of [['custo do Aranda sem grupo',tar(23.7)],['plano livre MESMO grupo',{id:'x',src:'livre',name:'Merc',d:'2027-01-14',v:23.7,g:'comida'}]]){let e=chega([],23.7); const e2=casarFila({...e,plan:[pl]},{today:H}); p('ORDEM INVERSA: gasto entrou sozinho, depois chega '+nm,956.3,sobra(e2)); console.log('   fila',e2.of.fila.length,'lancamentos',e2.entries.length); const e3=aplicar(e2,decidir(e2,[lin(1,23.7,'MERCEARIA EXEMPLO')],{today:H}),O).estado; console.log('   depois de nova busca:',sobra(e3),'fila',e3.of.fila.length);}
// L1 / L2
const T=1_800_000_000_000, ped=(v,at)=>({55:{v,name:'Tarefa',d:'2027-01-14',at}}), n=()=>'sorteado';
const vs=d=>JSON.stringify(d.items.map(x=>[x.id,x.v]));
const ar=aplicarCustos({items:[]},ped(82.3,T),T+5,n).doc, re=stampDoc({items:[],u:1},{items:[{...tar(118.9)}]},T+100);
console.log('L1 Aranda 82,30 depois Real 118,90:',vs(umPorRef(mergeDoc(ar,re))),vs(umPorRef(mergeDoc(re,ar))),'(esperado 118.9)');
const ar2=aplicarCustos({items:[]},ped(82.3,T+200),T+205,n).doc; console.log('L1 Real 118,90 depois Aranda 82,30:',vs(umPorRef(mergeDoc(ar2,re))),vs(umPorRef(mergeDoc(re,ar2))),'(esperado 82.3)');
const tirado=stampDoc(ar,{...ar,items:[]},T+300); console.log('L2 tirado no Real, reenvio do pedido antigo:',vs(aplicarCustos(tirado,ped(82.3,T),T+400,n).doc??tirado),'(esperado [])'); console.log('L2 posto de novo depois:',vs(aplicarCustos(tirado,ped(64.15,T+500),T+505,n).doc),'(esperado 64.15)');
