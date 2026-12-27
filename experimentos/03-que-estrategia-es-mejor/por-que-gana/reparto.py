# Empresas que mas reparten (dividendos + recompras - ampliaciones, en el ultimo anio, entre su precio) y empresas baratas (beneficio esperado entre precio): lo que rinden despues
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252; QU=['comprar-mantener','aportacion','mono','per','momentum']; R=[];EXP=[];SLO=[]
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,sigue=empresas(d); P,Q,ID=d['P'],d['Q'],d['ID']; cap=P*Q
    ri=np.zeros(T); ri[1:]=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1); I=np.cumsum(np.log1p(ri)); CR=np.cumsum(np.log1p(np.where(sigue,r,0)),0)
    dy=np.where(sigue,d['D']/np.maximum(np.roll(cap,1,0),1),0); g=np.zeros((T,M)); g[1:]=np.where(sigue[1:],1-Q[1:]/np.maximum(Q[:-1]*d['S'][1:],1),0); g=np.where(abs(g)<1e-5,0,g)
    C1=np.cumsum(dy,0); C2=np.cumsum(g,0); f=[];x_=[];s_=[]
    for a in range(D0,T-273,252):
        j=np.where((ID[a]>=0)&(ID[a-252]==ID[a]))[0]; w=cap[a,j]/cap[a,j].sum(); ey=d['BEN'][a,j]/cap[a,j]; dv=C1[a,j]-C1[a-252,j]; bb=C2[a,j]-C2[a-252,j]
        def fut(u,v): return np.where(ID[v,j]==ID[u,j],np.expm1(CR[v,j]-CR[u,j]),-1.)-np.expm1(I[v]-I[u])
        y=fut(a,a+252); ym=fut(a+21,a+273); fila=[]
        for s in (ey,dv+bb,dv,bb):
            o=np.argsort(s); n=len(j)//4; 
            for q in (o[-n:],o[:n]): fila.append((w[q]*y[q]).sum()/w[q].sum()*100)
        o=np.argsort(ey); n=len(j)//4; fila+= [(w[o[-n:]]*ym[o[-n:]]).sum()/w[o[-n:]].sum()*100,(w[o[:n]]*ym[o[:n]]).sum()/w[o[:n]].sum()*100]
        f.append(fila); Z=np.stack([(s-s.mean())/(s.std()+1e-12) for s in (ey,dv+bb)],1)
        s_.append(np.linalg.lstsq(np.c_[np.ones(len(j)),Z]*np.sqrt(w)[:,None],y*np.sqrt(w),rcond=None)[0][1:]*100)
        x_.append([[((h/h.sum()-w)@Z[:,k]) if (h:=d['POS'][a,me['plantel'].index(q),j]*P[a,j]).sum()>0 else np.nan for k in(0,1)] for q in QU])
    R.append(np.mean(f,0)); EXP.append(np.nanmean(x_,0)); SLO.append(np.mean(s_,0))
R=np.array(R); n=len(R); N=['baratas (cuarta parte)','caras','que mas reparten en total','que menos','mas dividendo','menos dividendo','mas recompran','mas amplian o menos recompran','baratas, comprando un mes despues','caras, un mes despues']
for i,k in enumerate(N): print('%-36s frente al indice, al anio siguiente %6.2f ± %.2f'%(k,R[:,i].mean(),1.96*R[:,i].std(ddof=1)/n**.5))
print('pendiente conjunta por desviacion: barata %.2f, reparte %.2f'%tuple(np.mean(SLO,0))); E=np.mean(EXP,0)
for q,e in zip(QU,E): print('  de mas en %-18s baratas %5.2f  reparten %5.2f (desviaciones)'%(q,*e))
