"""USGS 1-arc-second elevation tiles resampled to a 30 m UTM grid -> dem30.npy"""
import numpy as np,tifffile,geo
from scipy.ndimage import map_coordinates
X0,Y0,NX,NY,D=204000,4120000,4600,3600,30     # west, south, columns, rows (row 0 is south)
big=np.zeros((7213,10825),np.float32)         # north edge 39.0017, west edge -109.0017
for la in (39,38):
    for lo in (109,108,107):
        a=tifffile.imread(f'raw/dem_n{la}w{lo}.tif'); r=(39-la)*3600; c=(109-lo)*3600
        big[r:r+3612,c:c+3612]=a[:big.shape[0]-r,:big.shape[1]-c]
t=tifffile.TiffFile('raw/dem_n39w109.tif').pages[0].tags
print('tie',t[33922].value,'scale',t[33550].value)
_,_,_,west,north,_=t[33922].value; s=t[33550].value[0]
out=np.zeros((NY,NX),np.float32)
for r in range(0,NY,200):
    y=Y0+D*np.arange(r,min(r+200,NY)); x=X0+D*np.arange(NX); xx,yy=np.meshgrid(x,y)
    lat,lon=geo.utm_inv(xx,yy)
    out[r:r+200]=map_coordinates(big,[(north-lat)/s-.5,(lon-west)/s-.5],order=1)
np.save('raw/dem30.npy',np.round(out*10).astype(np.int32)/10 if False else out)
print(out.min(),out.max(),out.shape)
