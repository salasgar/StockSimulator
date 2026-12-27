# Que empresas tiene de mas una estrategia y que empresas rinden mas. Cada anio: rasgos conocidos al empezar, rentabilidad (con dividendos) del anio siguiente.
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252; L=252
NOM=['tamano','beneficio/precio','div/precio','rent 1 anio','rent 5 anios','emision neta 5a','antiguedad','x noticias']
QU=['comprar-mantener','aportacion','mono','per','esperar-caida','momentum','contraria']
SL=[];EX={q:[] for q in QU};CC={q:[] for q in QU};SLM=[]
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M=me['DIAS'],me['M']; r,ayer,sigue=empresas(d); P,Qe,ID=d['P'],d['Q'],d['ID']; cap=P*Qe
    lr=np.log1p(np.where(sigue,r,0)); CR=np.cumsum(lr,0); F=np.cumsum(np.log(d['S']),0)   # split acumulado
    LQ=np.log(np.maximum(Qe,1))-F; DY=np.cumsum(np.where(sigue,np.divide(d['D'],np.maximum(cap,1)),0),0)
    nac={}; 
    for t in range(0,T):
        pass
    naci=np.zeros((T,M)); 
    for t in range(1,T): naci[t]=np.where(ID[t]==ID[t-1],naci[t-1],t)
    sl=[];ex={q:[] for q in QU};slm=[]
    for a in range(D0,T-L,L):
        ok=(ID[a]>=0)&(a-naci[a]>=252)|((ID[a]>=0)&(naci[a]==0)); j=np.where(ok)[0]; b=a+L
        q5=np.minimum(a-1260+0,a); viejo=naci[a,j]<=a-1260
        y=np.where(ID[b,j]==ID[a,j],np.expm1(CR[b,j]-CR[a,j]),-1.0)
        # ojo: si quebro, ID cambia y la rentabilidad es -1
        i5=np.maximum(naci[a,j],a-1260).astype(int); i1=np.maximum(naci[a,j],a-252).astype(int)
        R=np.stack([np.log(cap[a,j]),d['BEN'][a,j]/cap[a,j],DY[a,j]-DY[i1,j],CR[a,j]-CR[i1,j],CR[a,j]-CR[i5,j],LQ[a,j]-LQ[i5,j],np.minimum(a-naci[a,j],5000)/252,d['X'][a,j]],1)
        w=cap[a,j]/cap[a,j].sum(); mu=(w[:,None]*R).sum(0); Z=(R-R.mean(0))/(R.std(0)+1e-12)
        yb=y-(w*y).sum()
        X=np.c_[np.ones(len(j)),Z]; W=np.sqrt(w)[:,None]
        slm.append(np.linalg.lstsq(X*W,yb*W[:,0],rcond=None)[0][1:]*100)
        sl.append([np.sum(w*(Z[:,k]-(w*Z[:,k]).sum())*yb)/np.sum(w*(Z[:,k]-(w*Z[:,k]).sum())**2)*100 for k in range(8)])
        for q in QU:
            h=d['POS'][a,me['plantel'].index(q),j]*P[a,j]
            if h.sum()>0: ex[q].append(((h/h.sum()-w)[:,None]*Z).sum(0))
    SL.append(np.mean(sl,0)); SLM.append(np.mean(slm,0))
    for q in QU: EX[q].append(np.mean(ex[q],0) if ex[q] else np.full(8,np.nan))
SL=np.array(SL);SLM=np.array(SLM);n=len(SL); et=lambda x:np.nanstd(x,0)/max(1,n-1)**.5
print('%-18s'%'rasgo','pendiente sola (pts/anio por desviacion)   conjunta      ','  '.join(q[:12] for q in QU))
for k in range(8): print('%-18s %6.2f±%.2f   %6.2f±%.2f    '%(NOM[k],SL[:,k].mean(),et(SL)[k],SLM[:,k].mean(),et(SLM)[k]),'  '.join('%12.2f'%np.nanmean(np.array(EX[q])[:,k]) for q in QU))
print('explicado por la conjunta:',{q:round(float(np.nanmean((np.array(EX[q])*SLM).sum(1))),2) for q in QU})
