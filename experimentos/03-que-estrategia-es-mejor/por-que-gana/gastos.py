# ¿cambia la cuenta que cada inversor saque una cantidad FIJA (el 3 % al anio de la riqueza media), de modo que los que van mal pesan cada vez menos?
# Carteras de papel sorteadas como las de la estrategia; dividendos a la que menos pesa; lo que falta para el gasto se vende de la mayor. Rentabilidad del conjunto ponderada por tiempo.
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
import os
D0=5*252; INI=int(os.environ.get("INI",D0))
def corre(d,r,ayer,H,gasto,modo):
    T=len(r); cap=d['P']*d['Q']; ln=0; H=H.copy(); viv=H>0; tw=np.zeros(T)
    for t in range(INI+1,T):
        s0=H.sum(); vivo=ayer[t]&(d['ID'][t]==d['ID'][t-1]); dy=np.where(vivo,d['D'][t]/np.maximum(cap[t-1],1),0); div=H@dy
        H=H*(1+r[t]-dy); H[:,~vivo]=0; viv&=vivo; tw[t]=np.log((H.sum()+div.sum())/s0)
        L=H.sum()/len(H)                                  # riqueza media por inversor sembrado
        neto=div-gasto*L/252                              # lo que entra menos lo que gasta
        W=H.sum(1); act=np.where(W>0)[0]
        if modo=='prop': H[act]*=np.maximum(0,1+neto[act]/W[act])[:,None]
        else:
            X=np.where(viv[act],H[act],np.inf); kmin=X.argmin(1); kmax=H[act].argmax(1); n=neto[act]; k=np.where(n>0,kmin,kmax); H[act,k]=np.maximum(0,H[act,k]+n)
        m=H.sum(1)<gasto*L/12; H[m]=0
    return tw
o=[]
for dir in sys.argv[1:]:
    d=leer(dir); T,M=d['meta']['DIAS'],d['meta']['M']; r,ayer,_=empresas(d); cap=d['P']*d['Q']; ri=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1); an=(T-1-D0)/252
    v=np.where(d['ID'][INI]>=0)[0]; w=cap[INI,v]/cap[INI,v].sum(); rng=np.random.default_rng(7); H=np.zeros((400,M))
    for i in range(400): n=min(int(round(np.exp(rng.uniform(0,np.log(30))))),len(v)); H[i,rng.choice(v,n,False,w)]=1/n
    b=np.log1p(ri[D0:]).sum(); o.append([(corre(d,r,ayer,H,g,m)[D0+1:].sum()-b)/an*100 for m in('prop','menor') for g in(0,.03)]); print(np.round(o[-1],2),flush=True)
o=np.array(o)
for i,n in enumerate(['proporcion, sin gastos','proporcion, gasto fijo 3 %','menor/mayor, sin gastos','menor/mayor, gasto fijo 3 %']): print('%-32s %6.2f ± %.2f'%(n,o[:,i].mean(),1.96*o[:,i].std(ddof=1)/len(o)**.5))
