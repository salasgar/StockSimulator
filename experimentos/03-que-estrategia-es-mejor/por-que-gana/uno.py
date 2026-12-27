# Rehacer a mano el indice y la rentabilidad del fondo de cada estrategia
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
D0=5*252
for dir in sys.argv[1:]:
    d=leer(dir); me=d['meta']; T,M,A,E=me['DIAS'],me['M'],me['A'],me['E']
    r,ayer,sigue=empresas(d)
    cap=d['P']*d['Q']; ri=np.zeros(T); ri[1:]=(cap[:-1]*r[1:]).sum(1)/cap[:-1].sum(1)
    of=np.zeros(T); of[1:]=d['IND'][1:,1]/d['IND'][:-1,1]-1
    yr=252/(T-D0-1)
    ln=lambda x:np.log1p(x[D0+1:]).sum()*yr*100
    print(dir,'indice con div: mio %.3f programa %.3f  max dif diaria %.1e'%(ln(ri),ln(of),abs(ri-of)[1:].max()))
    rf=np.zeros((T,2)); rf[1:]=d['FP'][1:]/d['FP'][:-1]-1
    print(' fondo indice (liquidativo) - indice: %.3f'%(ln(rf[:,0])-ln(ri)), ' equi: %.3f'%(ln(rf[:,1])-ln(ri)))
    V=d['FONDO']*d['P']; W=V.sum(1)+d['FCAJA']; bruto=np.zeros(T); bruto[1:]=(V[:-1]*r[1:]).sum(1)/W[:-1]
    print('  sus acciones, sin costes, con su caja: %.3f; caja media %.3f'%(ln(bruto)-ln(ri),(d['FCAJA']/W)[D0:].mean()))
    v=d['REAL']
    for e,n in enumerate(me['plantel']):
        pos=d['POS'][:,e]; W=(pos[:,:M]*d['P']).sum(1)+(pos[:,M:]*d['FP']).sum(1)+d['CASH'][:,e]
        with np.errstate(all='ignore'):
            G=np.zeros(T); G[1:]=(pos[:-1,:M]*d['P'][:-1]*r[1:]).sum(1)+(pos[:-1,M:]*d['FP'][:-1]*rf[1:]).sum(1)
            br=np.zeros(T); br[1:]=np.where(W[:-1]>0,(G[1:]+d['INTERES'][1:,e])/W[:-1],0); ne=np.zeros(T); ne[1:]=np.where(W[:-1]>0,(G[1:]+d['INTERES'][1:,e]-d['COSTE'][1:,e])/W[:-1],0)
            B=(pos[:,:M]*d['P']).sum(1)+(pos[:,M:]*d['FP']).sum(1); ac=np.zeros(T); ac[1:]=np.where(B[:-1]>0,G[1:]/B[:-1],0)
        if (W[D0:]>0).all(): print('  %-19s neta-indice: mia %7.3f programa %7.3f | max dif %.1e | acciones-indice %7.3f'%(n,ln(ne)-ln(ri),ln(d['REG'][:,e,0])-ln(of),abs(ne-d['REG'][:,e,0])[1:].max(),ln(ac)-ln(ri)))
