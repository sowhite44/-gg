import pandas as pd,numpy as np,glob,sys,os
B,sy=sys.argv[1],sys.argv[2]
fs=sorted(f for f in glob.glob(f'{B}/big/{sy}/*.parquet') if os.path.getsize(f)>100)
d=pd.concat([pd.read_parquet(f) for f in fs]).drop_duplicates('time').sort_values('time')
t=pd.to_datetime(d.time,unit='s',utc=True);ny=t.dt.tz_convert('America/New_York');ld=t.dt.tz_convert('Europe/London')
if sy!='BTCUSD':
    w,h=ny.dt.dayofweek,ny.dt.hour
    k=~((w==5)|((w==4)&(h>=17))|((w==6)&(h<17)));d,t,ny,ld=d[k],t[k],ny[k],ld[k]
ep=lambda x:(x.dt.tz_localize(None).dt.normalize()-pd.Timestamp('1970-01-01')).dt.days
m=lambda x:x.dt.hour*60+x.dt.minute
a=np.column_stack([d.time,d.open,d.high,d.low,d.close,d.volume,ep(ny),m(ny),ep(ld),m(ld)]).astype('<f8')
a.tofile(f'{B}/big/{sy}.bin');bad=((d.high<d[['open','close']].max(axis=1))|(d.low>d[['open','close']].min(axis=1))).sum()
print(sy,len(fs),len(a),t.iloc[0].date(),t.iloc[-1].date(),'bad',bad,'vol0',int((d.volume==0).sum()),'maxjump',round(float(d.close.pct_change().abs().max()),3))
