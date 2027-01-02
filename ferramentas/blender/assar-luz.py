# Calcula no Blender (Cycles) a luz que rebate nas casas da cidade e grava uma imagem por bloco
# (texturas/luz/bloco-<n>.jpg), que o jogo usa no lugar da luz ambiente simples (src/luz-assada.js).
# (02/01/2027, pedido do dono: o gráfico como as fotos do Poly Haven.)
#
# Antes: mandar as casas para cá com o jogo aberto (a ferramenta exportar.cjs da sessão, que grava blocos/*.bin e
# blocos/cabecalho.json com as posições, as normais, a cor e o mapa de luz de cada bloco).
# Rodar: <python com o bpy> assar-luz.py <pasta blocos> <pasta de saída> [primeiro] [último] [amostras]
#
# Duas contas por bloco, somadas:
#   1. a luz do céu (e o que ela rebate), com o sol apagado;
#   2. só o que o sol rebate (do chão e das paredes), com o céu apagado.
# A luz direta do sol não entra: o jogo já desenha o sol e as sombras dele.
import bpy, bmesh, sys, json, math, os
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[-5:]
pasta, saida = args[0], args[1]
MODO_CHAO = len(args) > 2 and args[2] == 'chao'  # (02/01/2027) 'chao': calcula a luz do chão da cidade (texturas/luz/chao.jpg)
ini = 0 if MODO_CHAO or len(args) <= 2 else int(args[2])
cab = json.load(open(os.path.join(pasta, 'cabecalho.json')))
fim = int(args[3]) if len(args) > 3 and not MODO_CHAO else len(cab['blocos']) - 1
AMOSTRAS = int(args[4]) if len(args) > 4 else 48
TAM = 1024
ESCALA = 3.0   # o valor guardado na imagem: sqrt(luz / ESCALA) (raiz para ter mais detalhe no escuro)
os.makedirs(saida, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene
cena.render.engine = 'CYCLES'
cena.cycles.device = 'CPU'
cena.cycles.samples = AMOSTRAS
cena.cycles.max_bounces = 4; cena.cycles.diffuse_bounces = 3; cena.cycles.glossy_bounces = 0
cena.cycles.transmission_bounces = 0; cena.cycles.volume_bounces = 0
cena.render.bake.margin = 2
cena.render.bake.margin_type = 'EXTEND'

tb = lambda x, y, z: (x, -z, y)   # three.js (Y para cima) -> Blender (Z para cima)

# ---- o céu (fim de tarde) e o sol, na mesma direção do jogo
mundo = bpy.data.worlds.new('ceu'); cena.world = mundo; mundo.use_nodes = True
nt = mundo.node_tree; fundo = nt.nodes['Background']
grad = nt.nodes.new('ShaderNodeTexGradient'); grad.gradient_type = 'LINEAR'
coord = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
rampa = nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(coord.outputs['Generated'], sep.inputs[0])
# a cor do céu pela altura da direção (z): horizonte quente e claro, alto azul
mapa = nt.nodes.new('ShaderNodeMapRange'); mapa.inputs['From Min'].default_value = 0.5; mapa.inputs['From Max'].default_value = 1.0
nt.links.new(sep.outputs['Z'], mapa.inputs['Value']); nt.links.new(mapa.outputs['Result'], rampa.inputs['Fac'])
rampa.color_ramp.elements[0].color = (0.95, 0.78, 0.58, 1); rampa.color_ramp.elements[1].color = (0.42, 0.55, 0.78, 1)
nt.links.new(rampa.outputs['Color'], fundo.inputs['Color'])
FORCA_CEU = 1.0
fundo.inputs['Strength'].default_value = FORCA_CEU

sv = cab['sol']; L = math.sqrt(sum(c * c for c in sv)); d = tb(sv[0] / L, sv[1] / L, sv[2] / L)
luz = bpy.data.lights.new('sol', 'SUN'); luz.energy = 4.0; luz.angle = math.radians(1.5); luz.color = (1.0, 0.86, 0.68)
sol = bpy.data.objects.new('sol', luz); cena.collection.objects.link(sol)
from mathutils import Vector
sol.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()  # a luz sai pelo -Z: o Z aponta para o sol

# ---- o chão em volta (areia e concreto): rebate a luz quente do sol nas paredes
ch = cab['chao']; n = ch['n']; P = ch['P']; L0 = ch['L']
me = bpy.data.meshes.new('chao'); bm = bmesh.new()
vs = [bm.verts.new(tb(-L0 / 2 + i * P, ch['h'][j * n + i], -L0 / 2 + j * P)) for j in range(n) for i in range(n)]
for j in range(n - 1):
    for i in range(n - 1):
        a = j * n + i
        bm.faces.new((vs[a], vs[a + n], vs[a + n + 1], vs[a + 1]))
bm.to_mesh(me); bm.free()
chao = bpy.data.objects.new('chao', me); cena.collection.objects.link(chao)
mc = bpy.data.materials.new('areia'); mc.use_nodes = True; mc.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.5, 0.4, 0.29, 1)
mc.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.0
me.materials.append(mc)

# ---- os blocos de casas
def lerBloco(i):
    b = cab['blocos'][i]
    f = np.fromfile(os.path.join(pasta, f'bloco-{i}.bin'), dtype=np.float32)
    o = 0; partes = []
    for p in b['partes']:
        v = p['v']
        pos = f[o:o + v * 3].reshape(-1, 3); o += v * 3
        nor = f[o:o + v * 3].reshape(-1, 3); o += v * 3
        cor = f[o:o + v * 3].reshape(-1, 3); o += v * 3
        uv = f[o:o + v * 2].reshape(-1, 2); o += v * 2
        partes.append((pos, nor, cor, uv))
    return partes

objs = []
for i in range(len(cab['blocos'])):
    partes = lerBloco(i)
    pos = np.concatenate([p[0] for p in partes]); nor = np.concatenate([p[1] for p in partes])
    cor = np.concatenate([p[2] for p in partes]); uv = np.concatenate([p[3] for p in partes])
    nv = len(pos)
    me = bpy.data.meshes.new(f'bloco-{i}')
    P3 = np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1)
    me.vertices.add(nv); me.vertices.foreach_set('co', P3.ravel())
    me.loops.add(nv); me.loops.foreach_set('vertex_index', np.arange(nv, dtype=np.int32))
    me.polygons.add(nv // 3); me.polygons.foreach_set('loop_start', np.arange(0, nv, 3, dtype=np.int32))
    me.update(calc_edges=True)
    uvl = me.uv_layers.new(name='luz'); uvl.data.foreach_set('uv', uv.ravel())
    ca = me.color_attributes.new('cor', 'FLOAT_COLOR', 'CORNER')
    ca.data.foreach_set('color', np.concatenate([cor, np.ones((nv, 1), np.float32)], 1).ravel())
    N3 = np.stack([nor[:, 0], -nor[:, 2], nor[:, 1]], 1)
    me.normals_split_custom_set(N3.tolist())
    o = bpy.data.objects.new(f'bloco-{i}', me); cena.collection.objects.link(o)
    # material: a cor da casa (um pouco mais escura que a foto: o reboco sujo rebate menos) e a imagem onde a luz é gravada
    m = bpy.data.materials.new(f'bloco-{i}'); m.use_nodes = True; t = m.node_tree
    bsdf = t.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 1.0
    vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'cor'
    mul = t.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1.0
    mul.inputs[7].default_value = (0.62, 0.6, 0.56, 1)
    t.links.new(vc.outputs['Color'], mul.inputs[6]); t.links.new(mul.outputs[2], bsdf.inputs['Base Color'])
    img = bpy.data.images.new(f'luz-{i}', TAM, TAM, float_buffer=True)
    tex = t.nodes.new('ShaderNodeTexImage'); tex.image = img
    t.nodes.active = tex
    me.materials.append(m)
    objs.append((o, img))
print('cena pronta', len(objs), 'blocos', flush=True)

def assar(o, filtro):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    cena.render.bake.use_pass_direct = 'DIRECT' in filtro
    cena.render.bake.use_pass_indirect = 'INDIRECT' in filtro
    cena.render.bake.use_pass_color = False
    bpy.ops.object.bake(type='DIFFUSE', save_mode='INTERNAL')

import time
def gravar(tot, nome, tam):
    enc = np.sqrt(np.clip(tot / ESCALA, 0, 1))
    out = bpy.data.images.new(nome, tam, tam, alpha=False)
    out.colorspace_settings.name = 'Non-Color'
    out.pixels.foreach_set(np.concatenate([enc, np.ones((tam, tam, 1), np.float32)], 2).ravel())
    out.filepath_raw = os.path.join(saida, nome + '.png'); out.file_format = 'PNG'; out.save()
    bpy.data.images.remove(out)

if MODO_CHAO:
    # o chão fino da cidade (600 x 600 m, a cada 1 m), visto de cima: a imagem cobre o quadrado todo
    bpy.data.objects.remove(chao)
    LC = 600; nc = LC + 1; TC = 2048
    hc = np.fromfile(os.path.join(pasta, 'chao-fino.bin'), dtype=np.float32).reshape(nc, nc)
    xs = np.arange(nc, dtype=np.float32) - LC / 2
    X, Z = np.meshgrid(xs, xs)
    P3 = np.stack([X.ravel(), -Z.ravel(), hc.ravel()], 1)
    me = bpy.data.meshes.new('chao-fino')
    me.vertices.add(nc * nc); me.vertices.foreach_set('co', P3.ravel())
    q = np.arange(nc * nc).reshape(nc, nc)
    a, b, c, d = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, 1:].ravel(), q[1:, :-1].ravel()
    quads = np.stack([a, d, c, b], 1).astype(np.int32)
    nq = len(quads)
    me.loops.add(nq * 4); me.loops.foreach_set('vertex_index', quads.ravel())
    me.polygons.add(nq); me.polygons.foreach_set('loop_start', np.arange(0, nq * 4, 4, dtype=np.int32))
    me.update(calc_edges=True)
    uvv = np.stack([(X.ravel() + LC / 2) / LC, 1.0 - (Z.ravel() + LC / 2) / LC], 1)
    uvl = me.uv_layers.new(name='luz'); uvl.data.foreach_set('uv', uvv[quads.ravel()].ravel())
    fino = bpy.data.objects.new('chao-fino', me); cena.collection.objects.link(fino)
    m = bpy.data.materials.new('chao-fino'); m.use_nodes = True; t = m.node_tree
    t.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.5, 0.4, 0.29, 1); t.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.0
    img = bpy.data.images.new('luz-chao', TC, TC, float_buffer=True)
    tex = t.nodes.new('ShaderNodeTexImage'); tex.image = img; t.nodes.active = tex
    me.materials.append(m)
    # os blocos de casas não gravam nada aqui: tira a imagem deles do caminho
    for o, im in objs:
        for n in o.active_material.node_tree.nodes:
            if n.type == 'TEX_IMAGE': n.select = False
    t0 = time.time()
    luz.energy = 0.0; fundo.inputs['Strength'].default_value = FORCA_CEU
    assar(fino, {'DIRECT', 'INDIRECT'})
    ceu = np.array(img.pixels[:], dtype=np.float32).reshape(TC, TC, 4)[:, :, :3].copy()
    luz.energy = 4.0; fundo.inputs['Strength'].default_value = 0.0
    assar(fino, {'INDIRECT'})
    rebate = np.array(img.pixels[:], dtype=np.float32).reshape(TC, TC, 4)[:, :, :3]
    tot = ceu + rebate
    gravar(tot, 'chao', TC)
    print(f'chão: {time.time() - t0:.0f} s, média {tot.mean():.3f} máx {tot.max():.2f}', flush=True)
    sys.exit(0)

for i in range(ini, fim + 1):
    t0 = time.time()
    o, img = objs[i]
    # 1. o céu: sol apagado
    luz.energy = 0.0; fundo.inputs['Strength'].default_value = FORCA_CEU
    assar(o, {'DIRECT', 'INDIRECT'})
    ceu = np.array(img.pixels[:], dtype=np.float32).reshape(TAM, TAM, 4)[:, :, :3].copy()
    # 2. o que o sol rebate: céu apagado, só a luz indireta
    luz.energy = 4.0; fundo.inputs['Strength'].default_value = 0.0
    assar(o, {'INDIRECT'})
    rebate = np.array(img.pixels[:], dtype=np.float32).reshape(TAM, TAM, 4)[:, :, :3]
    tot = ceu + rebate
    # guardar: raiz da luz / ESCALA, em 8 bits
    enc = np.sqrt(np.clip(tot / ESCALA, 0, 1))
    out = bpy.data.images.new(f'saida-{i}', TAM, TAM, alpha=False)
    out.colorspace_settings.name = 'Non-Color'
    rgba = np.concatenate([enc, np.ones((TAM, TAM, 1), np.float32)], 2)
    out.pixels.foreach_set(rgba.ravel())
    out.filepath_raw = os.path.join(saida, f'bloco-{i}.png'); out.file_format = 'PNG'; out.save()
    bpy.data.images.remove(out)
    print(f'bloco {i}: {time.time() - t0:.0f} s, média {tot.mean():.3f} máx {tot.max():.2f}', flush=True)
