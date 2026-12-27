# Cuanto de la ventaja se debe solo a tener mas de las baratas: cada anio se parten las empresas en 5 grupos por beneficio/precio (o por tamano) y se cambia cada empresa por la media (por tamano) de su grupo
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252; QU=['comprar-mantener','aportacion','mono','per','momentum']; o={}
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,sigue=empresas(d); P,Q,ID=d['P'],d['Q'],d['ID']; cap=P*Q; ri=np.zeros(T); ri[1:]=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1)
    for ras in('barata','tamano'):
        G=np.zeros((T,M),int)-1
        for a in range(D0,T,63):
            j=np.where(ID[a]>=0)[0]; s=d['BEN'][a,j]/cap[a,j] if ras=='barata' else cap[a,j]; q=np.argsort(np.argsort(s))*5//len(j); b=min(a+63,T); G[a:b]=-1
            for x,k in zip(j,q): G[a:b,x]=np.where(ID[a:b,x]==ID[a,x],k,-1)
        t=np.arange(D0,T-1); g=G[t]; c=cap[t]; y=r[t+1]; Rg=np.stack([(c*y*(g==k)).sum(1)/np.maximum((c*(g==k)).sum(1),1) for k in range(-1,5)],1)
        for n in QU:
            h=d['POS'][t,me['plantel'].index(n),:M]*P[t]; s=h.sum(1); ok=s>0; h=h/np.maximum(s,1e-9)[:,None]
            est=sum((h*(g==k)).sum(1)*Rg[:,k+1] for k in range(-1,5)); o.setdefault((ras,n),[]).append([(np.log1p((h*y).sum(1))-np.log1p(ri[t+1]))[ok].mean()*25200,(np.log1p(est)-np.log1p(ri[t+1]))[ok].mean()*25200])
for k,v in o.items(): v=np.array(v); print('%-8s %-18s ventaja de sus acciones %5.2f; por el grupo %5.2f ± %.2f; resto %5.2f ± %.2f'%(*k,v[:,0].mean(),v[:,1].mean(),1.96*v[:,1].std(ddof=1)/len(v)**.5,(v[:,0]-v[:,1]).mean(),1.96*(v[:,0]-v[:,1]).std(ddof=1)/len(v)**.5))
