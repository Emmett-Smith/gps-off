"""The 2.6 GB survey CSV -> one small file per flight, only the columns used. Truth: GPS x, y, z."""
import pandas as pd,numpy as np,sys
cols=['time','date','radar','comp_mag','raw_mag','base','x','y','igrf','fiducial','flight_number','line_type','line_number','XFg','YFg','ZFg','corrected_gps_elev','dem','final_mag']
parts=[]
for c in pd.read_csv('raw/mag.csv',usecols=cols,chunksize=600000,na_values=['*'],low_memory=False):
    h=c.time.astype(str).str.split(':',expand=True).astype(np.float64)
    c['t']=h[0]*3600+h[1]*60+h[2]
    c=c.drop(columns='time'); 
    for k in c.columns:
        if c[k].dtype==np.float64 and k not in('x','y','t'): c[k]=c[k].astype(np.float32) if k not in('raw_mag','comp_mag','base','igrf') else c[k]
    parts.append(c)
d=pd.concat(parts); d.to_pickle('raw/flights.pkl'); print(len(d)); print(d.head(3).T)
g=d.groupby(['date','flight_number'])
print(g.agg(n=('x','size'),lines=('line_number','nunique'),lt=('line_type','first'),t0=('t','min'),t1=('t','max'),x0=('x','min'),x1=('x','max'),y0=('y','min'),y1=('y','max'),r=('radar','median'),f0=('fiducial','min'),f1=('fiducial','max')).round(0).to_string())
