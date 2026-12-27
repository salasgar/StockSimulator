# Aporte de cada empresa y de cada sector: suma de (peso en la estrategia - peso en el indice) x (rentabilidad de la empresa - la del indice)
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252; SECT=['tecno','c.bas','c.cic','salud','indus','energ','s.pub','finan']
import os
Q=os.environ.get('E','comprar-mantener'); sec=[]; tam=[]; conc=[]
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,sigue=empresas(d); cap=d['P']*d['Q']; wi=cap/cap.sum(1)[:,None]
    V=d['POS'][:,me['plantel'].index(Q),:M]*d['P']; w=V/np.maximum(V.sum(1),1e-9)[:,None]; ri=(wi[:-1]*r[1:]).sum(1)
    c=(w[:-1]-wi[:-1])*(r[1:]-ri[:,None]); c=c[D0:]; an=len(c)/252
    s=d['SEC'][:-1][D0:].astype(int); act=(w-wi)[:-1][D0:]
    sec.append([[c[s==k].sum()/an*100, act[s==k].sum()/len(c)*100] for k in range(8)])
    ids=d['ID'][:-1][D0:].astype(int); u=[(c[ids==i].sum()/an*100,i,act[ids==i].mean()*100,w[:-1][D0:][ids==i].mean()*100,(r[1:][D0:][ids==i]-ri[D0:][np.where(ids==i)[0]]).mean()*252*100) for i in np.unique(ids[ids>=0])]
    u.sort(); conc.append(sum(x[0] for x in u))
    if len(sys.argv)<4:
        print('empresa: aporte, id, peso activo medio, peso, exceso de rentabilidad anual'); 
        for x in u[:6]+u[-10:]: print('  %6.2f %3d %6.2f %6.2f %7.2f'%x)
sec=np.array(sec); print(Q,'aporte total',np.mean(conc))
for k in range(8): print(SECT[k],'aporte %.2f±%.2f  peso activo %.2f'%(sec[:,k,0].mean(),sec[:,k,0].std()/max(1,len(sec)-1)**.5,sec[:,k,1].mean()))
