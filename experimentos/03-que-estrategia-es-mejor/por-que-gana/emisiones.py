# 1) Indices alternativos: el mismo calculo que el indice, pero sin contar las acciones nuevas (ampliaciones) ni las que las empresas recompran.
# 2) Que hace la accion despues de una ampliacion.  3) El fondo indice: por que va por detras.
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252; out=[]; ev={'necesidad':[],'oportunidad':[]}; nev={'necesidad':0,'oportunidad':0}; rec=[]
def indice(Qx,P,r,ini):
    # pesos = P*Qx; dividendos reinvertidos en proporcion
    c=P*Qx; return np.log1p((c[ini:-1]*r[ini+1:]).sum(1)/c[ini:-1].sum(1)).sum()
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,sigue=empresas(d); P,Q,ID,Sp=d['P'],d['Q'],d['ID'],d['S']; an=(T-1-D0)/252
    # factor diario de cambio de acciones, sin splits
    g=np.ones((T,M)); g[1:]=np.where(sigue[1:],Q[1:]/np.maximum(Q[:-1]*Sp[1:],1),1); g=np.where(abs(g-1)<1e-5,1,g)
    up=np.maximum(g,1); dn=np.minimum(g,1)
    def acc(f):  # acciones (unidades actuales) con solo los cambios f desde que la empresa entra (o desde el anio 5)
        X=np.zeros((T,M)); X[D0]=Q[D0]
        for t in range(D0+1,T): X[t]=np.where(sigue[t],X[t-1]*Sp[t]*f[t],np.where(ID[t]>=0,Q[t],0))
        return X
    base=indice(Q,P,r,D0); o={}
    o['sin ampliaciones ni recompras']=indice(acc(np.ones_like(g)),P,r,D0)-base
    o['sin ampliaciones (con recompras)']=indice(acc(dn),P,r,D0)-base
    o['sin recompras (con ampliaciones)']=indice(acc(up),P,r,D0)-base
    X=acc(g); Y=X.copy(); 
    for t in range(D0+1,T): Y[t]=np.where(ID[t]>=0,np.where(sigue[t],Y[t-1]*Sp[t]*g[t],0),0)
    o['sin salidas a bolsa']=indice(Y,P,r,D0)-base
    Y=np.zeros((T,M)); Y[D0]=Q[D0]
    for t in range(D0+1,T): Y[t]=np.where(sigue[t],Y[t-1]*Sp[t],0)
    o['sin ninguna de las tres']=indice(Y,P,r,D0)-base
    o['solo lo que esta en manos de alguien (sin CTA.REAL)']=indice(np.maximum(Q-d['REAL'],0),P,r,D0)-base
    # fondo
    ri=np.zeros(T); c=P*Q; ri[1:]=(c[:-1]*r[1:]).sum(1)/c[:-1].sum(1); li=np.log1p(ri)
    V=d['FONDO']*P; W=V.sum(1)+d['FCAJA']; rf=d['FP'][1:,0]/d['FP'][:-1,0]-1
    acc_=np.log1p((V[D0:-1]*r[D0+1:]).sum(1)/V[D0:-1].sum(1)).sum()-li[D0+1:].sum()
    con=np.log1p((V[D0:-1]*r[D0+1:]).sum(1)/W[D0:-1]).sum()-li[D0+1:].sum(); nav=np.log1p(rf[D0:]).sum()-li[D0+1:].sum()
    k=d['FCAJA']/W; o['fondo: sus acciones']=acc_; o['fondo: con su caja']=con; o['fondo: liquidativo']=nav; o['fondo: caja media x mercado']=-(k[D0:].mean())*li[D0+1:].sum()
    out.append({k:v/an*100 for k,v in o.items()})
    ex=np.cumsum(np.where(sigue,np.log1p(np.where(sigue,r,0))-li[:,None],0),0); ultimo=np.zeros((T,M))
    for u in me['sucesos']:
        if u['tipo']!='ampliacion' or u['dia']<D0 or u['dia']+756>=T: continue
        t,j=u['dia'],u['casilla']; q=[]
        for h in (-252,-63,63,252,756):
            s=t+h
            if s<0 or ID[s,j]!=ID[t,j]: q.append(np.nan if h<0 else -1.0)
            else: v=ex[s,j]-ex[t,j]; q.append(np.expm1(v) if h>0 else np.expm1(-v))
        ev[u['motivo']].append(q)
    # rotacion por ampliaciones y recompras, en partes de la bolsa al anio
    cc=c[:-1]*(g[1:]-1)*r.shape[0]*0 if False else c[:-1]*(g[1:]-1); tot=c[:-1].sum(1)[:,None]; z=(cc/tot)[D0:]
    rec.append([z[z>0].sum()/an*100,z[z<0].sum()/an*100])
for k in out[0]: x=np.array([o[k] for o in out]); print('%-52s %6.2f ± %.2f  >0: %d/%d'%(k,x.mean(),1.96*x.std(ddof=1)/len(x)**.5 if len(x)>1 else 0,(x>0).sum(),len(x)))
for k,l in ev.items():
    l=np.array(l); 
    if len(l): print('ampliacion por',k,len(l),'exceso sobre el indice: anio antes, trim. antes, trim. despues, 1 anio, 3 anios (medias)',np.round(np.nanmean(l,0)*100,1),' desaparecen en 3 anios: %.0f%%'%(100*(l[:,4]==-1).mean()))
print('acciones nuevas y recompradas, % de la bolsa al anio',np.round(np.mean(rec,0),2))
