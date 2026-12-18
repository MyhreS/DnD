"""Bake Blender actions into independent, seekable tracks for the game."""

import json
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

from skin import TO_BLENDER, UNIT

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "src/world/motion"
TAKES = DEST / "actions.json"
FIRST, LAST = 1, 109


def reduce_keys(samples, tolerance):
    """Retain only the keys needed to match the sampled curve at 24 fps."""
    rotation = isinstance(samples[0], Quaternion)
    kept = [0, len(samples) - 1]
    intervals = [tuple(kept)]
    while intervals:
        i, j = intervals.pop()
        worst = tolerance * tolerance
        split = None
        for k in range(i+1, j):
            u = (k-i) / (j-i)
            if rotation:
                approx = samples[i].slerp(samples[j], u)
                error = min(sum((a-b)**2 for a, b in zip(approx, samples[k])),
                            sum((a+b)**2 for a, b in zip(approx, samples[k])))
            else:
                error = (samples[i].lerp(samples[j], u) - samples[k]).length_squared
            if error > worst:
                split, worst = k, error
        if split is not None:
            kept.append(split)
            intervals.extend(((i, split), (split, j)))
    kept.sort()
    values = []
    for k in kept:
        value = samples[k]
        if rotation:
            value = (value.x, value.y, value.z, value.w)
        values.extend(round(c * 32767) if rotation else round(c, 3) for c in value)
    return [kept, values]


def muscle(body):
    keys = body.data.shape_keys
    if not keys:
        return []
    base, flex = keys.key_blocks
    result = []
    for i, (a, b) in enumerate(zip(base.data, flex.data)):
        shift = TO_BLENDER.inverted() @ (b.co - a.co) / UNIT
        if shift.length > .005:
            result.extend([i] + [round(c, 3) for c in shift])
    return result


def sample(scene, rig, body, action, name):
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    rig.animation_data.action = action
    if rig.animation_data.nla_tracks:
        rig.animation_data.use_nla = False
    bones = rig.pose.bones
    keys = {bone.name: [] for bone in bones if bone.name != 'Hips'}
    shift, flex = [], []
    bind = {b.name: b.bone.matrix_local.to_quaternion().inverted() for b in bones}
    for frame in range(FIRST, LAST+1):
        scene.frame_set(frame)
        hip = bones['Hips']
        shift.append(TO_BLENDER.inverted() @ (hip.head - hip.bone.head_local) / UNIT)
        # Read evaluated bone transforms so an artist can also use constraints.
        world = {b.name: b.matrix.to_quaternion() @ bind[b.name] for b in bones}
        for bone_name, rotations in keys.items():
            bone = bones[bone_name]
            q = world[bone.parent.name].inverted() @ world[bone_name]
            q = (TO_BLENDER.inverted() @ q @ TO_BLENDER).normalized()
            if q.dot(rotations[-1] if rotations else Quaternion()) < 0:
                q.negate()
            rotations.append(q)
        if body.data.shape_keys:
            flex.append(Vector((body.data.shape_keys.key_blocks[1].value, 0)))
    tracks = {'Hips': reduce_keys(shift, .07)}
    if flex:
        frames, values = reduce_keys(flex, .005)
        tracks['contraction'] = [frames, values[::2]]
    for joint, rotations in keys.items():
        if all(sum(v*v for v in list(q)[1:]) < .0000002 for q in rotations):
            continue
        leg = joint.endswith(('Thigh', 'Shin', 'Foot'))
        fine = any(part in joint for part in ('Finger', 'Knuckle', 'Tip'))
        tracks[joint] = reduce_keys(rotations, .0003 if leg else .012 if fine else .0023)
    if not all(len(t[0]) >= 2 for t in tracks.values()):
        raise ValueError('Empty track in ' + name)
    return tracks


def bake(path):
    bpy.ops.wm.open_mainfile(filepath=str(path.absolute()), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    rig, = (o for o in scene.objects if o.type == 'ARMATURE')
    body, = (o for o in scene.objects if o.type == 'MESH')
    if body.parent != rig or len(body.modifiers) != 1 or body.modifiers[0].object != rig:
        raise ValueError('Expected one skin bound to the character rig')
    if scene.render.fps != 24 or scene.frame_start != FIRST or scene.frame_end != LAST:
        raise ValueError('Use frames 1 to 109 at 24 fps')
    # Sampling the skeleton does not require deforming the entire surface.
    body.modifiers[0].show_viewport = False
    actions = {}
    for action in bpy.data.actions:
        if action.get('figure') != rig['figure'] or not action.get('move'):
            raise ValueError('Action must be owned by ' + rig['figure'])
        actions[action['move']] = sample(scene, rig, body, action, action.name)
    return rig['figure'], {'takes': actions, 'sculpt': muscle(body)}


def write(clips):
    DEST.mkdir(exist_ok=True)
    # One line per joint keeps diffs local to a particular take.
    lines = []
    for figure, data in sorted(clips.items()):
        takes = []
        for name, tracks in sorted(data['takes'].items()):
            channels = [json.dumps(k) + ':' + json.dumps(v, separators=(',', ':'))
                        for k, v in sorted(tracks.items())]
            takes.append(json.dumps(name) + ':{\n' + ',\n'.join(channels) + '\n}')
        lines.append(json.dumps(figure) + ':{"sculpt":' + json.dumps(data['sculpt'], separators=(',', ':')) +
                     ',"takes":{\n' + ',\n'.join(takes) + '\n}}')
    TAKES.write_text('{\n' + ',\n'.join(lines) + '\n}\n')


if __name__ == '__main__':
    paths = [Path(arg) for arg in sys.argv[1:]]
    if not paths:
        raise SystemExit('Give one or more .blend files.')
    clips = json.loads(TAKES.read_text()) if TAKES.exists() else {}
    looks = json.loads((ROOT / 'src/world/appearances.json').read_text())
    for path in paths:
        figure, clip = bake(path)
        look = next(x for x in looks if x['id'] == figure)
        if {a['move'] for a in look['actions']} != clip['takes'].keys():
            raise ValueError('Wrong actions for ' + figure)
        clips[figure] = clip
        print('Baked', figure, *clip['takes'], flush=True)
    write(clips)
