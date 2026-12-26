"""Colorado 500 m magnetic map (surveys flown 1952-1986) resampled to a 250 m UTM grid -> oldmap.npy"""
import numpy as np,geo
from scipy.ndimage import map_coordinates
L=open('raw/oldmap/data/co_mag_gxf').read(); body=L[L.index('#GRID')+5:]
g=np.array(body.split()[:1260*909],float).reshape(909,1260); g[g>1e29]=np.nan
X0,Y0,D,NX,NY=204000,4120000,250,552,432
x,y=np.meshgrid(X0+D*np.arange(NX),Y0+D*np.arange(NY))
lat,lon=geo.utm_inv(x,y); la,lo=geo.to_nad27(lat,lon); u,v=geo.lcc(la,lo)
m=map_coordinates(g,[(v+2)/.5,(u+317.5)/.5],order=1)
np.save('raw/oldmap.npy',m); print(np.isnan(m).mean(),np.nanmin(m),np.nanmax(m),np.nanstd(m))
print('datum shift m',(lo-lon).mean()*88000,(la-lat).mean()*111000)
