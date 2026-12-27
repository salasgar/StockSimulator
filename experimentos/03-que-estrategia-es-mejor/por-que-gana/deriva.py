# Una cartera que empieza siendo identica al indice y no se toca: ¿se va cargando de empresas baratas y que reparten? (de papel)
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *; from papel import simula
D0=5*252; o=[];a_=[]
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,sigue=empresas(d); P,Q,ID=d['P'],d['Q'],d['ID']; cap=P*Q; wi=cap/cap.sum(1)[:,None]
    ri=np.zeros(T); ri[1:]=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1); I=np.cumsum(np.log1p(ri)); an=(T-1-D0)/252
    X=[];adv=[]
    for modo in('prop','indice'):
        tot,W=simula(d,r,ayer,wi[D0][None],modo); adv.append((np.log(tot[-1]/tot[D0])-(I[-1]-I[D0]))/an*100); x=[]
        for y in(0,5,10,20,30,40,49):
            a=D0+252*y; j=ID[a]>=0; ey=d['BEN'][a,j]/cap[a,j]; z=(ey-ey.mean())/ey.std(); x.append(((W[a,j]-wi[a,j])*z).sum())
        X.append(x)
    e=me['plantel'].index('comprar-mantener'); V=d['POS'][:,e,:M]*P; x=[]
    for y in(0,5,10,20,30,40,49):
        a=D0+252*y; j=ID[a]>=0; ey=d['BEN'][a,j]/cap[a,j]; z=(ey-ey.mean())/ey.std(); x.append(((V[a,j]/V[a].sum()-wi[a,j])*z).sum())
    X.append(x); o.append(X); a_.append(adv)
o=np.array(o).mean(0); print('anios medidos          ',(0,5,10,20,30,40,49))
for n,x in zip(['quieta, div a lo suyo','quieta, div al indice','comprar y mantener real'],o): print('%-24s'%n,np.round(x,2))
a_=np.array(a_); print('ventaja quieta: div a lo suyo %.2f ± %.2f, div al indice %.2f ± %.2f'%(a_[:,0].mean(),1.96*a_[:,0].std(ddof=1)/len(a_)**.5,a_[:,1].mean(),1.96*a_[:,1].std(ddof=1)/len(a_)**.5),'>0:',(a_>0).sum(0),len(a_))
