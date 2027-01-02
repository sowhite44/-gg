const fs=require('fs'),L=require('./lab.js');let T=[];for(let p=0;p<4;p++)for(const x of JSON.parse(fs.readFileSync((process.env.DATA||'./data')+'/pool'+p+'.json')))T.push(x);
const opt={cut:0};const mk=(...k)=>{const s=new Set(k);return T.filter(x=>s.has(x.g+' '+x.s)).sort((a,b)=>a.t-b.t)};
const N='NAS100USD',SP='SPX500USD',B='BTCUSD',W='WTICOUSD',X='XAUUSD',D='DE30EUR';
const P={'NAS':['n3 '+N],'NAS+SPX':['n3 '+N,'n3 '+SP],'NAS+SPX тісн.стоп':['n2 '+N,'n2 '+SP],'NAS+BTC':['n3 '+N,'o30 '+B],'NAS+SPX+BTC':['n3 '+N,'n3 '+SP,'o30 '+B],'NAS+SPX+BTC+тренд':['n3 '+N,'n3 '+SP,'o30 '+B,'t50w '+W,'t50w '+X],'NAS+SPX+BTC+DE30+тренд':['n3 '+N,'n3 '+SP,'o30 '+B,'n3 '+D,'t50w '+W,'t50w '+X]};
const cap=s=>s===B?1.9:/XAU/.test(s)?8:/WTI/.test(s)?5:12;
// одна фаза: старт t0 (с), ціль tg; повертає результат і день
function phase(A,i0,t0,tg,risk,cm,maxd=1e9){let eq=0,q=Math.floor(t0/3600),i=i0,open=[],day=-1,ds=0,days=new Set(),n=0;const H=q+maxd*24;
 for(;q<H;q++){if(!open.length){if(i>=A.length)return{r:'open',n,eq};const k=Math.floor(A[i].t/3600);if(k>q){q=k;if(q>=H)break}}
  const d=Math.floor((q+2)/24);if(d!==day){day=d;ds=eq}
  while(i<A.length&&Math.floor(A[i].t/3600)<=q){const x=A[i++],ex=(cm-1)*L.COST[x.s]/x.k;let rest=0;for(const o of open)rest+=o.w*Math.max(0,1.05+o.p);
   const room=Math.min(eq-rest-(ds-.045*(1+ds)),eq-rest+.097)/1.1,w=Math.min(risk*(opt.cut&&eq<-opt.cut?.5:1),room,cap(x.s)*x.k/1e4);if(w<risk*.25)continue;open.push({x,w,p:0,j:0,ex});days.add(d);n++}
  let lo=0,ch=0;for(const o of open){const m=o.x.m[o.j];if(!m||m[0]!==q)continue;const e=m[1]-o.ex,l=m[2]-o.ex;lo+=o.w*Math.min(0,l-o.p);ch+=o.w*(e-o.p);o.p=e;o.j++}
  if(eq<=-.085&&!open.length)return{r:"max",t:q/24-t0/86400,n,eq};if(eq+lo<=-.1)return{r:'max',t:q/24-t0/86400,n};if(eq+lo<=ds-.05*(1+ds))return{r:'day',t:q/24-t0/86400,n};
  eq+=ch;open=open.filter(o=>o.j<o.x.m.length);if(eq>=tg&&days.size>=3)return{r:'pass',t:q/24-t0/86400,n,i,q}}
 return{r:'time',eq,n}}
function run(A,a,b,risk,cm,tg=.08){let c=0,o={p60:0,p90:0,p180:0,fail90:0,dead:0},ts=[],e9=[];for(let t=a;t<b;t+=7*86400){let i=A.findIndex(x=>x.t>=t);if(i<0)break;const r=phase(A,i,t,tg,risk,cm);if(r.r==='open'&&r.eq>-.09&&t>b-200*86400)continue;c++;if(r.r==='pass'){ts.push(r.t);if(r.t<=61)o.p60++;if(r.t<=91)o.p90++;if(r.t<=182)o.p180++}else{o.dead++;if(r.t<=91)o.fail90++}const z=phase(A,i,t,9,risk,cm,91);e9.push(z.r==='time'||z.r==='open'?z.eq:-.1)}ts.sort((a,b)=>a-b);for(const k in o)o[k]=Math.round(o[k]/c*100);o.med=ts.length?Math.round(ts[ts.length>>1]):null;o.q$=Math.round(5000*e9.reduce((a,b)=>a+b,0)/e9.length);return o}
module.exports={opt,T,mk,P,phase,run};
if(require.main===module){const U=y=>Date.UTC(y,0,1)/1e3;console.log('p60/p90/p180 = % стартів, що взяли +8% за 60/90/180 днів; dead = % що злили колись; q$ = середнє за 90 днів');
 for(const [n,k] of Object.entries(P)){const A=mk(...k),h=A.filter(x=>x.t>=U(2020));console.log(`\n${n}: ${(h.length/83.4).toFixed(0)}/міс, ${(h.filter(x=>x.r>0).length/h.length*100).toFixed(0)}%`);for(const r of [.005,.01,.015,.02]){const f=o=>`${o.p60}/${o.p90}/${o.p180} dead${o.dead} мед${o.med} q$${o.q$}`;console.log(' ',r*100+'%',('16-19 '+f(run(A,U(2016),U(2020),r,1))).padEnd(50),('20-26 '+f(run(A,U(2020),U(2027),r,1))).padEnd(50),'x2витр '+f(run(A,U(2020),U(2027),r,2)))}}}
