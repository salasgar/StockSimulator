# Por que el fondo indice va por detras del indice: descuento exacto de cada dia. log(1+nav) - log(1+indice) ~ (cartera-indice)(1-k) - k*indice - costes
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252; o=[]
for dir in sys.argv[1:]:
    d=leer(dir); T=d['meta']['DIAS']; r,ayer,sigue=empresas(d); P,Q=d['P'],d['Q']; c=P*Q; ri=(c[:-1]*r[1:]).sum(1)/c[:-1].sum(1)
    V=d['FONDO']*P; v=V.sum(1); W=v+d['FCAJA']; k=(d['FCAJA']/W)[:-1]; ra=(V[:-1]*r[1:]).sum(1)/v[:-1]; nav=d['FP'][1:,0]/d['FP'][:-1,0]-1
    s=slice(D0,None); an=(T-1-D0)/252; f=lambda x:x[s].sum()/an*100
    km=k[s].mean(); part=d['FP'][:,0]; 
    # flujo de participaciones: crecimiento de W no debido a rentabilidad
    fl=np.r_[0,W[1:]/W[:-1]/(1+nav)-1][:-1]       # el de ayer (conocido al cierre de ayer)
    o.append([f(nav-ri),f((1-k)*(ra-ri)),f(-km*ri),f(-(k-km)*ri),f(nav-(1-k)*ra),np.corrcoef(k[s],ri[s])[0,1],abs(k[s]).mean()*100,(k[s]>.03).mean()*100,f(-(k-km)*ri*(k>.03)), np.abs(fl[s]).sum()/an*100, np.corrcoef(fl[s],ri[s])[0,1]])
N=['fondo - indice (aritm.)','sus acciones frente al indice','caja media','caja a destiempo','comisiones, horquilla y gasto','corr(caja, bolsa al dia sig.)','caja media %','dias con caja >3 %','  a destiempo, solo dias caja>3%','entradas y salidas, % del fondo al anio','corr(flujo de ayer, bolsa hoy)']
o=np.array(o)
for i,n in enumerate(N): print('%-42s %7.2f ± %.2f'%(n,o[:,i].mean(),1.96*o[:,i].std(ddof=1)/max(1,len(o))**.5 if len(o)>1 else 0))
