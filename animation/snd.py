import numpy as np,wave
sr=44100;N=sr*10;t=np.arange(N)/sr;R=np.random.default_rng(3);m=np.zeros((N,2))
def lp(x,f):
    X=np.fft.rfft(x);q=np.fft.rfftfreq(len(x),1/sr);return np.fft.irfft(X/(1+(q/f)**4),len(x))
def bp(x,a,b):return lp(x,b)-lp(x,a)
def add(x,at,g=1,pan=0):
    i=int(at*sr);x=np.asarray(x)[:max(0,N-i)];m[i:i+len(x),0]+=x*g*(1-max(0,pan));m[i:i+len(x),1]+=x*g*(1+min(0,pan))
T=lambda d:np.arange(int(d*sr))/sr
no=lambda d:R.standard_normal(int(d*sr))
nz=lambda x:x/np.abs(x).max()
# wind + drone; both drop out before the teapot breaks
w=nz(bp(no(10),150,600))*(.5+.3*np.sin(t*1.7)+.2*np.sin(t*.9));duck=np.interp(t,[0,.3,6.4,7.2,7.35,7.63,8.6,9.7,9.85,10],[0,1,1,.7,0,0,.5,.5,0,0])
add(w*duck,0,.13)
dr=sum(np.sin(2*np.pi*f*t+k+.004*f*np.sin(5*t))/(1+k*.6) for k,f in enumerate([55,82.4,110,130.8,164.8]));add(nz(dr)*duck,0,.13)
# ticking pizzicato in A minor
def pl(f,d=.5):
    x=T(d);return sum(np.sin(2*np.pi*f*h*x)*np.exp(-x*(7+3*h))/h for h in range(1,7))
sc=[220,261.6,329.6,261.6,207.7,246.9,329.6,246.9]
for i in range(26):
    a=.1+i*.2875
    if a<7.2 and not 2.2<a<2.9:add(pl(sc[i%8]*(1 if a<3 else 2 if i%2 else 1)),a,.09,.4 if i%2 else -.4)
def metal(d,fs,k):x=T(d);return nz(sum(np.sin(2*np.pi*f*x) for f in fs)*np.exp(-x*k))
add(metal(.35,[1830,2710,4120],16),.5,.3);add(metal(.25,[620,1490,3300],25),1.05,.45);add(nz(no(.04))*np.linspace(1,0,int(.04*sr)),1.05,.35);add(metal(.12,[900,2300],50),1.95,.25)
# shot
x=T(1.4);g=nz(lp(no(1.4),2400))*np.exp(-x*6)+1.2*np.sin(2*np.pi*(45*x+5*(1-np.exp(-x*18))))*np.exp(-x*6);add(nz(g),2.35,.95)
f=nz(bp(no(1.1),500,3000))*np.exp(-T(1.1)*2)*(.5+.5*np.sign(np.sin(2*np.pi*17*T(1.1))));add(f,2.42,.2)
# bullet whistle and whips
x=T(3.45);ph=2*np.pi*np.cumsum(1500+130*np.sin(2*np.pi*x/1.15)+20*np.sin(40*x))/sr;add(np.sin(ph)*np.minimum(1,x*4),3,.045)
for a in(3.0,4.15,5.3,6.3):
    x=T(.5);add(nz(bp(no(.5),400,3500))*np.exp(-((x-.2)/.09)**2),max(2.85,a-.2),.4)
x=T(.4);add(nz(lp(no(.4),900))*np.exp(-x*14),3.575,.6);add(nz(bp(no(.5),700,4000))*np.exp(-T(.5)*9),3.6,.25)
x=T(.9);add(nz(bp(no(.9),200,1800))*np.exp(-((x-.35)/.22)**2),4.2,.4)
x=T(.3);add(np.sin(2*np.pi*(180*x+900*x*x))*np.exp(-x*9),4.72,.35)
x=T(.22);add(np.sin(2*np.pi*(700*x-900*x*x))*np.exp(-x*16),5.875,.5)
# slurp, incoming, duck
x=T(.3);add(nz(bp(no(.3),900,2600))*np.sin(np.pi*x/.3)*(.6+.4*np.sin(2*np.pi*28*x)),6.85,.12)
x=T(.65);add(np.sin(2*np.pi*np.cumsum(np.linspace(900,2300,len(x)))/sr)*(x/.65)**3,6.75,.15)
x=T(.3);add(nz(bp(no(.3),500,5000))*np.exp(-((x-.1)/.05)**2),7.33,.5)
# smash
x=T(.8);add(nz(no(.8)-lp(no(.8),1200))*np.exp(-x*13),7.63,.75);add(nz(lp(no(.8),500))*np.exp(-x*15),7.63,.7)
for i in range(22):
    a=7.66+R.random()**1.6*.75;fq=2200+R.random()*4500;add(metal(.22,[fq,fq*1.51,fq*2.3],22),a,.13*(1-(a-7.66)),R.random()*1.4-.7)
# eye
add(nz(pl(1046,.8)),8.66,.2);x=T(.3);add(np.sin(2*np.pi*(260*x+500*x*x))*np.exp(-x*10),8.52,.3);add(metal(.08,[420,880],50),9.45,.35);add(metal(.08,[520,980],50),9.62,.3)
x=T(.5);add(nz(pl(55,.5)),9.78,.5)
m=np.tanh(m*1.15);m/=np.abs(m).max()/.93
w=wave.open('a.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((m*32767).astype('<i2').tobytes())
