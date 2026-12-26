"""A modern magnetic map for each flight, made from every OTHER flight of the 2023 survey. 100 m grid.
Where the 2023 survey never went, the old map fills in. 'dist' = how far each cell is from a real reading."""
import numpy as np,pandas as pd,sys,os
from scipy.ndimage import gaussian_filter,distance_transform_edt,map_coordinates
os.makedirs('raw/new',exist_ok=True); D,NX,NY=100,1380,1080
d=pd.read_pickle('raw/flights.pkl')[['x','y','final_mag','flight_number']]
i=np.clip(np.round((d.x.values-204000)/D).astype(int),0,NX-1); j=np.clip(np.round((d.y.values-4120000)/D).astype(int),0,NY-1); k=j*NX+i; f=d.flight_number.values; v=d.final_mag.values.astype(float); del d
F=sorted(set(f)); n=NX*NY; S={q:np.bincount(k[f==q],v[f==q],n) for q in F}; C={q:np.bincount(k[f==q],minlength=n) for q in F}
St=sum(S.values()); Ct=sum(C.values())
old=np.fromfile('raw/oldmap.i16','<i2').reshape(432,552)/4; Y,X=np.mgrid[0:NY,0:NX]; O=map_coordinates(old,[Y*D/250,X*D/250],order=1)
for q in (F if len(sys.argv)<2 else map(int,sys.argv[1:])):
    s=(St-S[q]).reshape(NY,NX); c=(Ct-C[q]).reshape(NY,NX); has=c>0; val=np.where(has,s/np.maximum(c,1),0)
    base=O+np.median((val-O)[has]); r=np.where(has,val-base,0); w=has.astype(float); g=np.zeros_like(r); 
    for sg in (12,6,3,1.6,.8):                 # coarse to fine: each pass fills what the last one missed
        a=gaussian_filter((r-g)*w,sg); b=gaussian_filter(w,sg); g+=np.where(b>1e-4,a/np.maximum(b,1e-4),0)*np.minimum(1,b*2*np.pi*sg*sg/2)
    m=base+g; dist=distance_transform_edt(~has)*D
    np.clip(np.round(m*4),-32000,32000).astype('<i2').tofile(f'raw/new/{q}.i16'); np.minimum(np.round(dist/100),255).astype(np.uint8).tofile(f'raw/new/{q}.u8')
    me=f==q; e=v[me]-map_coordinates(m,[(np.clip(j[me],0,NY-1)),i[me]],order=1); dd=dist[j[me],i[me]]
    print(q,'err sd %.0f robust %.1f'%(e.std(),np.median(abs(e-np.median(e)))/.67),'by distance',[(lo,round(float(np.median(abs(e[(dd>=lo)&(dd<hi)]))/.67),1),int(((dd>=lo)&(dd<hi)).mean()*100)) for lo,hi in ((0,100),(100,300),(300,600),(600,99999)) if ((dd>=lo)&(dd<hi)).any()],flush=True)
