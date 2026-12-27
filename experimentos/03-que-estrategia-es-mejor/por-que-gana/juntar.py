# Junta var.jsonl con el control de E3 (mismas semillas) y da la diferencia emparejada
import json,sys,glob,numpy as np
C={}
for s in range(201,221):
    x=json.load(open(__file__.rsplit('/',1)[0]+f'/../../../laboratorio/salidas/03-que-estrategia-es-mejor/control-s{s}.json'))['resumen']; e=x['estrategias']; i=e['columnas'].index('ventaja')
    C[s]={k:(f[i]*100 if f[i] is not None else np.nan) for k,f in e['filas'].items()}
R={}
for l in open(sys.argv[1]):
    o=json.loads(l); R.setdefault(o['nombre'],{})[o['s']]={**{k:(v if v is not None else np.nan) for k,v in o['v'].items()},'_ind':o['indice']-o['precios']}
b=np.random.default_rng(1)
def ic(x): x=np.array(x); x=x[np.isfinite(x)]; q=np.percentile(b.choice(x,(4000,len(x))).mean(1),[2.5,97.5]); return '%6.2f [%5.2f; %5.2f]'%(x.mean(),*q)
for n,r in R.items():
    ss=sorted(r); print(n,len(ss),'semillas; indice real al anio',ic([r[s]['_ind'] for s in ss]))
    for k in ['comprar-mantener','aportacion','indexado','equiponderada','mono','per','esperar-caida','valor-intrinseco','growth','momentum']:
        print('  %-18s control %s  variante %s  dif %s  gana al indice %d/%d'%(k,ic([C[s][k] for s in ss]),ic([r[s][k] for s in ss]),ic([r[s][k]-C[s][k] for s in ss]),sum(r[s][k]>0 for s in ss),len(ss)))
