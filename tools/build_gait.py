"""Passada de gente de verdade: lê duas capturas de movimento (andar e correr) do pacote pybullet (pybullet_data/data/motions,
vindas do DeepMimic, licença MIT) e grava js/gait-data.js. Uso: python3 -I tools/build_gait.py PASTA_DAS_CAPTURAS js/gait-data.js"""
import json, math, sys
N, LEG, ARM = 32, .421546 + .40987, .274788 + .258947
def mul(a, b): w,x,y,z=a; W,X,Y,Z=b; return (w*W-x*X-y*Y-z*Z, w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X, w*Z+x*Y-y*X+z*W)
def rot(q, v): r = mul(mul(q, (0,)+tuple(v)), (q[0],-q[1],-q[2],-q[3])); return r[1:]
def add(a, b): return tuple(x+y for x,y in zip(a,b))
def bend(t): return (math.cos(t/2), 0, 0, math.sin(t/2))
def axes(v): return (v[2], v[1], -v[0])            # captura olha para +x; o jogo olha para -z
def qx(q): return (q[0],) + axes(q[1:])
def pose(f):
    f = f[1:]; root, rq = f[0:3], tuple(f[3:7]); cq = mul(rq, tuple(f[7:11])); out = dict(root=root, hipq=rq, bend=tuple(f[7:11]), look=tuple(f[11:15]))
    for s, z, h, k, a, sh, e in (('R', 1, 15, 19, 20, 24, 28), ('L', -1, 29, 33, 34, 38, 42)):
        hip = add(root, rot(rq, (0, 0, z*.084887))); q = mul(rq, tuple(f[h:h+4])); knee = add(hip, rot(q, (0, -.421546, 0))); q = mul(q, bend(f[k])); ank = add(knee, rot(q, (0, -.40987, 0)))
        out['foot'+s], out['sole'+s], out['knee'+s] = ank, mul(q, tuple(f[a:a+4])), knee
        chest = add(root, rot(rq, (0, .236151, 0))); S = add(chest, rot(cq, (-.02405, .2435, z*.18311))); q = mul(cq, tuple(f[sh:sh+4])); el = add(S, rot(q, (0, -.274788, 0))); q = mul(q, bend(f[e])); w = add(el, rot(q, (0, -.258947, 0)))
        out['hand'+s] = tuple(a-b for a,b in zip(w, S)); mid = tuple((a+b)/2 for a,b in zip(w, S)); out['elbow'+s] = tuple(a-b for a,b in zip(el, mid)); out['kneeP'+s] = tuple(a-(b+c)/2 for a,b,c in zip(knee, hip, ank))
    return out
def clip(path):
    F = json.load(open(path))['Frames']; P = [pose(f) for f in F]; times = [0]
    for f in F[:-1]: times.append(times[-1] + f[0])
    T, D = times[-1], P[-1]['root'][0]; low = min(min(p['footL'][1], p['footR'][1]) for p in P); mid = sum(p['root'][2] for p in P) / len(P)
    def at(t):
        t = (t % 1) * T; i = max(j for j in range(len(times)) if times[j] <= t); i = min(i, len(P)-2); k = (t-times[i])/(times[i+1]-times[i]); A, B = P[i], P[i+1]; r = {}
        for n in A:
            a, b = A[n], B[n]
            if len(a) == 4 and sum(x*y for x,y in zip(a,b)) < 0: b = tuple(-x for x in b)
            v = tuple(x+(y-x)*k for x,y in zip(a,b))
            if len(a) == 4: l = math.sqrt(sum(x*x for x in v)); v = tuple(x/l for x in v)
            r[n] = v
        o = (D*t/T, low, mid); rows = [tuple(x/LEG for x in axes(tuple(a-b for a,b in zip(r['root'], o)))), qx(r['hipq']), qx(r['bend']), qx(r['look'])]
        for s in 'LR':
            rows += [tuple(x/LEG for x in axes(tuple(a-b for a,b in zip(r['foot'+s], o)))), qx(r['sole'+s]), axes(r['kneeP'+s]), tuple(x/ARM for x in axes(r['hand'+s])), axes(r['elbow'+s])]
        return [x for row in rows for x in row]
    # fase 0 = o pé esquerdo mais à frente (toque do calcanhar)
    start = min((i/400 for i in range(400)), key=lambda t: at(t)[17])
    return dict(cycle=round(D/LEG, 4), time=round(T, 3), rows=[[round(x, 3) for x in at(start + i/N)] for i in range(N)])
d = {n: clip(f'{sys.argv[1]}/humanoid3d_{f}.txt') for n, f in (('walk', 'walk'), ('run', 'run'))}
open(sys.argv[2], 'w').write('// Gerado por tools/build_gait.py a partir de capturas de movimento do DeepMimic (licença MIT). Não editar à mão.\nSKI.gait = ' + json.dumps(d, separators=(',', ':')) + ';\n')
for n in d: r = d[n]['rows']; print(n, d[n]['cycle'], d[n]['time'], len(r[0]), [r[i][1] for i in range(0,32,4)], 'pé', [(r[i][16], r[i][17]) for i in range(0,32,4)], 'mão', [r[i][27:30] for i in (0,16)])
