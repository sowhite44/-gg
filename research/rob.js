const L=require('./lab.js'),cut=Date.UTC(2020,0,1)/1e3;
const b=L.load(process.argv[2],Date.UTC(2012,0,1)/1e3,2e9),G=L.days(b),c0=b.cost,B={k:1.3,sl:.5,vw:1};
const row=(n,o,c=1,f=()=>1)=>{b.cost=c0*c;const R=L.F.noise(b,G,{...B,...o}).filter(f),g=q=>{const s=L.st(q);return `n=${s.n} ${(s.win*100).toFixed(0)}% ${s.avg.toFixed(3)}R tot ${s.tot.toFixed(0)} t ${s.t.toFixed(1)}`};console.log(n.padEnd(20),g(R.filter(x=>x.t<cut)).padEnd(44),'|',g(R.filter(x=>x.t>=cut)));return R};
console.log(process.argv[2]);const R=row('база',{});row('витрати x2',{},2);row('витрати x3',{},3);row('вхід +5 хв',{late:1});row('вхід +10 хв',{late:2});row('лише лонг',{},1,x=>x.d>0);row('лише шорт',{},1,x=>x.d<0);
for(const k of [.8,1,1.15,1.5,1.8])row('ширина '+k,{k});for(const sl of [.3,.75,1])row('стоп '+sl,{sl});row('без VWAP на вході',{vw:0});row('об\'єм>сер',{rv:1});
const H=R.filter(x=>x.t>=cut).map(x=>x.r).sort((a,b)=>b-a),s=H.reduce((a,x)=>a+x,0);console.log('2020-26 без 10 найкращих:',(s-H.slice(0,10).reduce((a,x)=>a+x,0)).toFixed(0),'без 20:',(s-H.slice(0,20).reduce((a,x)=>a+x,0)).toFixed(0),'сер виграш',(H.filter(x=>x>0).reduce((a,x)=>a+x,0)/H.filter(x=>x>0).length).toFixed(2),'сер програш',(H.filter(x=>x<=0).reduce((a,x)=>a+x,0)/H.filter(x=>x<=0).length).toFixed(2));
let z=0,m=0;for(const x of R.filter(x=>x.t>=cut)){z=x.r<=0?z+1:0;m=Math.max(m,z)}console.log('найдовша серія мінусів',m);
