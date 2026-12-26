import pandas as pd,numpy as np,geo
from scipy.ndimage import map_coordinates
d=pd.read_pickle('raw/flights.pkl'); d['row']=np.arange(len(d))
dem=np.load('raw/dem30.npy')
d['h']=map_coordinates(dem,[(d.y-4120000)/30,(d.x-204000)/30],order=1)
d['agl']=d.corrected_gps_elev-d.h
e=d.radar-d.agl
d['e']=e
print('contractor dem - usgs', (d.dem-d.h).describe())
for f,g in d.groupby('flight_number'):
    lines=g.groupby(['date','line_number'],sort=False).agg(t0=('t','min'),n=('t','size'),y0=('y','first'),y1=('y','last'),x=('x','first'),x1=('x','last'),r=('row','min'))
    gap=[]
    p=None
    q=np.percentile(g.e.dropna(),[5,25,50,75,95]).round(1)
    good=(g.radar>20).mean(); bad=(np.abs(g.e-q[2])<30).mean()
    print(f,len(g),'laser nan %.2f >20m %.2f  within30 %.2f'%(g.radar.isna().mean(),good,bad),'err pct',q,'agl med',round(g.agl.median()), 'magnan',g.raw_mag.isna().sum(),'final',np.percentile(g.final_mag,[5,50,95]).round())
g=d[d.flight_number==8]
L=g.groupby(['date','line_number'],sort=False).agg(t0=('t','min'),t1=('t','max'),f0=('fiducial','min'),n=('t','size'),y0=('y','first'),y1=('y','last'),x=('x','first'),x1=('x','last')).round(0)
L=L.sort_values(['date','t0']); print(L.to_string())
