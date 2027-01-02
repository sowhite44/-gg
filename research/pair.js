const L=require('./lab.js'),{phase,run,opt}=require('./fast.js'),B='BTCUSD',N='NAS100USD',U=y=>Date.UTC(y,0,1)/1e3;
function gen(late){const T=[];for(const [s,f,o] of [[N,'noise',{k:1.3,sl:.3,vw:1,late}],[B,'orb',{n:30,sl:.3,vw:1,late}]]){const b=L.load(s,Date.UTC(2012,0,1)/1e3,2e9),G=L.days(b);for(const x of L.F[f](b,G,o)){const m=[],c=b.cost*x.e/x.K;let h=-1;for(let j=x.i;j<=x.j;j++){const q=Math.floor(b.t[j]/3600);if(q!==h){h=q;m.push([q,0,9])}const z=m[m.length-1];z[1]=x.d*(b.c[j]-x.e)/x.K-c;z[2]=Math.min(z[2],Math.max(-1,x.d*((x.d>0?b.l[j]:b.h[j])-x.e)/x.K)-c)}const z=m[m.length-1];z[1]=x.r;z[2]=Math.min(z[2],x.r);T.push({g:f,s,t:x.t,tx:x.tx,d:x.d,r:x.r,k:x.k,m})}}return T.sort((a,b)=>a.t-b.t)}
const A=gen(0),A1=gen(1),wk=x=>[0,6].includes(new Date(x.t*1e3).getUTCDay());
for(const s of [N,B]){const q=A.filter(x=>x.s===s),Y={};for(const x of q){const y=new Date(x.t*1e3).getUTCFullYear();Y[y]=(Y[y]||0)+x.r}console.log(s,'R/рік',Object.entries(Y).map(([y,v])=>y%100+':'+v.toFixed(0)).join(' '),'| медіана стопа б.п.',q.map(x=>x.k).sort((a,b)=>a-b)[q.length>>1].toFixed(0))}
for(const [n,f] of [['BTC будні',x=>!wk(x)],['BTC вихідні',wk]])for(const [p,g] of [['16-19',x=>x.t<U(2020)],['20-26',x=>x.t>=U(2020)]])console.log(n,p,(L.st(A.filter(x=>x.s===B&&f(x)&&g(x))).tot||0).toFixed(0)+'R');
const f=o=>`60дн ${o.p60}% 90дн ${o.p90}% 180дн ${o.p180}% | ЗЛИТО за 90дн ${o.fail90}% колись ${o.dead}% | мед ${o.med}дн | 90 днів сер $${o.q$}`;

const adj=(Q,k)=>Q.map(x=>x.s===N?x:{...x,m:x.m.map(([q,a,l])=>[q,a-k/x.k,l-k/x.k])});
const noEdge=Q=>{const mu={};for(const k of [N,B]){const q=Q.filter(y=>y.s===k&&y.t>=U(2020));mu[k]=q.reduce((a,y)=>a+y.r,0)/q.length}return Q.map(y=>({...y,m:y.m.map(([q,a,l])=>[q,a-mu[y.s],l-mu[y.s]])}))};
for(const cut of [0,.03,.05])for(const r of [.0075,.01,.0125]){opt.cut=cut;console.log('зниж',cut,r,'16-19',f(run(A,U(2016),U(2020),r,1)),'\n                20-26',f(run(A,U(2020),U(2027),r,1)))}
opt.cut=0;for(const [n,Q,c] of [['база',A,1],['+5хв',A1,1],['BTC x2',adj(A,6),1],['BTC x2 +5хв',adj(A1,6),1],['все x2',A,2],['без переваги',noEdge(A),1]])console.log('1%',n.padEnd(14),f(run(Q,U(2020),U(2027),.01,c)));
for(let y=2020;y<2027;y++)console.log(y,f(run(A,U(y),U(y+1),.01,1)));
