import numpy as np, json
def leer(dir):
    me=json.load(open(dir+'/meta.json')); T,M,A,E=me['DIAS'],me['M'],me['A'],me['E']
    sh=dict(P=(T,M),Q=(T,M),D=(T,M),ID=(T,M),S=(T,M),SEC=(T,M),X=(T,M),BEN=(T,M),FP=(T,2),POS=(T,E,A),CASH=(T,E),COSTE=(T,E),INTERES=(T,E),N_=(T,E),FONDO=(T,M),FCAJA=(T,),REAL=(T,M),CREA=(T,M),MAC=(T,3),IND=(T,3),REG=(T,E,3))
    d={k:np.fromfile(f'{dir}/{k}.f64').reshape(s) for k,s in sh.items()}
    d['meta']=me; return d
def empresas(d):
    """rentabilidad total diaria de cada casilla, r[t,j], con lo que habia ayer (quiebra = -1); vive ayer: v[t,j]"""
    P,Q,D,ID,S=d['P'],d['Q'],d['D'],d['ID'],d['S']; T=len(P)
    r=np.zeros_like(P); ayer=np.zeros(P.shape,bool); ayer[1:]=ID[:-1]>=0
    sigue=np.zeros_like(ayer); sigue[1:]=ayer[1:]&(ID[1:]==ID[:-1])
    # accion de ayer -> S acciones hoy; dividendo (antes del split) por accion de ayer
    with np.errstate(all='ignore'):
        r[1:]=np.where(sigue[1:],(P[1:]*S[1:]+D[1:]/Q[:-1])/P[:-1]-1,np.where(ayer[1:],-1,0))
    return r,ayer,sigue
