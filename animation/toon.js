const W=1920,H=1080;
const cv=document.createElement('canvas');cv.width=W;cv.height=H;document.body.appendChild(cv);
let c=cv.getContext('2d');let S=0;
const rng=s=>{s=(s*2654435761)>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=clamp(t);return t*t*(3-2*t)},seg=(t,a,b)=>clamp((t-a)/(b-a));
const INK='#120c0d',BONE='#e6dccb',BRASS='#c08a2e';
function off(w,h,fn){const o=document.createElement('canvas');o.width=w;o.height=h;const p=c;c=o.getContext('2d');fn();c=p;return o}
function at(x,y,s,r,fn){c.save();c.translate(x,y);c.rotate(r||0);if(Array.isArray(s))c.scale(...s);else c.scale(s,s);fn();c.restore()}
function spl(p,closed,n=7){const o=[],L=p.length,g=i=>closed?p[(i+L)%L]:p[clamp(i,0,L-1)];
 for(let i=0;i<(closed?L:L-1);i++){const a=g(i-1),b=g(i),d=g(i+1),e=g(i+2);for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;
 o.push([0,1].map(q=>.5*(2*b[q]+(d[q]-a[q])*t+(2*a[q]-5*b[q]+4*d[q]-e[q])*t2+(3*b[q]-a[q]-3*d[q]+e[q])*t3)))}}
 if(!closed)o.push(p[L-1]);return o}
function jit(p,j,sd){const r=rng(sd*31+S%4+7);return p.map(q=>[q[0]+(r()-.5)*j,q[1]+(r()-.5)*j])}
function trace(p,cl){c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));if(cl)c.closePath()}
function ink(p,w=4,col=INK,sd=1,cl){const r=rng(sd*17+S%4);c.strokeStyle=col;c.lineCap=c.lineJoin='round';let q=cl?[...p,p[0]]:p,ph=r()*6;
 for(let i=1;i<q.length;i++){c.lineWidth=w*(.75+.55*Math.sin(i*.55+ph)+.25*r());c.beginPath();c.moveTo(...q[i-1]);c.lineTo(...q[i]);c.stroke()}
 c.lineWidth=Math.max(.7,w*.22);c.globalAlpha*=.6;trace(q.map(a=>[a[0]+(r()-.5)*w*1.6,a[1]+(r()-.5)*w*1.6]));c.stroke();c.globalAlpha/=.6}
function hatch(p,o){// lines in bbox inside clip, density grows along light dir
 const xs=p.map(a=>a[0]),ys=p.map(a=>a[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const cx=(x0+x1)/2,cy=(y0+y1)/2,R=Math.hypot(x1-x0,y1-y0)/2,gap=o.gap||9,r=rng((o.sd||1)*13+S%4*(o.boil===0?0:1));
 const d=o.dir||[-.6,.8];c.lineCap='round';
 [[o.ang??.9,o.lo??-.15],[(o.ang??.9)+1.15,o.hi??.35]].forEach(([a,th])=>{const ca=Math.cos(a),sa=Math.sin(a);
 for(let v=-R;v<R;v+=gap*(.6+r()*.8)){for(let u=-R;u<R;){const l=gap*(2+r()*5);const X=cx+ca*(u+l/2)-sa*v,Y=cy+sa*(u+l/2)+ca*v;
  const sh=((X-cx)*d[0]+(Y-cy)*d[1])/R*1.5;if(sh+(r()-.5)*.6>th){c.strokeStyle=o.col||INK;c.globalAlpha=(o.al||.75)*(.5+.5*r());c.lineWidth=(o.w||1.6)*(.5+r());
  c.beginPath();c.moveTo(cx+ca*u-sa*v,cy+sa*u+ca*v);c.lineTo(cx+ca*(u+l)-sa*v+(r()-.5)*4,cy+sa*(u+l)+ca*v+(r()-.5)*4);c.stroke()}u+=l*.9}}});c.globalAlpha=1}
let SD=1;
function shape(pts,fill,o={}){const sd=o.sd||SD++;let p=o.raw?pts:spl(pts,true);p=jit(p,o.j??2,sd);c.save();trace(p,true);c.fillStyle=fill;c.fill();c.clip();
 if(o.rim){c.strokeStyle=o.rim;c.lineWidth=o.rw||16;c.globalAlpha=.55;c.translate(o.rx??-5,o.ry??5);trace(p,true);c.stroke();c.translate(-(o.rx??-5),-(o.ry??5));c.globalAlpha=1}
 if(o.h!==0)hatch(p,{sd,...(o.h||{})});c.restore();if(o.w!==0)ink(p,o.w||5,o.ink||INK,sd,true);return p}
const ell=(x,y,a,b,n=14)=>Array.from({length:n},(_,i)=>[x+a*Math.cos(i/n*6.2832),y+b*Math.sin(i/n*6.2832)]);
const line=(p,w,col,sd=5)=>ink(jit(spl(p,false),1.5,sd),w,col,sd);
function fur(p,len,ang,col,sd,n=60,w=2.5){const r=rng(sd+S%4*9);for(let i=0;i<n;i++){const f=r()*(p.length-1),k=f|0,t=f-k,x=lerp(p[k][0],p[k+1][0],t),y=lerp(p[k][1],p[k+1][1],t),a=ang+(r()-.5)*1.1,l=len*(.5+r());c.strokeStyle=col;c.lineWidth=w*(.5+r());c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.cos(a)*l*.6,y+Math.sin(a)*l*.5,x+Math.cos(a+.3)*l,y+Math.sin(a+.3)*l);c.stroke()}}

// ---------- backgrounds
function sky(w,h,hor,sun){const g=c.createLinearGradient(0,0,0,hor);g.addColorStop(0,'#2a1c28');g.addColorStop(.4,'#5a2830');g.addColorStop(.75,'#a83a2a');g.addColorStop(1,'#ee6c26');c.fillStyle=g;c.fillRect(0,0,w,h);
 const r=rng(77);if(sun){const q=c.createRadialGradient(sun[0],sun[1],20,sun[0],sun[1],520);q.addColorStop(0,'rgba(255,190,70,.75)');q.addColorStop(1,'rgba(255,120,30,0)');c.fillStyle=q;c.fillRect(0,0,w,h);c.fillStyle='#ffcf5a';c.beginPath();c.arc(sun[0],sun[1],sun[2],0,7);c.fill()}
 for(let i=0;i<w/22;i++){const y=Math.pow(r(),.8)*hor*.95,x=r()*w,l=120+r()*420;c.strokeStyle=r()<.6?'#1d1220':'#ff9050';c.globalAlpha=.05+r()*.1;c.lineWidth=8+r()*38;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+l*.3,y-20*r(),x+l*.7,y+24*r(),x+l,y+6);c.stroke()}
 for(let i=0;i<w*1.3;i++){const y=r()*hor,x=r()*w,l=15+r()*60;c.strokeStyle='#160d14';c.globalAlpha=.22*(1-y/hor*.75);c.lineWidth=1+r()*1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x+l,y-l*.18+r()*4);c.stroke()}c.globalAlpha=1}
function city(w,base,col,hmin,hmax,sd,lit=.3,rim){const r=rng(sd);for(let x=-60;x<w;){const bw=34+r()*80,bh=hmin+r()*(hmax-hmin),ln=(r()-.5)*26,t=r();const p=[[x,base+400],[x+ln,base-bh]];
 if(t<.45)p.push([x+bw/2+ln*1.6,base-bh-bw*(.8+r()*1.3)]);else if(t<.75)p.push([x+bw*.2+ln,base-bh],[x+bw*.2+ln,base-bh-34],[x+bw*.45+ln,base-bh-36],[x+bw*.45+ln,base-bh]);
 p.push([x+bw+ln,base-bh+r()*12],[x+bw,base+400]);trace(p,true);c.fillStyle=col;c.fill();if(rim){c.strokeStyle=rim;c.lineWidth=2;c.globalAlpha=.5;c.stroke();c.globalAlpha=1}
 for(let k=0;k<bh/14;k++){c.strokeStyle='#0b0708';c.globalAlpha=.5;c.lineWidth=1.5;c.beginPath();const yy=base-bh+r()*bh*1.6;c.moveTo(x+r()*bw*.5,yy);c.lineTo(x+bw*(.5+r()*.5),yy+6);c.stroke()}c.globalAlpha=1;
 for(let k=0;k<4;k++)if(r()<lit){const X=x+8+r()*(bw-24),Y=base-bh+20+r()*(bh+60);c.fillStyle='#ffab3a';c.globalAlpha=.9;c.fillRect(X,Y,7+r()*4,12+r()*6);c.globalAlpha=.16;c.beginPath();c.arc(X+4,Y+7,20,0,7);c.fill();c.globalAlpha=1}
 x+=bw*(.65+r()*.4)}}
// ---------- props
function bullet(x,y,s,rot=0){at(x,y,s,rot,()=>{shape([[-70,-26],[-62,-29],[20,-29],[62,-16],[84,0],[62,16],[20,29],[-62,29],[-70,26]],'#d79a32',{sd:900,w:4,h:{gap:7,dir:[0,1],lo:.1,hi:.5}});
 c.fillStyle='#fff0b0';c.globalAlpha=.85;c.fillRect(-56,-19,86,6);c.globalAlpha=1;line([[-48,-28],[-44,0],[-48,28]],3,INK,901);line([[20,-28],[26,0],[20,28]],3,INK,902)})}
function gun(s=1){// origin at grip, barrel right
 shape([[-250,60],[-270,120],[-240,150],[-120,70],[20,40],[210,30],[215,2],[0,-10],[-90,0]],'#5a2f1c',{sd:910,h:{gap:8},rim:'#c2622c'});
 shape([[-10,-14],[200,-22],[400,-24],[470,-44],[505,-70],[512,-6],[505,56],[470,30],[400,12],[200,16],[-10,14]],BRASS,{sd:911,h:{gap:8,dir:[0,1],lo:0},rim:'#ffd987',ry:-6,rx:0});
 for(const x of[60,210,370])line([[x,-24],[x+5,-4],[x,18]],6,INK,912+x);
 shape(ell(507,-7,15,62),'#1a0f0c',{sd:915,w:5,h:0});
 shape([[-60,-10],[-70,-52],[-40,-62],[-46,-40],[-22,-12]],'#8a6322',{sd:916,h:{gap:6},w:4});
 line([[-50,42],[-46,82],[-8,84],[0,44]],5,INK,917)}
function paw(sd,curl=0){// bony furry hand, wrist at origin, fingers to right
 const col='#a8573a';for(let i=0;i<4;i++){const y=-34+i*20,a=-.3+i*.17+curl*.5;const k=[95*Math.cos(a),y+95*Math.sin(a)],e=[k[0]+70*Math.cos(a+.9+curl),k[1]+70*Math.sin(a+.9+curl)];
 shape([[0,y-9],[50*Math.cos(a),y+50*Math.sin(a)-8],[k[0]+4,k[1]-12],[e[0]+5,e[1]-3],[e[0]-3,e[1]+7],[k[0]-12,k[1]+8],[0,y+10]],col,{sd:sd+i,w:4,h:{gap:6}});
 shape([[e[0]-7,e[1]-6],[e[0]+8,e[1]-6],[e[0]+8+10*Math.cos(a+1.2),e[1]+26]],INK,{raw:1,sd:sd+9+i,h:0,w:2})}
 shape([[-40,-34],[0,-48],[34,-34],[36,28],[4,44],[-40,34]],col,{sd:sd+20,w:4,h:{gap:7}})}
function arm(x0,y0,x1,y1,bend,col='#241820',w=26){const mx=(x0+x1)/2-(y1-y0)*bend,my=(y0+y1)/2+(x1-x0)*bend;
 const n=(ax,ay,bx,by)=>{const l=Math.hypot(bx-ax,by-ay)||1;return[-(by-ay)/l,(bx-ax)/l]};const a=n(x0,y0,mx,my),b=n(mx,my,x1,y1);
 shape([[x0+a[0]*w,y0+a[1]*w],[mx+(a[0]+b[0])*w*.45,my+(a[1]+b[1])*w*.45],[x1+b[0]*w*.55,y1+b[1]*w*.55],[x1-b[0]*w*.55,y1-b[1]*w*.55],[mx-(a[0]+b[0])*w*.45,my-(a[1]+b[1])*w*.45],[x0-a[0]*w,y0-a[1]*w]],col,{sd:930+(x1|0)%7,h:{gap:7,col:'#000'},rim:'#a5452c',rw:8})}
function head(o={}){// profile facing right
 const F='#b5583a';
 shape([[-8,-50],[30,-205],[58,-45]],'#5e2b22',{raw:1,sd:20,h:{gap:7}});
 shape([[-75,40],[-84,-14],[-48,-66],[12,-72],[62,-44],[110,-14],[180,10],[250,30],[268,44],[250,60],[170,64],[100,78],[52,108],[-14,104]],F,{sd:21,h:{gap:8,dir:[-.7,.7]},rim:'#ffa35c',rx:3,ry:7,w:6});
 shape([[-66,-30],[-116,-216],[-6,-68]],'#8c3f2b',{raw:1,sd:22,h:{gap:7},w:6});shape([[-60,-48],[-98,-168],[-28,-66]],'#2a1213',{raw:1,sd:23,h:0,w:2});
 // white ragged cheek
 shape([[-30,40],[10,22],[70,40],[150,48],[236,56],[170,66],[112,78],[84,112],[72,92],[50,150],[36,112],[8,160],[4,112],[-34,140],[-26,96],[-60,96]],BONE,{raw:1,sd:24,w:3.5,h:{gap:9,lo:.2}});
 line([[92,68],[170,58],[244,54]],4,INK,25);
 shape(ell(264,42,17,14),INK,{sd:26,h:0,w:3});c.fillStyle='#fff';c.fillRect(262,33,7,4);
 for(let i=0;i<3;i++)line([[190,46+i*4],[230,66+i*18],[300,70+i*30]],1.6,INK,27+i);
 c.save();c.globalAlpha=.85;hatch(ell(42,-12,46,42),{sd:30,gap:5,lo:-2,hi:-2,w:2});c.restore();
 const op=o.open??.7;shape(ell(44,-12,29,Math.max(3,29*op)),'#fbf3df',{sd:31,h:0,w:4});
 if(op>.12){c.fillStyle=INK;c.beginPath();c.arc(44+(o.lx??12),-12+(o.ly||0),o.pu||5,0,7);c.fill()}
 line([[4,-44],[40,-54+(1-op)*16],[84,-26]],8,INK,32);line([[8,18],[42,26],[78,12]],2.5,INK,33);line([[14,28],[42,36],[70,24]],2,INK,34);
 for(let i=0;i<4;i++)line([[108+i*17,-6+i*6],[116+i*17,6+i*6],[112+i*17,18+i*5]],1.8,INK,40+i)}
function body(){// hunched cloak, neck near (0,0), falls to left-down
 const p=shape([[30,40],[-20,-30],[-120,-70],[-270,-40],[-380,90],[-450,300],[-480,560],[-60,560],[-20,420],[40,260],[70,130]],'#1d141b',{sd:50,h:{gap:10,col:'#050304',lo:-.4},rim:'#c4512c',rx:-3,ry:9,w:7});
 fur(p.slice(4,46),38,2.3,INK,51,110,4);fur(p.slice(4,46),30,2.5,'#7a3426',52,30,2);
 shape([[60,60],[-10,20],[-80,10],[-90,60],[-20,100],[66,120]],'#8a1f1f',{sd:53,h:{gap:7}});
 const w=Math.sin(S*.8)*18;shape([[-80,16],[-170,-10+w],[-260,30-w],[-330,0+w*2],[-320,50+w*2],[-240,74],[-160,40],[-84,58]],'#a12626',{sd:54,h:{gap:7}})}
function roof(y){shape([[-50,y+140],[500,y],[1100,y+60],[1500,y+330],[1500,1300],[-50,1300]],'#2a1719',{raw:1,sd:60,h:{gap:12,col:'#070405'},rim:'#c04b28',rx:0,ry:7,w:7});
 const r=rng(61);for(let j=0;j<7;j++)for(let i=0;i<20;i++){const X=i*72-30+(j%2)*36,Y=y+70+j*52+Math.abs(X-560)*.17;line([[X,Y],[X+12,Y+34],[X+36,Y+42],[X+60,Y+32],[X+70,Y]],2.4,r()<.25?'#7a3024':'#0a0506',62+i+j*20)}}
function shards(x,y,k,n,col,sd,sp=500,sz=26){const r=rng(sd);for(let i=0;i<n;i++){const a=-r()*3.14159*1.15+.2,v=sp*(.3+r()),X=x+Math.cos(a)*v*k,Y=y+Math.sin(a)*v*k+780*k*k,q=sz*(.4+r());
 at(X,Y,1,r()*6+k*12*(r()-.5),()=>shape(i%2?[[-q*1.2,-q*.3],[q*.9,-q*.9],[q*.1,q*.8]]:[[-q*1.3,q*.1],[-q*.2,-q*.7],[q*1.1,-q*.2],[q*.5,q*.35],[-q*.3,q*.5]],col,{raw:1,sd:sd+i,h:{gap:6},w:3}))}}
function burst(x,y,R,col,sd,n=26){const r=rng(sd+S);const p=[];for(let i=0;i<n*2;i++){const a=i/n*3.14159,q=i%2?R*(.3+r()*.15):R*(.6+r()*.7);p.push([x+Math.cos(a)*q,y+Math.sin(a)*q])}trace(p,true);c.fillStyle=col;c.fill()}

// ---------- scenes
let L={};
function init(){
 L.sky=off(2500,H,()=>sky(2500,H,760,[1560,640,64]));
 L.sky2=off(3600,H,()=>sky(3600,H,760));
 L.c1=off(3600,H,()=>city(3600,760,'#5e2426',50,190,5,.12));
 L.c2=off(3600,H,()=>city(3600,880,'#331820',70,250,6,.35,'#8a3626'));
 L.c3=off(3600,H,()=>city(3600,1010,'#180e13',60,260,8,.5,'#5b2520'));
 L.grain=[0,1,2,3].map(k=>off(W/2,H/2,()=>{const im=c.createImageData(W/2,H/2),r=rng(500+k);for(let i=0;i<im.data.length;i+=4){const v=r()*255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=26}c.putImageData(im,0,0)}));
 L.fib=off(W,H,()=>{const r=rng(9);for(let i=0;i<2600;i++){c.strokeStyle=r()<.5?'#000':'#ffd9a0';c.globalAlpha=.05+.06*r();c.lineWidth=1;const x=r()*W,y=r()*H,a=r()*6;c.beginPath();c.moveTo(x,y);c.lineTo(x+22*Math.cos(a),y+22*Math.sin(a));c.stroke()}});
 S=0;
 L.w=[baker,octo,walrus]
}
function shot1(t){// loading, 0..1.6
 const z=1+t*.05;c.translate(960,540);c.scale(z,z);c.translate(-960,-540);c.drawImage(L.sky,-300,-60);c.filter='blur(5px)';c.drawImage(L.c2,-200,60);c.drawImage(L.c3,-300,90);c.filter='none';
 const click=t>1.05?Math.exp(-(t-1.05)*14)*14:0;
 at(700,640+click,2.15,-.06,()=>{gun();
  // breech opening
  shape([[60,-19],[178,-21],[172,8],[66,8]],'#150c0a',{sd:80,h:0,w:5});
  const lid=t<.85?-2.0:lerp(-2.0,0,ease(seg(t,.85,1.05)));
  if(t>.5)bullet(118,-7,.56);
  at(60,-18,1,lid,()=>shape([[0,-4],[116,-6],[120,12],[2,14]],'#d9a344',{sd:81,h:{gap:6,dir:[0,1]},w:4}))});
 const down=ease(seg(t,.05,.5)),up=ease(seg(t,.55,.8)),slam=ease(seg(t,.8,1.03)),aw=ease(seg(t,1.15,1.5));
 let X=lerp(1240,1030,down)+up*40-slam*80+aw*160,Y=lerp(40,440,down)-up*230+slam*170-aw*300;
 at(X,Y,1.75,1.65,()=>{shape([[-420,-60],[-40,-34],[-40,34],[-420,70]],'#1d141b',{raw:1,sd:82,h:{gap:9,col:'#000'},rim:'#c4512c'});shape([[-90,-50],[-36,-44],[-36,46],[-90,54]],BRASS,{raw:1,sd:83,h:{gap:7}});paw(84,.25-.3*up+.2*slam)});
 if(t<.5)bullet(X-95,Y+225,1.2,-.06);
}
function shot2(t){// wide, fire at .75, len 1.4
 const f=t-.75,sh=f>0?Math.exp(-f*7)*26:0;c.translate(Math.sin(t*90)*sh,Math.cos(t*77)*sh);const p=t*30;
 c.drawImage(L.sky,-200-p*.2,0);c.drawImage(L.c1,-300-p*.5,0);c.drawImage(L.c2,-500-p,20);c.drawImage(L.c3,-700-p*1.6,40);
 const rec=f>0?Math.exp(-f*5)*60:0;
 roof(790);
 at(560-rec,480,.92,-rec*.002,()=>{body();at(40,-30,1,.1,()=>head({open:f>0&&f<.3?.1:.45,lx:14}));});
 at(690-rec*1.3,610,.95,-.1-rec*.004,()=>gun());
 at(0,0,1,0,()=>{arm(470-rec,640,690-rec*1.2,650,.3);at(690-rec*1.2,640,.62,-.2,()=>paw(120,.7));arm(500-rec,600,930-rec*1.2,625,.22);at(930-rec*1.2,622,.62,-.4,()=>paw(140,.6))});
 if(f>0){const mx=1190,my=550;if(f<.13){burst(mx+60,my,300,'#ff7a1e',3);burst(mx+50,my,200,'#ffd35a',4);burst(mx+40,my,100,'#fff6d8',5)}
  const r=rng(70);if(f>.12)for(let i=0;i<26;i++){const k=clamp(f*1.6),X=mx+r()*330*k,Y=my-(r()-.4)*170*k-f*40;c.fillStyle='#d9b39a';c.globalAlpha=.32*(1-k);c.beginPath();c.arc(X,Y,20+90*k*r(),0,7);c.fill()}c.globalAlpha=1;
  bullet(mx+90+f*2600,my-5-f*120,.6,-.05);
  // moths
  for(let i=0;i<75;i++){const a=-.15-r()*2.9,v=350+r()*1300,X=1100+(r()-.5)*900+Math.cos(a)*v*f,Y=930+Math.sin(a)*v*f*1.15,s=.5+r()*1.3,fl=Math.sin(t*46+i*2);
   at(X,Y,s,Math.sin(i)*.6,()=>{c.fillStyle=i%5?'#0e090c':'#4a1f1e';for(const m of[-1,1]){trace([[0,-4],[m*26,-24*fl-10],[m*44,-12*fl],[m*30,8*fl+4],[m*16,6],[0,10]],true);c.fill()}c.fillRect(-3,-10,6,24)})}}
}
// worlds: drawn at subject-relative coords (0 = bullet line x), u passes .5 when the bullet crosses
function face(x,y,s,o){for(const m of[-1,1]){shape(ell(x+m*o.d,y,s,s*(o.op||1)),'#fbf3df',{sd:200+m,h:0,w:4});c.fillStyle=INK;c.beginPath();c.arc(x+m*o.d+o.lx,y+(o.ly||0),o.pu||5,0,7);c.fill()}}
function baker(dt){const hit=dt>0;const k=Math.max(0,dt);
 // chimney stand
 shape([[-130,900],[-110,820],[130,820],[150,900],[170,1200],[-160,1200]],'#3a1c1c',{raw:1,sd:210,h:{gap:11},rim:'#c04b28'});
 // legs, belly
 shape([[-70,830],[-60,760],[-20,760],[-24,834]],'#241820',{sd:211});shape([[24,834],[20,760],[60,760],[74,830]],'#241820',{sd:212});
 shape([[-170,720],[-150,620],[-60,560],[60,560],[150,620],[172,720],[110,790],[-110,790]],BONE,{sd:213,h:{gap:10},w:6});
 for(let i=0;i<3;i++)shape(ell(0,630+i*46,7,7),INK,{sd:214+i,h:0,w:2});
 shape([[-120,690],[0,712],[120,690],[104,800],[0,840],[-104,800]],'#8a1f1f',{sd:217,h:{gap:8}});
 // head
 shape([[-62,560],[-70,510],[-40,470],[40,470],[70,510],[62,560],[0,588]],'#d9a184',{sd:218,h:{gap:8}});face(0,512,19,{d:26,lx:clamp(dt*60,-12,12),ly:-9});
 shape([[-16,524],[0,516],[18,526],[14,556],[-12,556]],'#c4694c',{sd:219,h:{gap:5}});line([[-34,566],[0,hit?580:558],[34,566]],5,INK,220);line([[-44,556],[-14,548],[0,556],[14,548],[44,556]],7,INK,221);
 for(const m of[-1,1]){line([[m*140,640],[m*190,540],[m*96,446]],26,INK,222+m);line([[m*140,640],[m*190,540],[m*96,446]],16,BONE,225+m)}
 // tower: bullet passes at y=300
 const n=9;for(let i=0;i<n;i++){const y0=430-i*43,above=i>3,mid=i===3;let x=Math.sin(i*.8+dt*5)*i*3,y=y0,ro=0;if(hit&&above){x+=k*k*500*(i-2)*.25+k*60;y+=Math.min(43,k*k*1700)-Math.sin(clamp(k*3)*3.14)*30;ro=k*.7*(i%2?1:-.5)}
  if(mid&&hit)continue;at(x,y,1,ro,()=>{shape([[-92,-4],[-70,22],[70,22],[92,-4]],'#9b8f86',{raw:1,sd:230+i,h:{gap:7},w:4});shape([[-98,-2],[-60,-24],[0,-30],[60,-24],[98,-2],[60,5],[-60,5]],i%2?'#d08a3e':'#b9642e',{sd:240+i,h:{gap:7,lo:.1},w:4});for(let q=-1;q<2;q++)line([[q*30-6,-20],[q*30+4,-10]],3,INK,250+q)})}
 if(hit){if(k<.12){burst(0,300,190,'#a01c1c',8);burst(0,300,100,'#e2a24a',9)}shards(0,300,k*1.5,22,'#b3202a',260,560,24);shards(0,300,k*1.3,14,'#d08a3e',290,520,30)}
}
function sea(y,off){for(let j=0;j<5;j++){const p=[];for(let i=-1;i<62;i++)p.push([-1600+i*54,y+j*62+Math.sin(i*.6+j*2+off*(3+j))*16]);p.push([1700,1300],[-1600,1300]);
 shape(p,['#2c1a26','#241622','#1c111b','#150c15','#0e080e'][j],{raw:1,sd:300+j,boil:0,h:{gap:20,col:'#000',ang:.06,lo:-1,hi:9,al:.5},rim:j<2?'#e0602c':'#6b2b2a',rx:0,ry:4,rw:8,w:4})}}
function octo(dt){const up=ease(seg(dt,-.5,.05));const Y=(1-up)*420;c.save();c.translate(0,Y);
 const tent=(x0,x1,top,cu,sd,w=36)=>{const wv=Math.sin(dt*7+sd)*22;const m=[[x0,980],[lerp(x0,x1,.35)-cu*40,800],[lerp(x0,x1,.75)+cu*30+wv,620],[x1+wv,top+60],[x1+cu*50+wv,top],[x1+cu*105+wv,top+34],[x1+cu*84+wv,top+80]];const s=spl(m,false,8),L=[],R=[];s.forEach((q,i)=>{const n=s[Math.min(i+1,s.length-1)],b=s[Math.max(0,i-1)],l=Math.hypot(n[0]-b[0],n[1]-b[1])||1,ww=w*(1-i/s.length*.88);L.push([q[0]-(n[1]-b[1])/l*ww,q[1]+(n[0]-b[0])/l*ww]);R.unshift([q[0]+(n[1]-b[1])/l*ww,q[1]-(n[0]-b[0])/l*ww])});
  shape([...L,...R],'#7a2433',{raw:1,sd,h:{gap:8},rim:'#ff8a4a',w:5});s.forEach((q,i)=>{if(i%4===2&&i<44){const ww=w*(1-i/s.length*.88)*.42;shape(ell(q[0]+cu*ww*.9,q[1],ww*.8,ww*.65,8),'#e8b79a',{sd:sd+i,h:0,w:2.5})}})};
 tent(-250,-520,330,-1,310);tent(260,520,300,1,320);tent(-150,-330,520,-1,330,30);tent(170,360,500,1,340,30);
 shape([[-190,900],[-170,720],[-215,560],[-190,420],[-90,340],[0,322],[90,340],[190,420],[215,560],[170,720],[190,900]],'#8f2a3a',{sd:350,h:{gap:10},rim:'#ff9a58',ry:9,rx:0,w:7});
 for(const[a,b,r]of[[-120,440,20],[-70,390,13],[110,420,17],[140,500,11],[-150,520,12]])shape(ell(a,b,r,r*.8),'#5b1826',{sd:352+r,h:0,w:2});
 const lx=clamp(dt*160,-26,26);face(0,610,56,{d:78,lx,ly:-Math.abs(26-Math.abs(lx))*1.2-8,pu:9,op:1});
 line([[-150,540],[-90,530+18*Math.sign(dt)],[-24,556]],10,INK,356);line([[24,556],[90,530],[150,540]],10,INK,357);
 const o=dt>0?1:.3;shape(ell(0,745,34,8+26*o),'#1a080e',{sd:358,h:0,w:5});c.restore()}
function walrus(dt){const k=Math.max(0,dt);
 const r=rng(400);for(let i=0;i<9;i++){const x=-1500+i*370,h=60+r()*150;shape([[x-160,800],[x-90,800-h],[x+20,800-h-20],[x+110,800-h*.6],[x+190,800]],'#9b8d9a',{raw:1,sd:401+i,h:{gap:10,lo:0},rim:'#ff9a68',w:4})}
 // body
 shape([[-230,960],[-240,760],[-170,560],[-80,450],[80,450],[170,560],[240,760],[230,960],[0,1000]],'#6b4a48',{sd:420,h:{gap:10},rim:'#ff9560',w:7});
 for(let i=0;i<4;i++)line([[-190+i*8,700+i*66],[0,732+i*66],[190-i*8,700+i*66]],3,INK,421+i);
 shape([[-120,560],[-126,440],[-80,360],[80,360],[126,440],[120,560],[0,600]],'#7a5652',{sd:426,h:{gap:9},rim:'#ff9560',w:6});
 face(0,440,20,{d:52,lx:clamp(dt*80,-13,13),ly:k>0?-10:-6});line([[-86,414],[-52,404],[-22,416]],8,INK,427);line([[22,416],[52,404],[86,414]],8,INK,428);
 for(const m of[-1,1]){shape([[m*22,560],[m*60,558],[m*58,660],[m*40,740],[m*24,660]],'#f2e8d2',{sd:430+m,h:{gap:8,lo:.2},w:5});}
 shape([[-104,520],[-70,480],[0,494],[70,480],[104,520],[70,576],[0,566],[-70,576]],'#b48a7c',{sd:433,h:{gap:7},w:5});shape(ell(0,488,24,16),INK,{sd:434,h:0,w:3});
 for(let i=0;i<16;i++){const m=i%2?1:-1;line([[m*(20+i*4),520+i%4*9],[m*(70+i*6),548+i%4*12],[m*(100+i*7),590+i%4*14]],1.8,INK,440+i)}
 // flipper salute
 shape([[150,620],[250,560],[262,470],[150,388],[112,384],[118,412],[190,500],[150,540]],'#5d3f3e',{sd:436,h:{gap:8},w:6});
 shape([[-170,600],[-250,700],[-270,840],[-226,850],[-180,740],[-140,680]],'#5d3f3e',{sd:437,h:{gap:8},w:6});
 // hat at bullet line
 at(k*420,-Math.sin(clamp(k*1.6)*3.14)*190+k*20,1,0,()=>at(0,356,1,k*7,()=>{shape([[-78,-4],[-80,-70],[-50,-108],[50,-108],[80,-70],[78,-4]],'#1b1216',{sd:438,h:{gap:8,col:'#000'},rim:'#d25a30'});shape([[-80,-34],[80,-34],[78,-8],[-78,-8]],'#8a1f1f',{raw:1,sd:439,h:{gap:7}});shape([[-128,-10],[-60,8],[60,8],[128,-10],[60,-14],[-60,-14]],'#1b1216',{sd:460,h:0});if(k>0){c.fillStyle='#ff8a3a';c.beginPath();c.arc(0,-60,17,0,7);c.fill()}}))}
function ice(){ shape([[-1700,790],[-900,782],[0,800],[900,784],[1700,790],[1700,1300],[-1700,1300]],'#c8bfc6',{raw:1,sd:412,h:{gap:22,ang:.08,lo:-.1,hi:.5,al:.5},rim:'#ffb184',rx:0,ry:7,w:5});}
function shot3(t){// 3 segments 1.15s each
 const D=1.15,i=Math.min(2,t/D|0),u=t/D-i,v=2*u-1,f=q=>.2*q+.8*q*q*q*(1)*1.0,X=v=>960-f(v)*2600,vel=Math.abs(X(v)-X(v-.07)),dt=(u-.5)*D;
 const sc=((i*2600)+f(v)*2600+2600);
 c.drawImage(L.sky2,-(sc*.12)%1500,0);
 const lay=(im,s,y)=>{const o=(sc*s)%3600;c.drawImage(im,-o,y);c.drawImage(im,3600-o,y)};
 if(i===0){c.filter=vel>90?'blur(6px)':'none';lay(L.c1,.25,10);lay(L.c2,.5,40);lay(L.c3,.9,60);c.filter='none'}
 if(i===2)at(960,0,1,0,ice);
 // subject with smear
 const n=vel>45?16:1;if(n===1)at(X(v),0,1,0,()=>L.w[i](dt));else{const o=off(W+1400,H,()=>{c.translate(W/2+700,0);L.w[i](dt)});for(let k=0;k<n;k++){c.globalAlpha=1/(k+1);c.drawImage(o,X(v)-W/2-700+(k-n/2)*vel*.04,0)}c.globalAlpha=1}
 if(i===1)at(960,0,1,0,()=>sea(850,dt));
 // streaks
 const r=rng(600+Math.floor(t*24)),st=clamp(vel/230);for(let k=0;k<30+st*130;k++){const y=r()*H,l=200+r()*1100;c.strokeStyle=r()<.55?'#170b10':(r()<.5?'#ff9a4e':'#e8d2b0');c.globalAlpha=(.1+st*.6)*r();c.lineWidth=1+r()*(3+st*16);c.beginPath();const x=r()*W*1.3-300;c.moveTo(x,y);c.lineTo(x+l,y+r()*3);c.stroke()}c.globalAlpha=1;
 const by=300+Math.sin(t*9)*5;for(let k=0;k<12;k++){const y=by-30+k*5.4,l=250+r()*620;c.strokeStyle=k%3?INK:'#ffe0a0';c.globalAlpha=.8;c.lineWidth=1.5+r()*2;c.beginPath();c.moveTo(870,y);c.lineTo(870-l,y+(k-6)*3);c.stroke()}c.globalAlpha=1;bullet(960,by,1.25,Math.sin(t*30)*.02)}
function teapot(sd=700){shape([[-86,0],[-120,-70],[-80,-130],[80,-130],[120,-70],[86,0]],BONE,{sd,h:{gap:8},w:6,rim:'#ffb37a'});shape([[108,-60],[170,-84],[190,-150],[206,-146],[196,-60],[116,-28]],BONE,{sd:sd+1,h:{gap:7}});line([[-108,-104],[-176,-110],[-172,-34],[-104,-32]],13,INK,sd+2);line([[-108,-104],[-172,-108],[-168,-36],[-104,-34]],6,BONE,sd+3);shape([[-62,-130],[-30,-158],[30,-158],[62,-130]],BONE,{sd:sd+4,h:{gap:7}});shape(ell(0,-168,14,12),'#8a1f1f',{sd:sd+5,h:0});line([[-50,-60],[-20,-84],[0,-60],[20,-84],[50,-60]],4,'#8a1f1f',sd+6)}
function shot4(t){// 0..2.2 ; duck at .95, pass, smash 1.18
 const z=1+t*.03;const sh=t>1.2?Math.exp(-(t-1.2)*9)*22:0;c.translate(960+Math.sin(t*80)*sh,540+Math.cos(t*70)*sh);c.scale(z,z);c.translate(-960,-540);
 c.drawImage(L.sky,-540,0);c.drawImage(L.c1,-1200,0);c.drawImage(L.c2,-1500,30);c.drawImage(L.c3,-900,80);
 // incoming bullet: glint grows
 const g=seg(t,.2,.92);if(g>0&&t<.92){const s=4+g*g*22,x=170-g*30,y=395-g*15;const q=c.createRadialGradient(x,y,1,x,y,s*7);q.addColorStop(0,'rgba(255,240,180,1)');q.addColorStop(.2,'rgba(255,190,80,.7)');q.addColorStop(1,'rgba(255,140,40,0)');c.fillStyle=q;c.fillRect(x-200,y-200,400,400);for(const a of[0,1.57])at(x,y,1,a,()=>{c.fillStyle='#fff3c0';trace([[-s*5,0],[0,-s*.35],[s*5,0],[0,s*.35]],true);c.fill()})}
 const duck=ease(seg(t,.86,.98))*(1-.0*t),sip=ease(seg(t,.1,.45))*(1-ease(seg(t,1.35,1.6)));
 at(720,520,1.12,0,()=>{body();at(40+duck*34,-34+duck*120,1.12,.03+duck*.42-sip*.05*(1-duck),()=>head({open:t>1.3?1.12:(t>.6?.32:.5),lx:t>1.3?17:12,ly:t>1.3?4:2,pu:t>1.3?3.5:5}))});
 // table
 shape([[1000,868],[1840,868],[1900,930],[940,930]],'#5a2c1c',{raw:1,sd:710,h:{gap:10,ang:.05},rim:'#e0733a',rx:0,ry:6,w:6});shape([[1080,930],[1140,930],[1120,1200],[1060,1200]],'#2c1613',{raw:1,sd:711});shape([[1700,930],[1760,930],[1790,1200],[1730,1200]],'#2c1613',{raw:1,sd:712});
 const cx=lerp(1030,1052,sip),cy=lerp(800,660,sip)+duck*sip*140;
 arm(690,690,cx-60,cy+40,.25,'#241820',32);at(cx-66,cy+30,.8,-.25,()=>paw(720,.5));
 at(cx,cy,1,-sip*.25,()=>{shape([[-52,-34],[52,-34],[40,24],[16,42],[-16,42],[-40,24]],BONE,{sd:730,h:{gap:7},w:5});shape(ell(0,-34,52,10),'#7a3a1c',{sd:731,h:0,w:4});line([[48,-20],[80,-14],[72,14],[38,16]],7,INK,732)});
 const tp=1440;if(t<1.18)at(tp,872,1.15,0,()=>teapot());
 if(t<1.18){const r=rng(5);for(let i=0;i<3;i++)line([[tp+225,700-i*10],[tp+212+Math.sin(t*5+i)*20,640-i*26],[tp+240+Math.sin(t*4+i)*24,570-i*34]],3,'rgba(240,215,190,.45)',740+i)}
 if(t>=.92&&t<1.2){const k=seg(t,.92,1.18),x=lerp(-60,1370,k),y=lerp(395,770,Math.pow(k,1.6));for(let i=0;i<9;i++){c.strokeStyle=i%2?INK:'#ffe0a0';c.lineWidth=3;c.beginPath();c.moveTo(x-60,y-24+i*6);c.lineTo(x-560,y-24+i*6-(100*k));c.stroke()}bullet(x,y,1.15,.28*k)}
 if(t>=1.18){const k=t-1.18;if(k<.1){burst(tp,790,420,'#fff4dc',12);burst(tp,790,230,'#a8501e',13)}
  // tea splash + shards
  const r=rng(77);for(let i=0;i<46;i++){const a=-r()*3.3+.1,v=300+r()*800,X=tp+Math.cos(a)*v*k,Y=800+Math.sin(a)*v*k+900*k*k;if(Y<880||X<940||X>1890){c.fillStyle='#9a4a1c';c.beginPath();c.ellipse(X,Y,5+r()*10,8+r()*16,a,0,7);c.fill()}}
  shards(tp,790,k,24,BONE,760,760,40);
  if(k>.08){shape([[tp-150,880],[tp-60,868],[tp+90,872],[tp+190,884],[tp+90,904],[tp-80,904]],'#7a3414',{sd:770,h:0,w:3});shape([[tp-84,884],[tp-104,830],[tp-70,846],[tp-40,806],[tp-6,842],[tp+30,816],[tp+58,850],[tp+92,828],[tp+80,884]],BONE,{raw:1,sd:771,h:{gap:8},w:5})
   const dr=clamp((k-.2)*2);line([[tp+60,904],[tp+62,904+dr*110]],7,'#7a3414',772)}}
}
function shot5(t){// ECU eye, len 1.75
 const z=1+t*.07;c.fillStyle='#7c3826';c.fillRect(0,0,W,H);c.translate(960,540);c.scale(z,z);c.translate(-960,-540);
 const R=rng(800+S%4);// fur
 for(let i=0;i<2600;i++){const x=R()*2100-90,y=R()*1250-80,a=Math.atan2(y-540,x-960),d=Math.hypot(x-960,(y-540)*1.15);if(d<330)continue;const l=30+R()*70,b=a+.5+(R()-.5)*.5;c.strokeStyle=R()<.5+.4*(d<520)?INK:(R()<.6?'#b5583a':'#e08a50');c.globalAlpha=.75;c.lineWidth=1.5+R()*3.5;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(b)*l,y+Math.sin(b)*l);c.stroke()}c.globalAlpha=1;
 shape(ell(960,540,410,370,20),'#26110f',{sd:801,h:{gap:9,col:'#000',lo:-2,hi:-2},w:9});for(let i=0;i<5;i++)line([[600+i*14,760+i*30],[960,930+i*34],[1320-i*14,760+i*30]],6-i*.7,INK,802+i);
 const bl=t>1.0?Math.sin(clamp((t-1.0)/.2)*3.1416):0;const op=clamp(ease(seg(t,.06,.24))*(1-bl),.02,1);
 // eyeball with lids
 c.save();const lid=spl([[655,540],[780,540-250*op],[960,540-300*op],[1140,540-250*op],[1265,540],[1140,540+240*op],[960,540+290*op],[780,540+240*op]],true);trace(lid,true);c.clip();
 shape(ell(960,540,305,298,24),'#f7eed8',{sd:810,h:{gap:14,lo:.55,hi:.85,al:.55},w:6});
 for(let i=0;i<14;i++){const a=i*.449+.2;line([[960+290*Math.cos(a),540+285*Math.sin(a)],[960+(235)*Math.cos(a+.06),540+230*Math.sin(a+.06)],[960+(180+i%3*20)*Math.cos(a-.03),540+(175+i%3*20)*Math.sin(a-.03)]],2.6,'#a32a22',811+i)}
 const pu=lerp(92,17,ease(seg(t,.25,.55)));shape(ell(960,540,pu*1.9+18,pu*1.9+18,18),'#c8842a',{sd:830,h:{gap:8},w:5});shape(ell(960,540,pu,pu,16),INK,{sd:831,h:0,w:3});c.fillStyle='#fff';c.beginPath();c.ellipse(1050,440,30,20,-.6,0,7);c.fill();c.restore();ink(jit(lid,3,840),13,INK,840,true);
 // tea drop sliding
 const d=seg(t,.5,1.6);if(d>0)at(1130,830+d*d*330,1.3,0,()=>shape([[0,-44],[18,-6],[20,16],[0,32],[-20,16],[-18,-6]],'#a8501e',{sd:841,h:0,w:5}));
}
const CUTS=[[0,1.6,shot1],[1.6,3.0,shot2],[3.0,6.45,shot3],[6.45,8.45,shot4],[8.45,9.8,shot5]];
window.frame=t=>{S=Math.floor(t*8+1e-6);c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.filter='none';c.fillStyle='#000';c.fillRect(0,0,W,H);SD=1000;
 for(const[a,b,f]of CUTS)if(t>=a-1e-6&&t<b-1e-6){c.save();f(t-a);c.restore()}
 if(t<9.8){c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='overlay';c.imageSmoothingEnabled=true;c.drawImage(L.grain[Math.floor(t*12)%4],0,0,W,H);c.drawImage(L.fib,0,0);c.globalCompositeOperation='source-over';
 const g=c.createRadialGradient(960,540,480,960,540,1180);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(6,2,6,.72)');c.fillStyle=g;c.fillRect(0,0,W,H)}
 return cv.toDataURL('image/jpeg',.94)};
init();
