"""Join consecutive survey lines into missions: stretches of real flying with no landing. One row per second.
Turns between lines were not recorded, so they show up as time gaps."""
import pandas as pd,numpy as np,json
d=pd.read_pickle('raw/flights.pkl')
day=pd.to_datetime(d.date.str.replace('/','-')); first=day.groupby(d.flight_number).transform('min')
dd=(day-first).dt.days.values; late=d.t.values<36000
d['T']=d.t+86400*np.where(late,1,dd)+0*dd
C=np.c_[np.ones(len(d)),(d.x-270000)/5e4,(d.y-4175000)/5e4,(d.corrected_gps_elev-3000)/1e3]
C=np.c_[C,C[:,1]**2,C[:,2]**2,C[:,1]*C[:,2],C[:,1]*C[:,3],C[:,2]*C[:,3]]
w,*_=np.linalg.lstsq(C[::50],d.igrf.values[::50],rcond=None); print('igrf fit worst error nT',np.abs(C@w-d.igrf).max(),w.round(3))
meta=dict(igrf=w.tolist(),missions=[]); blob=[]; off=0
for f,g in d.groupby('flight_number'):
    lines=[]
    for (dt,ln),h in g.groupby(['date','line_number']):
        h=h.sort_values('fiducial',kind='stable'); fid=h.fiducial.values
        cut=np.r_[0,np.where(np.diff(fid)>5)[0]+1,len(h)]
        for a,b in zip(cut[:-1],cut[1:]):
            if b-a>100: lines.append((h['T'].values[a],h.iloc[a:b]))
    lines.sort(key=lambda q:q[0])
    runs=[]; cur=[]
    for t0,h in lines:
        if cur:
            p=cur[-1]; gap=t0-p[2]; dist=np.hypot(h.x.iloc[0]-p[1].x.iloc[-1],h.y.iloc[0]-p[1].y.iloc[-1])
            if gap>240 or gap<-2 or dist>100*max(gap,1)+200: runs.append(cur); cur=[]
        cur.append((t0,h,t0+len(h)/10,int(h.line_number.iloc[0])))
    if cur: runs.append(cur)
    for run in runs:
        T0=run[0][0]; dur=run[-1][2]-T0
        if dur<2700: continue
        rows=[]
        for t0,h,_,ln in run:
            v=h[['x','y','corrected_gps_elev','radar','raw_mag','comp_mag','base']].values.astype(float); n=len(v)//10
            a=v[:n*10].reshape(n,10,7); s=a[:,9].copy(); s[:,4:]=a[:,:,4:].mean(1)   # field: one-second average
            rows.append(np.c_[t0-T0+1+np.arange(n),s])
        m=np.vstack(rows).astype(np.float64); m[:,5:]-=49000; m[:,1]-=204000; m[:,2]-=4120000
        blob.append(m.astype('<f4')); km=np.hypot(*np.diff(m[:,1:3],axis=0).T).sum()/1e3
        dirs='EW' if np.ptp(m[:,1])>np.ptp(m[:,2]) else 'NS'
        meta['missions'].append(dict(flight=int(f),date=run[0][1].date.iloc[0],start=float(T0),n=len(m),off=off,min=round(dur/60),km=round(km),lines=len(run),line_ids=[r[3] for r in run],dir=dirs)); off+=m.size
np.vstack(blob).tofile('missions.f32'); json.dump(meta,open('missions.json','w'))
for i,m in enumerate(meta['missions']): print(i,m['flight'],m['date'],m['min'],'min',m['km'],'km',m['lines'],m['dir'])
