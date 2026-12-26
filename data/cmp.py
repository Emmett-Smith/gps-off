import pandas as pd,numpy as np
from scipy.ndimage import map_coordinates,uniform_filter1d
d=pd.read_pickle('raw/flights.pkl'); m=np.load('raw/oldmap.npy')
d['mag']=d.raw_mag-d.igrf
f=lambda x,y:map_coordinates(m,[(y-4120000)/250,(x-204000)/250],order=1)
s=d.iloc[::10].copy(); 
def score(dx,dy):
    p=f(s.x+dx,s.y+dy); return np.corrcoef(p,s.mag)[0,1]
for dy in (-2000,-1000,-500,0,500,1000,2000): print(dy,[round(score(dx,dy),4) for dx in (-2000,-1000,-500,0,500,1000,2000)])
d['old']=f(d.x,d.y); d['e']=d.mag-d.old
for fl,g in d.groupby('flight_number'):
    out=[]
    for w in (1,100,200,400): # 5 m per row
        a=uniform_filter1d(g.mag.values,w); b=uniform_filter1d(g.old.values,w); e=a-b; out.append(e.std().round(0))
    print(fl,'corr %.2f'%np.corrcoef(g.mag,g.old)[0,1],'std mag %.0f old %.0f'%(g.mag.std(),g.old.std()),'bias %.0f'%g.e.mean(),'err std @5,500,1000,2000m',out,'raw-comp std %.1f'%(g.raw_mag-g.comp_mag).std(),'base var %.0f'%(g.base-g.igrf*0).std())
