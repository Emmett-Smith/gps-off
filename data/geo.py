"""Map projections written out by hand: UTM zone 13 (WGS84) and the 2000 Colorado map's Lambert projection (NAD27)."""
import numpy as np
A,F=6378137.0,1/298.257223563
K0,LON0=0.9996,np.radians(-105.0)

def utm(lat,lon):
    e2=F*(2-F); ep=e2/(1-e2); p=np.radians(lat); l=np.radians(lon)-LON0
    N=A/np.sqrt(1-e2*np.sin(p)**2); T=np.tan(p)**2; C=ep*np.cos(p)**2; a=l*np.cos(p)
    M=A*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)
         +(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-(35*e2**3/3072)*np.sin(6*p))
    x=K0*N*(a+(1-T+C)*a**3/6+(5-18*T+T*T+72*C-58*ep)*a**5/120)+500000
    y=K0*(M+N*np.tan(p)*(a*a/2+(5-T+9*C+4*C*C)*a**4/24+(61-58*T+T*T+600*C-330*ep)*a**6/720))
    return x,y

def utm_inv(x,y):
    e2=F*(2-F); ep=e2/(1-e2); M=y/K0
    mu=M/(A*(1-e2/4-3*e2**2/64-5*e2**3/256)); e1=(1-np.sqrt(1-e2))/(1+np.sqrt(1-e2))
    p=mu+(3*e1/2-27*e1**3/32)*np.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*np.sin(4*mu)+(151*e1**3/96)*np.sin(6*mu)
    C=ep*np.cos(p)**2; T=np.tan(p)**2; N=A/np.sqrt(1-e2*np.sin(p)**2); R=A*(1-e2)/(1-e2*np.sin(p)**2)**1.5
    D=(x-500000)/(N*K0)
    lat=p-(N*np.tan(p)/R)*(D*D/2-(5+3*T+10*C-4*C*C-9*ep)*D**4/24+(61+90*T+298*C+45*T*T-252*ep-3*C*C)*D**6/720)
    lon=LON0+(D-(1+2*T+C)*D**3/6+(5-2*C+28*T-3*C*C+8*ep+24*T*T)*D**5/120)/np.cos(p)
    return np.degrees(lat),np.degrees(lon)

def to_nad27(lat,lon):
    """WGS84 to NAD27, abridged Molodensky with the published western-US offsets. Good to about 10 m."""
    a,f=6378206.4,1/294.9786982; da=A-a; df=F-f; dx,dy,dz=8.0,-159.0,-175.0   # WGS84 -> NAD27
    p=np.radians(lat); l=np.radians(lon); e2=F*(2-F); s,c=np.sin(p),np.cos(p)
    N=A/np.sqrt(1-e2*s*s); R=A*(1-e2)/(1-e2*s*s)**1.5
    dp=(-dx*s*np.cos(l)-dy*s*np.sin(l)+dz*c+(-(A*df+F*da))*np.sin(2*p))/R
    dl=(-dx*np.sin(l)+dy*np.cos(l))/(N*c)
    return lat+np.degrees(dp),lon+np.degrees(dl)

def lcc(lat,lon):
    """Kilometers in the Colorado map's grid."""
    a,b=6378.2064,6356.5838; e=np.sqrt(1-(b/a)**2); r=np.radians
    m=lambda p:np.cos(p)/np.sqrt(1-(e*np.sin(p))**2)
    t=lambda p:np.tan(np.pi/4-p/2)/((1-e*np.sin(p))/(1+e*np.sin(p)))**(e/2)
    p1,p2,p0,l0=r(33.0),r(45.0),r(37.0),r(-105.5)
    n=np.log(m(p1)/m(p2))/np.log(t(p1)/t(p2)); G=m(p1)/(n*t(p1)**n)
    rho=a*G*t(r(lat))**n; rho0=a*G*t(p0)**n; th=n*(r(lon)-l0)
    return rho*np.sin(th),rho0-rho*np.cos(th)
