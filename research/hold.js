const L=require('./lab.js'),{F,US,EU,FX,CM}=L,ALL=[...US,...EU,...FX,...CM];
const part=+process.argv[2],mine=ALL.filter((_,i)=>i%4===part),V=[];
const add=(f,o)=>V.push([f,o]);
for(const k of [.75,1,1.3])for(const sl of [.5,1])add('noise',{k,sl,vw:1});add('noise',{k:1,sl:1,vw:0});add('noise',{k:1,sl:1,vw:1,long:1});add('noise',{k:1,sl:1,vw:1,rv:1});
for(const n of [5,15,30,60])for(const sl of ['rng',.3])add('orb',{n,sl,vw:1});for(const n of [15,30]){add('orb',{n,sl:'rng',vw:1,rv:1.2});add('orb',{n,sl:'rng',vw:1,tp:2});add('orb',{n,sl:'rng',vw:1,dir:1})}
for(const run of [12,24])for(const rr of [1.5,3])for(const tr of [0,1])add('vwpull',{run,rr,sl:.25,max:2,tr});
for(const z of [2,2.5])for(const flat of [0,1])add('vwrev',{z,sl:.3,max:2,flat});
for(const th of [0,.5])for(const n of [30,60])add('last',{n,th});
for(const p of [2,3])for(const th of [10,20])for(const hold of [2,4])add('dip',{p,th,hold,sl:2});add('dip',{p:2,th:10,hold:3,sl:2,long:1});
for(const p of [10,20,50])for(const sl of [2,3])add('trend',{p,sl});
add('night',{th:null});add('night',{th:0});add('night',{th:.3});
for(const d of [1,-1])for(const [a,z] of [[480,720],[720,960],[480,1000]])add('tod',{a,z,d});
const out=[];for(const s of mine){let b;try{b=L.load(s,Date.UTC(2019,2,1)/1e3,Date.UTC(2027,0,1)/1e3)}catch(e){console.error(s,e.message);continue}const G=L.days(b);for(const [f,o] of V){const R=F[f](b,G,o);out.push([f+JSON.stringify(o),s,R.filter(x=>x.t>=Date.UTC(2020,0,1)/1e3).map(x=>[x.t,x.tx,x.r,x.g])])}}
require('fs').writeFileSync((process.env.DATA||'./data')+'/hold'+part+'.json',JSON.stringify(out));
