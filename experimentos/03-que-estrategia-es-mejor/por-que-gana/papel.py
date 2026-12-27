# Carteras de papel: inversor de tamano cero que compra al cierre y no mueve precios ni paga costes. Frente al indice, puntos (ln) al anio.
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
import json as J
D0=5*252; ANIO=252
def simula(d,r,ayer,ini,modo,cada=1,desde=D0,hasta=None,masc=None):
    """ini: [carteras, empresas] valor inicial. modo de los dividendos: prop (a sus propias empresas en proporcion), menor (a la que menos pesa), caja, tira (se gastan aparte: no),
    indice (al indice). cada: sesiones entre reinversiones. Devuelve la riqueza total del conjunto por dia (suma de carteras) y pesos medios"""
    T=len(r) if hasta is None else hasta
    P,Q,DV,S=d['P'],d['Q'],d['D'],d['S']; cap=P*Q
    H=ini.copy(); caja=np.zeros(len(H)); tot=np.zeros(T); tot[desde]=H.sum(); W=np.zeros(r.shape)
    s=H.sum(0); W[desde]=s/s.sum(); suyas=ini>0
    for t in range(desde+1,T):
        dy=np.where(ayer[t],DV[t]/np.maximum(cap[t-1],1),0); vivo=ayer[t]&(d['ID'][t]==d['ID'][t-1])
        dy=np.where(vivo,dy,0); g=r[t]-dy
        div=H@dy; H=H*(1+g); H[:,~vivo]=0; caja=caja*(1+d['MAC'][t-1,1]/252)+div
        suyas=suyas&vivo
        if modo!='caja' and (t-desde)%cada==0:
            v=H.sum(1)
            if modo=='prop':
                f=np.where(v>0,caja/np.maximum(v,1e-300),0); H*=(1+f)[:,None]; caja=np.where(v>0,0,caja)
            elif modo=='menor':
                X=np.where(suyas,H,np.inf); k=X.argmin(1); ok=np.isfinite(X.min(1)); idx=np.where(ok)[0]; H[idx,k[idx]]+=caja[idx]; caja[idx]=0
            elif modo=='indice':
                w=cap[t]/cap[t].sum(); H+=caja[:,None]*w; caja[:]=0
        s=H.sum(0); tot[t]=s.sum()+caja.sum(); W[t]=s/max(s.sum(),1e-300)
    return tot,W
if __name__=='__main__':
    from pathlib import Path
    out=[]
    for dir in sys.argv[1:]:
        d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,_=empresas(d); cap=d['P']*d['Q']
        ri=np.zeros(T); ri[1:]=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1); I=np.cumsum(np.log1p(ri))
        w0=cap[D0]/cap[D0].sum(); vivas=np.where(d['ID'][D0]>=0)[0]; rng=np.random.default_rng(int(me.get('x',0))+7)
        adv=lambda tot,a=D0,b=T-1:(np.log(tot[b]/tot[a])-(I[b]-I[a]))/((b-a)/252)*100
        o={}
        o['todas las acciones del anio 5, div prop']=adv(simula(d,r,ayer,w0[None],'prop')[0])
        o['todas las acciones del anio 5, div al indice']=adv(simula(d,r,ayer,w0[None],'indice')[0])
        eq=np.zeros(M); eq[vivas]=1/len(vivas); o['a partes iguales y sin tocar, prop']=adv(simula(d,r,ayer,eq[None],'prop')[0])
        # sorteo como el de la estrategia: n log-uniforme 1-30, sin reposicion con peso por tamano, a partes iguales
        def sorteo(k,porpeso=True):
            H=np.zeros((k,M))
            for i in range(k):
                n=min(int(round(np.exp(rng.uniform(0,np.log(30))))),len(vivas)); p=w0[vivas] if porpeso else np.ones(len(vivas)); c=rng.choice(vivas,n,False,p/p.sum()); H[i,c]=1/n
            return H
        H=sorteo(400)
        o['sorteo como la estrategia, div prop']=adv(simula(d,r,ayer,H,'prop')[0])
        o['sorteo como la estrategia, div a la menor (126)']=adv(simula(d,r,ayer,H,'menor',126)[0])
        o['sorteo, div en caja']=adv(simula(d,r,ayer,H,'caja')[0])
        o['sorteo sin mirar el tamano, prop']=adv(simula(d,r,ayer,sorteo(400,False),'prop')[0])
        # equiponderada sin costes, reajustada a diario y al anio
        n=ayer.sum(1); e=np.zeros(T); e[1:]=np.where(ayer[1:],r[1:],0).sum(1)/n[1:]; o['partes iguales, reajuste diario']=(np.log1p(e[D0+1:]).sum()-(I[-1]-I[D0]))/((T-1-D0)/252)*100
        out.append(o); print(dir.split('/')[-1],' '.join('%6.2f'%x for x in o.values()),flush=True)
    for k in out[0]: x=np.array([o[k] for o in out]); print('%-50s %6.2f  et %.2f  >0: %d/%d'%(k,x.mean(),x.std(ddof=1)/len(x)**.5 if len(x)>1 else 0,(x>0).sum(),len(x)))
