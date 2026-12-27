# De donde sale la ventaja de las acciones de una estrategia: por lo que tiene (carteras congeladas al empezar cada tramo) o por lo que opera dentro del tramo
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252
QUIEN=['comprar-mantener','aportacion','mono','equiponderada','per','esperar-caida','contraria','momentum','valor-intrinseco']
res={}
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M,A=me['DIAS'],me['M'],me['A']; r,ayer,sigue=empresas(d); cap=d['P']*d['Q']
    ri=np.zeros(T); ri[1:]=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1); li=np.log1p(ri); an=(T-D0-1)/252
    rf=np.zeros((T,2)); rf[1:]=d['FP'][1:]/d['FP'][:-1]-1
    for n in QUIEN+['fondo','inversores','creador']:
        if n=='fondo': V=d['FONDO']*d['P']
        elif n=='creador': V=d['CREA']*d['P']
        elif n=='inversores': V=d['POS'][:,:,:M].sum(1)*d['P']
        else: V=d['POS'][:,me['plantel'].index(n),:M]*d['P']
        with np.errstate(all='ignore'): w=np.where(V.sum(1)[:,None]>0,V/V.sum(1)[:,None],0)
        real=np.log1p((w[D0:-1]*r[D0+1:]).sum(1)).sum()-li[D0+1:].sum()
        o={'real':real/an*100}
        for L in (21,252,1260):
            s=0
            for a in range(D0,T-1,L):
                b=min(a+L,T-1); h=w[a].copy()
                if h.sum()==0: continue
                v=1.0
                for t in range(a+1,b+1):
                    h=h*(1+r[t]); h[~sigue[t]]=0     # dividendos a la misma empresa
                s+=np.log(h.sum())-li[a+1:b+1].sum()
            o[f'cong{L}']=s/an*100
        res.setdefault(n,[]).append(o)
for n,l in res.items(): print('%-18s'%n,'  '.join('%s %6.2f±%.2f'%(k,np.mean([o[k] for o in l]),np.std([o[k] for o in l])/max(1,len(l)-1)**.5) for k in l[0]))
