"""Gera js/rider-data.js: corpo humano (adulto e criança) vestido para esquiar, com ossos.

Fonte: malha base, formas e pesos do MakeHuman, CC0 (domínio público), no pacote npm "ara3d-data".
Uso: npm pack ara3d-data && tar xzf ara3d-data-*.tgz && python3 -I tools/build_rider.py package/assets js/rider-data.js
Só a cabeça usa a pele da malha original, com olhos, sobrancelhas e cabelo; o resto do corpo vira roupa (jaqueta, calça, luvas).
Precisa de numpy e Pillow.
"""
import base64, gzip, io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(4)


def pack(name):
    raw = gzip.decompress(open(f'{SRC}/{name}', 'rb').read())
    n = struct.unpack('<I', raw[4:8])[0]
    head, body = json.loads(raw[8:8 + n]), raw[8 + n:]
    kinds = {'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Float32Array': '<f4'}
    return head['meta'], {a['name']: np.frombuffer(body, kinds[a['type']], a['length'], a['offset']) for a in head['arrays']}


meta, base = pack('base.pack')
tmeta, tgt = pack('targets.pack')
BODY = 13380  # vértices do corpo; o resto são guias da malha

BONES = ['pelvis', 'spine', 'chest', 'neck', 'head'] + [b + s for s in 'LR' for b in ('clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]
JOINT = dict(pelvis='root', spine='spine04', chest='spine02', neck='neck01', head='head', clav='clavicle', arm='upperarm01', fore='lowerarm01', hand='wrist', thigh='upperleg01', shin='lowerleg01', foot='foot')
PREFIX = [('finger', 'hand'), ('metacarpal', 'hand'), ('wrist', 'hand'), ('lowerarm', 'fore'), ('upperarm', 'arm'), ('shoulder', 'clav'), ('clavicle', 'clav'), ('toe', 'foot'), ('foot', 'foot'),
          ('lowerleg', 'shin'), ('upperleg', 'thigh'), ('pelvis', 'pelvis'), ('root', 'pelvis'), ('spine05', 'pelvis'), ('spine04', 'spine'), ('spine03', 'spine'), ('spine', 'chest'), ('breast', 'chest'), ('neck', 'neck')]


def group(bone):
    for p, g in PREFIX:
        if bone.startswith(p):
            return g + (bone[-1] if bone[-2:] in ('.L', '.R') and g not in ('pelvis', 'chest') else '')
    return 'head'


bone_names = [b['name'] for b in meta['bones']]
to_group = np.array([BONES.index(group(b)) for b in bone_names])
W = np.zeros((len(base['regions']), len(BONES)))
owner = np.repeat(np.arange(len(base['wOff']) - 1), np.diff(base['wOff'].astype(int)))
np.add.at(W, (owner, to_group[base['wBone']]), base['wVal'])
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)


def morph(pos, name, k=1.0):
    off, n, q = tmeta['targets'][name]
    i = np.cumsum(tgt['idx'][off:off + n].astype(int))  # gravado como diferenças
    for a, c in enumerate('xyz'):
        v = np.cumsum(tgt[c + 'lo'][off:off + n].astype(np.int64) | (tgt[c + 'hi'][off:off + n].astype(np.int64) << 8)).astype(np.uint16).astype(np.int16)
        pos[i, a] += v * q * k


class Mesh:
    def __init__(s, p, w, t, extra=None):
        s.p, s.w, s.t, s.f = p, w, t, extra or {}

    def used(s):
        u, inv = np.unique(s.t, return_inverse=True)
        return Mesh(s.p[u], s.w[u], inv.reshape(-1, 3), {k: v[u] for k, v in s.f.items()})

    def edges(s):
        e = np.sort(np.concatenate([s.t[:, [0, 1]], s.t[:, [1, 2]], s.t[:, [2, 0]]]), 1)
        return np.unique(e, axis=0, return_inverse=True, return_counts=True)

    def clip(s, field):  # corta onde field < 0, com borda limpa
        a, tris, cache = [s.p, s.w] + list(s.f.values()), [], {}
        new = [[] for _ in a]
        n = len(s.p)

        def cut(i, j):
            k = (min(i, j), max(i, j))
            if k not in cache:
                i, j = k
                t = field[i] / (field[i] - field[j])
                for lst, arr in zip(new, a):
                    lst.append(arr[i] * (1 - t) + arr[j] * t)
                cache[k] = n + len(cache)
            return cache[k]
        ins = field >= 0
        c = ins[s.t].sum(1)
        tris += s.t[c == 3].tolist()
        for t in s.t[(c == 1) | (c == 2)]:
            r = 0
            want = ins[t].sum() == 1
            while ins[t[r]] != want or (want is False and False):
                r += 1
            x, y, z = t[r], t[(r + 1) % 3], t[(r + 2) % 3]
            xy, xz = cut(x, y), cut(x, z)
            tris += [[x, xy, xz]] if want else [[xy, y, z], [xy, z, xz]]
        a = [np.concatenate([o, np.array(l).reshape(-1, *o.shape[1:])]) if l else o for o, l in zip(a, new)]
        return Mesh(a[0], a[1], np.array(tris), dict(zip(s.f, a[2:]))).used()

    def coarse(s, cell):  # junta vértices próximos: menos detalhe onde não se vê
        _, inv = np.unique(np.round(s.p / cell).astype(int), axis=0, return_inverse=True)
        inv, n = inv.ravel(), np.bincount(inv.ravel())[:, None]
        avg = lambda a: np.stack([np.bincount(inv, a[:, k]) for k in range(a.shape[1])], 1) / n
        t = inv[s.t]
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        t = t[np.unique(np.sort(t, 1), axis=0, return_index=True)[1]]
        return Mesh(avg(s.p), avg(s.w), t).used()

    def split(s):  # divide cada triângulo em quatro
        e, inv, _ = s.edges()
        m = len(s.t)
        mid = lambda a: np.concatenate([a, (a[e[:, 0]] + a[e[:, 1]]) / 2])
        ab, bc, ca = (inv.ravel()[i * m:(i + 1) * m] + len(s.p) for i in range(3))
        A, B, C = s.t.T
        t = np.concatenate([np.stack(x, 1) for x in ((A, ab, ca), (ab, B, bc), (ca, bc, C), (ab, bc, ca))])
        return Mesh(mid(s.p), mid(s.w), t, {k: mid(v) for k, v in s.f.items()})

    def smooth(s, p, times, k=.5, keep_edge=True):
        e, _, cnt = s.edges()
        rim = np.zeros(len(p), bool)
        rim[e[cnt == 1].ravel()] = True
        use = e[(cnt == 1) | ~(rim[e[:, 0]] | rim[e[:, 1]])] if keep_edge else e
        inner = e[cnt > 1]
        for _ in range(times):
            acc, n = np.zeros_like(p), np.zeros(len(p))
            for i, j in ((0, 1), (1, 0)):
                sel = inner[~rim[inner[:, i]]]
                np.add.at(acc, sel[:, i], p[sel[:, j]])
                np.add.at(n, sel[:, i], 1)
                r = e[cnt == 1]
                np.add.at(acc, r[:, i], p[r[:, j]])
                np.add.at(n, r[:, i], 1)
            p = p + (acc / np.maximum(n, 1)[:, None] - p) * k * (n > 0)[:, None]
        return p

    def normals(s, p=None):
        p = s.p if p is None else p
        a, b, c = (p[s.t[:, i]] for i in range(3))
        fn, n = np.cross(b - a, c - a), np.zeros_like(p)
        for i in range(3):
            np.add.at(n, s.t[:, i], fn)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def seg(p, a, b):  # posição ao longo do segmento a->b (0..1) e distância até o eixo
    d = b - a
    t = (p - a) @ d / (d @ d)
    return t, np.linalg.norm(p - a - np.outer(t, d), axis=1)


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def folds(t, centre, width, count, angle, amp, phase):  # dobras de tecido em volta de uma junta
    return amp * np.exp(-((t - centre) / width) ** 2) * (1 - np.abs(np.sin((t * count + np.sin(angle + phase) * .55 + np.sin(angle * 2 + phase) * .2) * np.pi))) ** 1.6


# ---------- rosto: uma imagem só com pele, cabelo, sobrancelha e olhos ----------
CROP = (.632, .17, 1.0, .87)  # onde a cabeça fica na textura de pele original (x0, y0, x1, y1)
SLOT = {'skin': (0, 0, .5, .95), 'hair': (.5, 0, .5, .5), 'eyebrows': (.5, .5, .25, .25), 'eyes': (.5, .75, .25, .25), 'flat': (.8, .55, .1, .1)}
FACE = base['faceVerts'].reshape(-1, 4).astype(int)
FACE_UV = base['faceUVs'].reshape(-1, 4).astype(int)
UV = base['uvs'].reshape(-1, 2) * [1, -1] + [0, 1]


def place(uv, slot):
    x, y, w, h = SLOT[slot]
    return np.clip(uv, .002, .998) * [w, h] + [x, y]


def in_crop(uv):
    x0, y0, x1, y1 = CROP
    return (uv[..., 0] > x0) & (uv[..., 0] < x1) & (uv[..., 1] > y0) & (uv[..., 1] < y1)


def atlas(skin, hair, eyes, brow, size, tint=None):
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    img = Image.open(f'{SRC}/textures/{skin}').convert('RGB')
    n = img.width
    mask = Image.new('L', img.size, 0)
    d = ImageDraw.Draw(mask)
    head = (FACE < BODY).all(1) & in_crop(UV[FACE_UV]).all(1)
    for q in UV[FACE_UV[head]]:
        d.polygon([tuple(c) for c in q * n], fill=255)
    tone = tuple(int(c) for c in np.median(np.asarray(img)[int(.52 * n):int(.56 * n), int(.80 * n):int(.82 * n)].reshape(-1, 3), 0))
    flat = Image.new('RGB', img.size, tone)
    img = Image.composite(img, flat, mask.filter(ImageFilter.MaxFilter(9)))

    def put(im, slot):
        x, y, w, h = (round(v * size) for v in SLOT[slot])
        out.paste(im.resize((w, h), Image.LANCZOS), (x, y))
    put(img.crop([round(v * n) for v in CROP]).convert('RGBA'), 'skin')
    put(Image.new('RGBA', (8, 8), tone + (255,)), 'flat')
    for name, slot in ((hair, 'hair'), (brow, 'eyebrows'), (eyes, 'eyes')):
        im = Image.open(f'{SRC}/textures/{slot}_{name}.png').convert('RGBA')
        if slot == 'eyes':
            im.putalpha(255)
        elif tint:
            a = np.asarray(im).astype(float)
            g = a[..., :3].mean(-1, keepdims=True) / max(1, np.median(a[..., :3][a[..., 3] > 128]))
            im = Image.fromarray(np.concatenate([np.clip(g * tint, 0, 255), a[..., 3:]], -1).astype('u1'), 'RGBA')
        put(im, slot)
    buf = io.BytesIO()
    out.save(buf, 'WEBP', quality=80, method=6)
    print('rosto', skin, len(buf.getvalue()) // 1024, 'KB')
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


def proxy(name, kind, raw, slot):  # peça presa à cabeça: devolve malha já na posição do corpo
    m, a = pack(f'proxies/{kind}_{name}.pack')
    refs, wt = a['refs'].reshape(-1, 3).astype(int), a['weights'].reshape(-1, 3)
    k = np.array([abs(raw[i][x] - raw[j][x]) / d for x, (i, j, d) in enumerate(m['scale'])])
    p = (raw[refs] * wt[..., None]).sum(1) + a['offsets'].reshape(-1, 3) * k
    uv = a['uvs'].reshape(-1, 2) * [1, -1] + [0, 1]
    four = a['faceSizes'] == 4
    return p * [-.1, .1, -.1], a['faceVerts'].reshape(-1, 4).astype(int), a['faceUVs'].reshape(-1, 4).astype(int), four, place(uv, slot)


def uvmesh(p, w, fv, fu, uv, four=None):  # malha com um vértice por par (posição, uv)
    four = np.ones(len(fv), bool) if four is None else four
    tv = np.concatenate([fv[:, :3], fv[four][:, [0, 2, 3]]])
    tu = np.concatenate([fu[:, :3], fu[four][:, [0, 2, 3]]])
    n = Mesh(p, w, tv).normals()
    pairs, inv = np.unique(np.stack([tv.ravel(), tu.ravel()], 1), axis=0, return_inverse=True)
    v, t = pairs.T
    return Mesh(p[v], w[v], inv.reshape(-1, 3), {'uv': uv[t], 'n': n[v]})


def join(*ms):
    at = np.cumsum([0] + [len(m.p) for m in ms])
    return Mesh(np.concatenate([m.p for m in ms]), np.concatenate([m.w for m in ms]), np.concatenate([m.t + a for m, a in zip(ms, at)]), {k: np.concatenate([m.f[k] for m in ms]) for k in ('uv', 'n')})


def build(kid, lite=False, sex='male', hair='short02', brow='eyebrow001'):  # lite: menos triângulos, para as outras pessoas
    pos = base['positions'].reshape(-1, 3).astype(float).copy()
    age = 'child' if kid else 'young'
    morph(pos, f'macrodetails/caucasian-{sex}-{age}')
    morph(pos, f'macrodetails/universal-{sex}-{age}-averagemuscle-averageweight')
    raw = pos.copy()
    pos *= [-.1, .1, -.1]  # metros, de frente para -z
    joints = {}
    for b in BONES:
        side = b[-1] if b[-1] in 'LR' else ''
        nm = JOINT[b[:-1] if side else b] + (f'.{side}' if side else '')
        joints[b] = pos[meta['joints'][nm + '____head']].mean(0)
    joints['top'] = pos[meta['joints']['head____tail']].mean(0)
    for s in 'LR':
        joints['tip' + s] = pos[meta['joints'][f'finger3-1.{s}____head']].mean(0)
    # mão fechada: gira os dedos em torno das juntas
    fw = np.zeros((len(pos), len(bone_names)), np.float32)
    np.add.at(fw, (owner, base['wBone'].astype(int)), base['wVal'])
    mats = {}
    for i, b in enumerate(meta['bones']):
        nm = b['name']
        if not nm.startswith('finger'):
            continue
        h, t = (pos[meta['joints'][b[k]]].mean(0) for k in ('head', 'tail'))
        side, digit = nm[-1], nm[6]
        up = np.cross(joints['tip' + side] - joints['hand' + side], pos[meta['joints'][f'finger2-1.{side}____head']].mean(0) - pos[meta['joints'][f'finger5-1.{side}____head']].mean(0))
        up /= np.linalg.norm(up)
        ax = np.cross(t - h, up)
        ax /= np.linalg.norm(ax)
        sgn = 1
        palm_probe = h + np.cross(ax, t - h)  # escolhe o sentido que fecha para a palma (para dentro do corpo)
        if np.linalg.norm(palm_probe[[0]]) > np.linalg.norm((h - np.cross(ax, t - h))[[0]]):
            sgn = -1
        ang = sgn * (.35 if digit == '1' else 1.15)
        K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
        R = np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
        M = np.eye(4)
        M[:3, :3], M[:3, 3] = R, h - R @ h
        parent = mats.get(b['parent'])
        mats[nm] = parent @ M if parent is not None else M
    hp = np.c_[pos, np.ones(len(pos))]
    out, tot = np.zeros((len(pos), 3)), np.zeros(len(pos))
    for i, nm in enumerate(bone_names):
        if nm in mats:
            out += fw[:, i:i + 1] * (hp @ mats[nm].T)[:, :3]
            tot += fw[:, i]
    posed = out + pos * (1 - tot)[:, None]

    quads = base['faceVerts'].reshape(-1, 4).astype(int)
    quads = quads[(quads < BODY).all(1)]
    tris = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])
    tris = tris[(tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])]
    body = Mesh(posed, W, tris).used()
    size = joints['top'][1] - pos[:BODY, 1].min()
    H = pos[:BODY, 1].max() - pos[:BODY, 1].min()
    u = H / 1.75  # medidas de roupa proporcionais ao corpo
    J = joints
    ix = {b: i for i, b in enumerate(BONES)}
    p, w = body.p, body.w
    arm = {s: w[:, [ix['arm' + s], ix['fore' + s], ix['hand' + s]]].sum(1) for s in 'LR'}
    along = {s: seg(p, J['fore' + s], J['hand' + s])[0] for s in 'LR'}
    wrist = np.minimum(*[np.where(arm[s] > .5, .93 - along[s], 1) for s in 'LR'])
    glove = np.maximum(*[np.where(arm[s] > .5, along[s] - .80, -1) for s in 'LR'])
    neck = J['neck'] + (J['head'] - J['neck']) * .62
    axis = J['head'] - J['neck']
    collar = np.where(np.abs(p[:, 0]) < .12 * u, -((p - neck) @ axis) / np.linalg.norm(axis), 1)
    hem = J['thighL'][1] - .075 * u
    onarm = np.maximum(arm['L'], arm['R']) > .5
    low = np.where(onarm, 1, p[:, 1] - hem)
    parts = {}

    # Jaqueta
    m = Mesh(p, w, body.t, {'rest': p}).clip(np.minimum(np.minimum(wrist * .25, collar), low))
    m = m if lite else m.split()
    soft = m.smooth(m.p, 14)
    n = m.normals(soft)
    q, ang = m.p, None
    puff = np.full(len(q), .024 * u)
    tor = 1 - np.clip(m.w[:, [ix[b + s] for s in 'LR' for b in ('arm', 'fore', 'hand')]].sum(1), 0, 1)
    waist = J['spine'][1]
    puff += tor * .010 * u * step(waist + .25 * u, waist - .1 * u, q[:, 1])
    puff += folds((q[:, 1] - hem) / (.55 * u), .30, .22, 7, np.arctan2(q[:, 2], q[:, 0]), .016 * u, 1) * tor
    puff -= tor * .020 * u * np.exp(-((q[:, 1] - hem - .035 * u) / (.018 * u)) ** 2)  # elástico da barra
    puff -= tor * .012 * u * step(.0, .05 * u, q[:, 1] - J['neck'][1] - .01 * u)
    for s in 'LR':
        a = m.w[:, [ix['arm' + s], ix['fore' + s], ix['hand' + s]]].sum(1)
        t1, _ = seg(q, J['arm' + s], J['fore' + s])
        t2, _ = seg(q, J['fore' + s], J['hand' + s])
        ax = J['hand' + s] - J['arm' + s]
        ref = np.cross(ax, [0, 0, 1.])
        rel = q - J['arm' + s]
        ang = np.arctan2(rel @ ref / np.linalg.norm(ref), rel[:, 2])
        puff += a * (.007 * u + folds(t1, 1.0, .30, 7, ang, .017 * u, 0) + folds(t1, .25, .25, 5, ang, .013 * u, 2) + folds(t2, .82, .22, 9, ang, .014 * u, 3))
    m.p = m.smooth(soft + n * puff[:, None], 1, .35)
    reach = np.minimum(*[np.where(m.w[:, ix['arm' + s]] + m.w[:, ix['fore' + s]] + m.w[:, ix['hand' + s]] > .3, seg(q, J['arm' + s], J['fore' + s])[0], 9) for s in 'LR'])
    m.f['yoke'] = np.where(tor > .5, step(J['chest'][1] + .10 * u, J['chest'][1] + .115 * u, q[:, 1]), step(.62, .60, reach))
    parts['jacket'] = (m, soft)

    # Calça
    ank = J['footL'][1] + .085 * u
    m = Mesh(p, w, body.t).clip(np.where(onarm, -1, np.minimum(hem + .16 * u - p[:, 1], p[:, 1] - ank)))
    m = m if lite else m.split()
    soft = m.smooth(m.p, 12)
    n, q = m.normals(soft), m.p
    puff = np.full(len(q), .014 * u)
    down = step(J['thighL'][1], J['shinL'][1], q[:, 1])
    puff += down * .016 * u + step(ank + .16 * u, ank, q[:, 1]) * .022 * u
    side = np.where(q[:, 0] < 0, 'L', 'R') if J['thighL'][0] < 0 else np.where(q[:, 0] < 0, 'R', 'L')
    for s in 'LR':
        on = side == s
        t1, _ = seg(q, J['thigh' + s], J['shin' + s])
        t2, _ = seg(q, J['shin' + s], J['foot' + s])
        c = J['shin' + s]
        ang = np.arctan2(q[:, 2] - c[2], q[:, 0] - c[0])
        puff += on * (folds(t1, 1.0, .20, 9, ang, .017 * u, 1) + folds(t1, .12, .16, 9, ang, .010 * u, 0) + folds(t2, .85, .24, 8, ang, .018 * u, 2))
    m.p = m.smooth(soft + n * puff[:, None], 1, .35)
    # as pernas não podem se atravessar
    gap = .006 * u
    sg = np.where(side == ('L' if J['thighL'][0] < 0 else 'R'), -1, 1)
    leg = q[:, 1] < J['thighL'][1] - .10 * u
    m.p[:, 0] = np.where(leg & (m.p[:, 0] * sg < gap), sg * gap, m.p[:, 0])
    parts['pants'] = (m, soft)

    # Luvas
    m = Mesh(p, w, body.t).clip(glove).coarse((.014 if lite else .010) * u)
    soft = m.smooth(m.p, 5)
    t = np.maximum(*[np.where(m.w[:, ix['hand' + s]] + m.w[:, ix['fore' + s]] > .5, seg(m.p, J['fore' + s], J['hand' + s])[0], 0) for s in 'LR'])
    puff = .008 * u + .024 * u * step(1.02, .90, t)
    m.p = soft + m.normals(soft) * puff[:, None]
    parts['glove'] = (m, soft)

    # Cabeça e pescoço: "face" aparece sempre; "scalp" (alto da cabeça e cabelo) só sem capacete
    uv = UV.copy()
    ok = in_crop(UV)
    x0, y0, x1, y1 = CROP
    uv = np.where(ok[:, None], place((UV - [x0, y0]) / [x1 - x0, y1 - y0], 'skin'), place(np.full_like(UV, .5), 'flat'))
    fq = (FACE < BODY).all(1)
    m = uvmesh(posed, W, FACE[fq], FACE_UV[fq], uv)
    onarm2 = m.w[:, [ix[b + s] for s in 'LR' for b in ('arm', 'fore', 'hand')]].sum(1) > .5
    m = m.clip(np.where(onarm2, -1, ((m.p - J['neck']) @ axis) / np.linalg.norm(axis) - .01 * u))
    hw = m.p[m.w[:, ix['head']] > .8]
    brow_y = hw[:, 1].min() + (hw[:, 1].max() - hw[:, 1].min()) * .74
    onhead = np.eye(len(BONES))[[ix['head']]]

    def piece(name, kind):
        pp, fv, fu, four, puv = proxy(name, kind, raw, kind)
        return uvmesh(pp, np.repeat(onhead, len(pp), 0), fv, fu, puv, four)
    parts['face'] = (join(m.clip(brow_y - m.p[:, 1]), piece('low-poly', 'eyes'), piece(brow, 'eyebrows')), None)
    parts['scalp'] = (join(m.clip(m.p[:, 1] - brow_y), piece(hair, 'hair')), None)
    info = {'height': H, 'joints': {k: [round(float(x), 4) for x in v] for k, v in joints.items()}, 'head': [np.round(hw.min(0), 4).tolist(), np.round(hw.max(0), 4).tolist()], 'floor': round(float(pos[:BODY, 1].min()), 4), 'parts': []}

    P, N, C, SI, SW, I, T, base_i = [], [], [], [], [], [], [], 0
    for name, (m, soft) in parts.items():
        if soft is None:
            nn, shade = m.f['n'] / np.linalg.norm(m.f['n'], axis=1, keepdims=True), np.ones(len(m.p))
        else:
            nn = m.normals()
            flat = m.smooth(m.p, 6, .5)
            shade = np.clip(1 - np.einsum('ij,ij->i', flat - m.p, nn) / (.011 * u) * .55, .35, 1.15) / 1.15  # sombra no fundo das dobras
        order = np.argsort(-m.w, 1)[:, :4]
        ww = np.take_along_axis(m.w, order, 1)
        ww = np.round(ww / ww.sum(1, keepdims=True) * 255)
        ww[:, 0] += 255 - ww.sum(1)
        yoke = m.f.get('yoke', np.zeros(len(m.p)))
        P.append(m.p); N.append(nn); C.append(np.stack([shade, yoke], 1)); SI.append(order); SW.append(ww); T.append(m.f.get('uv', np.zeros((len(m.p), 2))))
        info['parts'].append([name, sum(len(x) for x in I) * 3, len(m.t) * 3])
        I.append(m.t + base_i)
        base_i += len(m.p)
    P, N, C, SI, SW, I, T = map(np.concatenate, (P, N, C, SI, SW, I, T))
    assert len(P) < 65536
    lo, hi = P.min(0), P.max(0)
    info.update(count=len(P), index=int(I.size), lo=np.round(lo, 5).tolist(), hi=np.round(hi, 5).tolist())
    q = np.round((P - lo) / (hi - lo) * 65535).astype('<u2')
    blob = b''.join([q.tobytes(), I.astype('<u2').tobytes(), np.round(N * 127).astype('i1').tobytes(), np.round(C * 255).astype('u1').tobytes(), SI.astype('u1').tobytes(), SW.astype('u1').tobytes(), b'\0' * (len(P) % 2), np.round(T * 65535).astype('<u2').tobytes()])
    print('criança' if kid else 'adulto', len(P), 'vértices', len(I), 'triângulos', len(blob) // 1024, 'KB', [(k, len(v[0].t)) for k, v in parts.items()], 'altura', round(H, 2))
    info['data'] = base64.b64encode(blob).decode()
    return info


DARK, FAIR = (34, 26, 22), (176, 132, 78)
bodies = {'adulto': build(False), 'crianca': build(True, hair='short03', brow='eyebrow006'), 'adultoLeve': build(False, True), 'adultaLeve': build(False, True, 'female', 'ponytail01', 'eyebrow010')}
faces = {
    'adulto': atlas('skin_young_caucasian_male.jpg', 'short02', 'brown', 'eyebrow001', 1024), 'crianca': atlas('skin_young_caucasian_male2.jpg', 'short03', 'brown', 'eyebrow006', 1024),
    'negro': atlas('skin_young_african_male.jpg', 'short02', 'darkbrown', 'eyebrow001', 640, DARK), 'asiatica': atlas('skin_young_asian_female.jpg', 'ponytail01', 'darkbrown', 'eyebrow010', 640, DARK), 'loira': atlas('skin_young_caucasian_female2.jpg', 'ponytail01', 'blue', 'eyebrow010', 640, FAIR),
}
with open(OUT, 'w') as f:
    f.write('// Gerado por tools/build_rider.py. Corpo derivado do MakeHuman (CC0, domínio público). Não editar à mão.\n')
    f.write('globalThis.SKI = globalThis.SKI || {};\nSKI.bodies = ' + json.dumps({'bones': BONES, **bodies}, separators=(',', ':')) + ';\nSKI.faces = ' + json.dumps(faces, separators=(',', ':')) + ';\n')
