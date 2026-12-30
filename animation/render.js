const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const dir=process.argv[2],ts=process.argv[3]?process.argv[3].split(',').map(Number):null;fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch();const N=240,W=ts?1:4;await Promise.all([...Array(W).keys()].map(async w=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.setContent('<body></body>');await p.addScriptTag({path:__dirname+'/toon.js'});
const L=ts?ts.map((t,i)=>[i,t]):[...Array(N).keys()].filter(i=>i%W==w).map(i=>[i,i/24]);
for(const[i,t]of L){const d=await p.evaluate(t=>window.frame(t),t);fs.writeFileSync(`${dir}/${String(i).padStart(4,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'))}}));await b.close()})();
