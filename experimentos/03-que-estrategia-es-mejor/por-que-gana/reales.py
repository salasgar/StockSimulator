# La cartera que comprar y mantener tenia al empezar a medir (anio 5), dejada quieta 45 anios, con tres maneras de reinvertir los dividendos; y cuanto de su ventaja es no soltar lo que se recompra
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *; from papel import simula
D0=5*252; out=[]
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,sigue=empresas(d); P,Q=d['P'],d['Q']; cap=P*Q; an=(T-1-D0)/252
    ri=np.zeros(T); ri[1:]=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1); I=np.cumsum(np.log1p(ri)); e=me['plantel'].index('comprar-mantener')
    V=d['POS'][:,e,:M]*P; adv=lambda t:(np.log(t[-1]/t[D0])-(I[-1]-I[D0]))/an*100; o={}
    o['lo que tenia, div a cada una en proporcion']=adv(simula(d,r,ayer,V[D0][None],'prop')[0])
    o['lo que tenia, div al indice']=adv(simula(d,r,ayer,V[D0][None],'indice')[0])
    # su cartera de cada dia, comparada con el indice que no suelta las recompradas ni compra las nuevas
    g=np.ones((T,M)); Y=np.zeros((T,M)); Y[D0]=Q[D0]
    for t in range(D0+1,T): Y[t]=np.where(sigue[t],Y[t-1]*d['S'][t],np.where(d['ID'][t]>=0,Q[t],0))
    c=P*Y; rq=np.zeros(T); rq[1:]=(c[:-1]*r[1:]).sum(1)/np.maximum(c[:-1].sum(1),1); s=V.sum(1); rc=(V[:-1]*r[1:]).sum(1)/s[:-1]
    o['acciones de verdad - indice']=(np.log1p(rc[D0:]).sum()-(I[-1]-I[D0]))/an*100
    o['bolsa quieta (sin emisiones ni recompras) - indice']=(np.log1p(rq[D0+1:]).sum()-(I[-1]-I[D0]))/an*100
    o['acciones de verdad - bolsa quieta']=o['acciones de verdad - indice']-o['bolsa quieta (sin emisiones ni recompras) - indice']
    # la ventaja por decadas
    x=np.log1p(rc[D0:])-np.log1p(ri[D0+1:]); 
    for k in range(5): o['  ventaja de sus acciones, decada %d'%(k+1)]=x[k*2520:(k+1)*2520].sum()/10*100
    out.append(o)
for k in out[0]: x=np.array([o[k] for o in out]); print('%-54s %6.2f ± %.2f  >0: %d/%d'%(k,x.mean(),1.96*x.std(ddof=1)/len(x)**.5,(x>0).sum(),len(x)))
