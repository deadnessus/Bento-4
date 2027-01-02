# Sacos de areia feitos no Blender com a lona de juta escaneada do Poly Haven ("Hessian 230", CC0).
# (02/01/2027, pedido do dono: "faca que os sacos de areia pesquise no polyhaven".)
# Rodar: <python com o bpy> sacos-areia.py <pasta das texturas juta-cor/juta-relevo/juta-arm.jpg> <saida.glb>
import bpy, bmesh, sys, random, math
from mathutils import Vector, noise

tex, saida = sys.argv[-2], sys.argv[-1]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

def saco():
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=3, use_grid_fill=True)
    for v in bm.verts:
        p = v.co.copy()
        # almofada: arredonda e achata em cima e embaixo; as pontas ficam mais finas (o nó do saco)
        r = p.normalized() * 0.5
        p = p.lerp(r, 0.55)
        ponta = min(1.0, abs(p.x) * 2.0)
        p.x *= 0.62
        p.y *= 0.36 * (1.0 - 0.35 * ponta ** 3)
        p.z *= 0.22 * (1.0 - 0.45 * ponta ** 3)
        if p.z < -0.05: p.z = -0.05 - (p.z + 0.05) * 0.25   # a base amassa no chão
        p += Vector((0, 0, 0.012 * noise.noise(p * 9.0)))   # calombos da areia
        v.co = p
    me = bpy.data.meshes.new('saco'); bm.to_mesh(me); bm.free()
    return me

obj_base = []
# a barricada de trincheira: 6 camadas bem apertadas, cruzadas como tijolos, com uns 1,1 m de altura (protege de tiro
# agachado); as 4 de baixo têm 2 fileiras de fundo, as 2 de cima uma só
comp, linhas = 2.8, 6
for linha in range(linhas):
    n = 5 if linha % 2 == 0 else 4
    passo = comp / 5.0
    x0 = -comp / 2 + passo / 2 + (0 if linha % 2 == 0 else passo / 2)
    for i in range(n):
        for fileira in (0, 1) if linha < 4 else (0,):
            me = saco()
            o = bpy.data.objects.new('saco', me); bpy.context.collection.objects.link(o)
            s = 1.0 + random.uniform(-0.06, 0.06)
            o.scale = (s * 1.08, s, s)
            o.location = (x0 + i * passo + random.uniform(-0.02, 0.02),
                          (fileira - 0.5) * 0.32 * (1 if linha < 4 else 0) + random.uniform(-0.015, 0.015),
                          0.06 + linha * 0.175)
            o.rotation_euler = (random.uniform(-0.05, 0.05), random.uniform(-0.05, 0.05), random.uniform(-0.12, 0.12))
            obj_base.append(o)

bpy.ops.object.select_all(action='DESELECT')
for o in obj_base: o.select_set(True)
bpy.context.view_layer.objects.active = obj_base[0]
bpy.ops.object.join()
pilha = bpy.context.view_layer.objects.active
pilha.name = 'sacos-areia'
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bpy.ops.object.shade_smooth()
d = pilha.modifiers.new('leve', 'DECIMATE'); d.ratio = 0.5
bpy.ops.object.modifier_apply(modifier='leve')

# UV em caixa (a trama da juta não estica)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.cube_project(cube_size=0.5)
bpy.ops.object.mode_set(mode='OBJECT')

# material: a lona escaneada, um pouco mais clara e cor de areia (os sacos da foto são claros)
m = bpy.data.materials.new('juta'); m.use_nodes = True
nt = m.node_tree; b = nt.nodes['Principled BSDF']
cor = nt.nodes.new('ShaderNodeTexImage'); cor.image = bpy.data.images.load(tex + '/juta-cor.jpg')
tinta = nt.nodes.new('ShaderNodeMix'); tinta.data_type = 'RGBA'; tinta.blend_type = 'MULTIPLY'
tinta.inputs[0].default_value = 1.0; tinta.inputs[7].default_value = (1.35, 1.22, 1.02, 1.0)
nt.links.new(cor.outputs['Color'], tinta.inputs[6]); nt.links.new(tinta.outputs[2], b.inputs['Base Color'])
arm = nt.nodes.new('ShaderNodeTexImage'); arm.image = bpy.data.images.load(tex + '/juta-arm.jpg'); arm.image.colorspace_settings.name = 'Non-Color'
sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(arm.outputs['Color'], sep.inputs[0])
nt.links.new(sep.outputs[1], b.inputs['Roughness']); nt.links.new(sep.outputs[2], b.inputs['Metallic'])
nor = nt.nodes.new('ShaderNodeTexImage'); nor.image = bpy.data.images.load(tex + '/juta-relevo.jpg'); nor.image.colorspace_settings.name = 'Non-Color'
nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.2
nt.links.new(nor.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
pilha.data.materials.append(m)

bpy.ops.export_scene.gltf(filepath=saida, export_format='GLB', use_selection=False, export_apply=True,
                          export_image_format='JPEG', export_jpeg_quality=85)
print('tris', sum(len(p.vertices) - 2 for p in pilha.data.polygons))
