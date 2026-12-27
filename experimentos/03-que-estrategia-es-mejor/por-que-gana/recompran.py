# ¿Son baratas las que recompran? Barata, en desviaciones respecto a la media del mercado, por cuartas partes de recompra neta del ultimo anio
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from leer import *
o=[]
for dir in sys.argv[1:]:
    d=leer(dir); T=d['meta']['DIAS']; P,Q,ID=d['P'],d['Q'],d['ID']; cap=P*Q; L=np.log(np.maximum(Q,1))-np.cumsum(np.log(d['S']),0)
    for a in range(1260,T,252):
        j=np.where((ID[a]>=0)&(ID[a-252]==ID[a]))[0]; ey=d['BEN'][a,j]/cap[a,j]; z=(ey-ey.mean())/ey.std(); q=np.argsort(np.argsort(L[a-252,j]-L[a,j]))*4//len(j); o.append([z[q==k].mean() for k in range(4)])
print('barata (desviaciones), de las que mas amplian a las que mas recompran:',np.round(np.mean(o,0),2))
