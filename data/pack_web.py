"""Everything the page needs, as plain script files so it opens with a double click. python pack_web.py 24 31 ... (missions)"""
import numpy as np,gzip,base64,json,sys,io
from PIL import Image
Image.MAX_IMAGE_PIXELS=None; W='../web/'
def grid(a):                      # store each cell as its difference from what its neighbors predict, high and low bytes apart
    a=a.astype(np.int32); p=np.zeros_like(a); p[1:,1:]=a[1:,:-1]+a[:-1,1:]-a[:-1,:-1]; p[0,1:]=a[0,:-1]; p[1:,0]=a[:-1,0]
    r=a-p; z=((r<<1)^(r>>31)).astype(np.uint16).ravel(); return np.r_[(z&255).astype(np.uint8),(z>>8).astype(np.uint8)].tobytes()
def put(f,items):
    s='window.PACK=window.PACK||{};'+''.join(f'PACK[{json.dumps(k)}]="{base64.b64encode(v).decode()}";' for k,v in items.items()); open(W+f,'w').write(s); print(f,round(len(s)/1e6,2),'MB')
gz=lambda b:gzip.compress(b,9,mtime=0)
dem=np.fromfile('raw/dem60.i16','<i2').reshape(1800,2300); old=np.fromfile('raw/oldmap.i16','<i2').reshape(432,552)
D=json.load(open('missions.json')); F=np.fromfile('missions.f32','<f4').reshape(-1,8); w=D['igrf']
pick=list(map(int,sys.argv[1:])); ms=[]
for i in pick:
    m=D['missions'][i]; a=F[m['off']//8:m['off']//8+m['n']].astype(np.float64); q=np.round(a[:,:6]*[1,1,1,10,10,10]).astype(np.int32)   # seconds, meters, 0.1 m, 0.1 m, 0.1 nT
    ms.append({**{k:m[k] for k in('flight','date','min','km','lines','n','dir')},'id':i}); m['pack']=gz(np.diff(q,axis=0,prepend=np.zeros((1,6),int)).T.astype('<i4').tobytes())
put('ground.js',{'dem':gz(grid(dem)),'old':gz(grid(old)),**{f'm{i}':D['missions'][i]['pack'] for i in pick},'meta':gz(json.dumps(dict(igrf=w,missions=ms)).encode())})
b=io.BytesIO(); Image.open('raw/img.jpg').convert('RGB').save(b,'JPEG',quality=78,optimize=True,progressive=True); put('photo.js',{'photo':b.getvalue()})
for f in sorted({D['missions'][i]['flight'] for i in pick}): put(f'modern{f}.js',{f'new{f}':gz(grid(np.round(np.fromfile(f'raw/new/{f}.i16','<i2').reshape(1080,1380)/8)))})
