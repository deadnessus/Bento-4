# Prédios destruídos do beco, feitos no Blender (01/01/2027, pedido do dono: "use o Blender" para ficar mais perto da
# foto de referência). Rodar com o Blender como módulo Python:  python predios.py <pasta de saída>
# Cada prédio sai num .glb, com:
# - as bordas chanfradas (nada de caixa perfeita), lajes que saem da parede, janelas fundas, varandas com mãos-francesas
#   e grade, tábuas pregadas, ar-condicionado, porta de aço de enrolar, mureta do telhado;
# - o estrago: buracos no reboco (onde o reboco caiu, aparece o tijolo), cantos lascados, borda de cima quebrada e, nos
#   "caídos", um pedaço do último andar arrancado com os ferros aparecendo;
# - a sombra dos cantos calculada pelo Cycles (oclusão ambiental), guardada na cor de cada vértice.
# Os materiais só levam o nome (reboco, tijolo, laje, metal, ferrugem, madeira, vidro, ar); o jogo põe as texturas
# escaneadas por cima, pelo nome. A frente do prédio fica virada para -Y no Blender (+Z no jogo), a largura no X,
# a base em Z = 0 e a frente em Y = 0.
import bpy, bmesh, math, random, json, sys, os
from mathutils import Vector, noise

SAIDA = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else '.'
ANDAR, FUNDO = 3.2, 9.0
VARIANTES = [  # nome, largura, andares, semente, caído
    ('w8f3', 8.0, 3, 11, False), ('w10f4', 10.0, 4, 23, False), ('w12f2', 12.0, 2, 37, False),
    ('w10f3', 10.0, 3, 41, False), ('w12f4c', 12.0, 4, 53, True), ('w8f4c', 8.0, 4, 67, True),
]
MATS = {}

def material(nome):
    if nome not in MATS:
        m = bpy.data.materials.new(nome); m.use_nodes = True; MATS[nome] = m
    return MATS[nome]

def ativo(o):
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o

def caixa(mat, cx, cy, cz, sx, sy, sz, chanfro=0.025, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, cz), rotation=rot)
    o = bpy.context.active_object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material(mat))
    if chanfro:
        b = o.modifiers.new('b', 'BEVEL'); b.width = chanfro; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50)
    return o

def cilindro(mat, a, b, r=0.012, v=6):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.active_object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.data.materials.append(material(mat)); return o

def bolha(mat, c, r, achata=(1, 1, 1), semente=0, forca=0.35, sub=3):
    """um pedaço torto (para arrancar do prédio): uma bola amassada com ruído"""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=c)
    o = bpy.context.active_object
    for vt in o.data.vertices:
        p = vt.co.copy(); n = noise.noise(p * 1.7 + Vector((semente, semente * 0.3, 0))) * forca + noise.noise(p * 4.1 + Vector((0, semente, 1))) * forca * 0.35
        vt.co = p * (1 + n)
    o.scale = (r * achata[0], r * achata[1], r * achata[2]); bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material(mat)); return o

def juntar(objs):
    objs = [o for o in objs if o]
    if not objs: return None
    for o in objs:
        ativo(o)
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    for x in bpy.context.selected_objects: x.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); return objs[0]

def cortar(alvo, cortador):
    if not cortador: return
    ativo(alvo)
    m = alvo.modifiers.new('corte', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = cortador
    try: m.material_mode = 'TRANSFER'
    except Exception: pass
    try: m.use_self = True
    except Exception: pass
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cortador, do_unlink=True)

def predio(nome, W, andares, semente, caido):
    random.seed(semente); R = random.random
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
    H = andares * ANDAR
    pecas = []
    # o corpo, com as janelas e portas cortadas (as laterais do vão ficam de reboco) e o estrago
    corpo = caixa('reboco', 0, FUNDO / 2, H / 2, W, FUNDO, H, chanfro=0.05)
    ativo(corpo); bpy.ops.object.modifier_apply(modifier='b')
    vaos, vidros = [], []
    n = max(2, int(W // 3.0))
    for a in range(andares):
        for i in range(n):
            x = -W / 2 + (i + 0.5) * W / n
            if a == 0:
                if i % 2 == 0 or R() < 0.3:  # a porta de aço de enrolar (ou uma porta comum)
                    larg = 2.3 if R() < 0.6 else 1.1
                    vaos.append(caixa('reboco', x, 0.15, 1.3, larg, 0.6, 2.6, 0))
                    caixa_porta = caixa('metal', x, 0.34, 1.3, larg + 0.05, 0.06, 2.62, 0.01); vidros.append(caixa_porta)
                    if larg > 2:
                        for r in range(15): pecas.append(caixa('metal', x, 0.28, 0.12 + r * 0.17, larg, 0.05, 0.08, 0.012))
                        pecas.append(caixa('metal', x, -0.12, 2.75, larg + 0.2, 0.3, 0.32, 0.03))
                    else:
                        pecas.append(caixa('ferrugem', x + 0.4, 0.28, 1.05, 0.04, 0.06, 0.14, 0.005))
                continue
            zb = a * ANDAR; zj = zb + 1.75
            varanda = a >= 1 and R() < 0.35
            alt = 2.3 if varanda else 1.5
            zc = zb + 0.25 + alt / 2 if varanda else zj
            vaos.append(caixa('reboco', x, 0.18, zc, 1.25, 0.66, alt, 0))
            vidros.append(caixa('vidro', x, 0.42, zc, 1.3, 0.05, alt + 0.05, 0))
            # peitoril e verga
            if not varanda: pecas.append(caixa('laje', x, -0.06, zj - 0.8, 1.55, 0.26, 0.1, 0.02))
            pecas.append(caixa('laje', x, -0.04, zc + alt / 2 + 0.09, 1.6, 0.2, 0.17, 0.02))
            if varanda:
                pecas.append(caixa('laje', x, -0.55, zb + 0.1, 2.3, 1.2, 0.18, 0.04))
                for dx in (-1.0, 1.0):  # as mãos-francesas
                    bpy.ops.mesh.primitive_cube_add(size=1, location=(x + dx, -0.38, zb - 0.2)); o = bpy.context.active_object
                    o.scale = (0.14, 0.8, 0.42); bpy.ops.object.transform_apply(scale=True)
                    for vt in o.data.vertices:
                        if vt.co.z < 0 and vt.co.y < 0: vt.co.y += 0.75 * (0.5 - vt.co.z)  # em cunha
                    o.data.materials.append(material('laje')); pecas.append(o)
                pecas.append(cilindro('ferrugem', (x - 1.12, -1.12, zb + 1.15), (x + 1.12, -1.12, zb + 1.15), 0.025))
                for s in (-1.12, 1.12): pecas.append(cilindro('ferrugem', (x + s, -1.12, zb + 1.15), (x + s, 0, zb + 1.15), 0.025))
                b = -1.08
                while b <= 1.09:
                    pecas.append(cilindro('ferrugem', (x + b, -1.12, zb + 0.2), (x + b, -1.12, zb + 1.15), 0.011)); b += 0.13
            else:
                r = R()
                if r < 0.3:  # tábuas pregadas, tortas
                    for t in range(4): pecas.append(caixa('madeira', x, -0.03, zj - 0.55 + t * 0.34, 1.45, 0.035, 0.21, 0.008, rot=(0, (R() - 0.5) * 0.35, 0)))
                elif r < 0.55:  # o ar-condicionado do lado
                    ax = x + 1.05 if x + 1.6 < W / 2 else x - 1.05
                    pecas.append(caixa('ar', ax, -0.18, zj - 0.25, 0.8, 0.34, 0.55, 0.03))
                    pecas.append(caixa('metal', ax + 0.15, -0.36, zj - 0.25, 0.42, 0.02, 0.42, 0.005))
                    for s in (-0.3, 0.3): pecas.append(caixa('ferrugem', ax + s, -0.2, zj - 0.56, 0.04, 0.45, 0.04, 0.005))
    cortar(corpo, juntar(vaos))
    # o estrago: buracos no reboco (o tijolo aparece), cantos lascados e a borda de cima quebrada
    estrago = []
    for k in range(int(W * andares / 5) + 2):
        c = (-W / 2 + 0.5 + R() * (W - 1), 0, 0.6 + R() * (H - 1.2))
        estrago.append(bolha('tijolo', c, 0.4 + R() * 0.6, (1.25, 0.12, 0.8), semente=R() * 50))
    for sx in (-1, 1):
        z = 0.5
        while z < H - 0.3:
            estrago.append(bolha('tijolo', (sx * W / 2, 0, z), 0.13 + R() * 0.2, (1, 1, 1.5), semente=R() * 50, forca=0.45)); z += 0.7 + R() * 1.4
    x = -W / 2
    while x < W / 2:
        if R() < 0.6: estrago.append(bolha('tijolo', (x, 0.05, H), 0.3 + R() * 0.45, (1.3, 0.9, 1.0), semente=R() * 50, forca=0.5))
        x += 0.6 + R() * 1.4
    if caido:  # um pedaço grande do último andar arrancado, de um lado
        lado = -1 if R() < 0.5 else 1
        estrago.append(bolha('laje', (lado * W * 0.32, FUNDO * 0.35, H), W * 0.42, (1.0, 1.0, ANDAR * 1.5 / (W * 0.42)), semente=R() * 50, forca=0.45))
    cortar(corpo, juntar(estrago))
    # as lajes de cada andar saindo um pouco da parede, e a mureta do telhado
    for a in range(1, andares):
        pecas.append(caixa('laje', 0, -0.08, a * ANDAR, W + 0.06, 0.32, 0.22, 0.04))
    if not caido:
        pecas.append(caixa('reboco', 0, 0.12, H + 0.4, W, 0.24, 0.8, 0.04))
        for s in (-1, 1): pecas.append(caixa('reboco', s * (W / 2 - 0.12), FUNDO / 2, H + 0.4, 0.24, FUNDO, 0.8, 0.04))
    else:
        for k in range(14):  # os ferros retorcidos saindo do concreto quebrado
            px = lado * (W * 0.1 + R() * W * 0.35); pz = H - ANDAR * (0.2 + R() * 0.9); base = Vector((px, R() * 2.5, pz))
            pecas.append(cilindro('ferrugem', base, base + Vector(((R() - 0.5) * 0.6, (R() - 0.5) * 0.6, 0.5 + R() * 0.9)), 0.012, 5))
    # pedaços soltos de concreto na calçada, na frente
    for k in range(int(W * 1.5)):
        t = 0.08 + R() * 0.2
        pecas.append(bolha('laje', (-W / 2 + R() * W, -0.3 - R() * 1.2, t * 0.4), t, (1, 1, 0.6), semente=R() * 50, forca=0.4, sub=1))
    tudo = juntar([corpo] + pecas + vidros)
    tudo.name = nome
    # tira o lado de trás e o fundo (não aparecem no beco) e divide as faces grandes, para a sombra dos cantos ficar suave
    bm = bmesh.new(); bm.from_mesh(tudo.data)
    apagar = [f for f in bm.faces if (f.normal.y > 0.9 and f.calc_center_median().y > FUNDO - 0.1) or (f.normal.z < -0.9 and f.calc_center_median().z < 0.05)]
    bmesh.ops.delete(bm, geom=apagar, context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.002)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for _ in range(5):
        longas = [e for e in bm.edges if e.calc_length() > 0.9]
        if not longas: break
        bmesh.ops.subdivide_edges(bm, edges=longas, cuts=1, use_grid_fill=False)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(tudo.data); bm.free()
    # o chão e os vizinhos (só para a sombra)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); chao = bpy.context.active_object
    viz = [caixa('reboco', s * (W / 2 + 4), FUNDO / 2, H / 2, 8, FUNDO, H, 0) for s in (-1, 1)]
    # a sombra dos cantos (oclusão ambiental), calculada pelo Cycles, na cor de cada vértice
    cena = bpy.context.scene; cena.render.engine = 'CYCLES'; cena.cycles.device = 'CPU'; cena.cycles.samples = 48
    try: cena.world = bpy.data.worlds.new('m')
    except Exception: pass
    cena.world.light_settings.distance = 1.6
    me = tudo.data
    cor = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); me.color_attributes.active_color = cor
    ativo(tudo)
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    # suaviza: 0,35 no canto mais fechado, e um pouco de sujeira perto do chão
    for i, v in enumerate(me.vertices):
        ao = cor.data[i].color[0]
        val = 0.58 + 0.42 * ao ** 1.1
        if v.co.z < 1.2: val *= 0.82 + 0.18 * (v.co.z / 1.2)
        cor.data[i].color = (val, val, val, 1)
    for o in [chao] + viz: bpy.data.objects.remove(o, do_unlink=True)
    ativo(tudo)
    arq = os.path.join(SAIDA, f'predio-{nome}.glb')
    kw = dict(filepath=arq, export_format='GLB', use_selection=True, export_apply=True)
    for chave, valor in (('export_vertex_color', 'ACTIVE'), ('export_colors', True)):
        try: bpy.ops.export_scene.gltf(**kw, **{chave: valor}); break
        except TypeError: continue
    else: bpy.ops.export_scene.gltf(**kw)
    return {'nome': nome, 'largura': W, 'fundo': FUNDO, 'altura': H, 'andares': andares, 'caido': caido, 'vertices': len(me.vertices)}

if __name__ == '__main__':
    so = os.environ.get('SO')
    lista = [predio(*v) for v in VARIANTES if not so or v[0] in so.split(',')]
    with open(os.path.join(SAIDA, 'predios.json'), 'w') as f: json.dump(lista, f, indent=1)
    print(json.dumps(lista))
