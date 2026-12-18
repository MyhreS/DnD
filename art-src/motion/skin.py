"""Build an editable Blender scene from the game's bind pose (mesh.ts)."""

from collections import defaultdict
import json
from math import pi
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

# Game units are 1/1000 of a figure. +Y is up, +Z faces the viewer.
TO_BLENDER = Quaternion((1, 0, 0), pi / 2)
UNIT = .00225
ART = Path(__file__).resolve().parents[1]


def link(name, data):
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def skeleton(name, joints):
    rig = link(name, bpy.data.armatures.new(name))
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    edit = rig.data.edit_bones
    for joint in joints:
        bone = edit.new(joint['name'])
        bone.parent = edit.get(joint['parent'] or '')
        offset = TO_BLENDER @ Vector(joint['offset']) * UNIT
        bone.head = (bone.parent.head if bone.parent else Vector()) + offset
        bone.tail = bone.head + Vector((0, 0, .04))
    # Use anatomical bone axes so artists can rotate in local space.
    for bone in edit:
        tip = next((child.head for child in bone.children
                    if child.name not in ('Mantle', 'Train', 'Hem')
                    and (child.head - bone.head).length > .002), None)
        if tip is not None:
            bone.tail = tip
        elif bone.parent:
            bone.tail = bone.head + (bone.parent.tail - bone.parent.head).normalized() * (
                .12 if bone.name == 'Head' else .024)
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.data.display_type = 'STICK'
    return rig


def surface(obj, skin, path):
    # Rest-space projection for the Blender viewport. The game additionally
    # blends the three views along seams as the player turns the figure.
    geo = obj.data
    uv = geo.uv_layers.new(name='Turnaround')
    sheet, facet = skin['projections'], skin['facet']
    for face in geo.polygons:
        face.use_smooth = True
        f = [index * 4 for index in face.vertices]
        front = sum(facet[i] for i in f) / 3
        view = 0 if front >= 0 else 2
        if abs(front) < .42:
            view = 1
        if facet[f[0]+1] > .95:
            view = 0
        elif facet[f[0]+2] == 2:
            view = 2
        for i, loop in zip(f, face.loop_indices):
            uv.data[loop].uv = sheet[i+view], sheet[i+3]
    fabric = bpy.data.materials.new(obj.name + ' • Turnaround')
    fabric.use_nodes = True
    shader = fabric.node_tree.nodes.get('Principled BSDF')
    tex = fabric.node_tree.nodes.new('ShaderNodeTexImage')
    tex.location = (-450, 300)
    tex.image = bpy.data.images.load(str(path))
    tex.image.alpha_mode = 'NONE'
    fabric.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .63
    fabric.node_tree.nodes.active = tex
    geo.materials.append(fabric)


def figure(file):
    skin = json.loads(Path(file).read_text())
    look = skin['look']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.name = look['name']
    scene.render.fps = 24
    scene.frame_start, scene.frame_end = 1, 109
    scene.unit_settings.system = 'METRIC'
    rig = skeleton(look['name'], skin['bones'])
    rig['figure'] = look['id']
    rest = {b.name: TO_BLENDER.inverted() @ b.head_local / UNIT for b in rig.data.bones}
    geo = bpy.data.meshes.new(look['name'] + ' • Bind pose')
    body = link(look['name'] + ' • Skin', geo)
    pos, faces = skin['vertices'], skin['faces']
    geo.from_pydata([TO_BLENDER @ Vector(pos[i:i+3]) * UNIT for i in range(0, len(pos), 3)],
                    [], [faces[i:i+3] for i in range(0, len(faces), 3)])
    geo.update()
    groups = [body.vertex_groups.new(name=b['name']) for b in skin['bones']]
    weights = defaultdict(list)
    for i, (joint, weight) in enumerate(zip(skin['joints'], skin['weights'])):
        if weight > 0:
            weights[(joint, weight)].append(i // 4)
    for (joint, weight), verts in weights.items():
        groups[joint].add(verts, weight, 'REPLACE')
    body.parent = rig
    body.modifiers.new('Skeleton', 'ARMATURE').object = rig
    surface(body, skin, ART / 'hunters' / (look['id'] + '.png'))
    # Start on a framed, textured front view with an uncluttered silhouette.
    for area in bpy.context.screen.areas:
        if area.type != 'VIEW_3D':
            continue
        space = area.spaces.active
        space.shading.color_type = 'TEXTURE'
        space.shading.light = 'FLAT'
        space.overlay.show_overlays = False
        view = space.region_3d
        view.view_perspective = 'ORTHO'
        view.view_rotation = TO_BLENDER
        view.view_distance = 3.7
        view.view_location = (0, 0, 1.11)
    return look, rig, body, rest
