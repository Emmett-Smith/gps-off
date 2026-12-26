import numpy as np
from scipy.ndimage import uniform_filter
d=np.load('raw/dem30.npy'); np.round(d).astype('<i2').tofile('raw/dem30.i16')
h=d[:3600//2*2,:4600//2*2]; h=(h[::2,::2]+h[1::2,::2]+h[::2,1::2]+h[1::2,1::2])/4   # cell centers sit 15 m in from the corner
np.round(h).astype('<i2').tofile('raw/dem60.i16'); print(h.shape)
m=np.load('raw/oldmap.npy')
# The old surveys flew higher and farther apart, so their map is a blurred view. Bring it down 400 m (standard potential-field
# continuation, waves under 1.5 km removed) and scale by 1.16. Both numbers were fit on the practice flights only.
ny,nx=m.shape; mu=m.mean(); q=np.pad(m-mu,60,mode='reflect'); K=np.hypot(np.fft.fftfreq(q.shape[0],250)[:,None],np.fft.rfftfreq(q.shape[1],250))*2*np.pi
m=1.16*np.fft.irfft2(np.fft.rfft2(q)*np.exp(np.minimum(K*400,3)-(K*1500/2/np.pi)**4),q.shape)[60:-60,60:-60]+mu
np.round(m*4).astype('<i2').tofile('raw/oldmap.i16'); print(m.shape,np.abs(m*4).max())
