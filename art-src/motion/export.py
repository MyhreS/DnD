"""Export the six mages' Blender Actions as small, seekable rotation tracks."""

import json
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Quaternion

from skin import TO_BLENDER

ROOT = Path(__file__).resolve().parents[2]
TAKES = ROOT / "src/world/motion/actions.json"
FIRST, LAST = 1, 109
SPELLS = {look['id']: {action['move'] for action in look['actions']}
          for look in json.loads((ROOT / 'src/world/appearances.json').read_text())
          if look.get('magic')}


def reduce_keys(samples, tolerance):
    """Retain the keys needed to reproduce each pose at 24 fps."""
    kept = [0, len(samples) - 1]
    intervals = [tuple(kept)]
    while intervals:
        i, j = intervals.pop()
        worst = tolerance * tolerance
        split = None
        for k in range(i + 1, j):
            approx = samples[i].slerp(samples[j], (k - i) / (j - i))
            error = min(sum((a-b)**2 for a, b in zip(approx, samples[k])),
                        sum((a+b)**2 for a, b in zip(approx, samples[k])))
            if error > worst:
                split, worst = k, error
        if split is not None:
            kept.append(split)
            intervals.extend(((i, split), (split, j)))
    kept.sort()
    values = []
    for k in kept:
        q = samples[k]
        values.extend(round(c * 32767) for c in (q.x, q.y, q.z, q.w))
    return [kept, values]


def sample(scene, rig, action):
    bones = rig.pose.bones
    for bone in bones:
        bone.matrix_basis = Matrix.Identity(4)
    rig.animation_data.action = action
    rig.animation_data.use_nla = False
    keys = {bone.name: [] for bone in bones if bone.parent}
    bind = {b.name: b.bone.matrix_local.to_quaternion().inverted() for b in bones}
    for frame in range(FIRST, LAST + 1):
        scene.frame_set(frame)
        # Remove the anatomical bind axes before converting the evaluated
        # rotation into the coordinates of the in-game parent joint.
        world = {b.name: b.matrix.to_quaternion() @ bind[b.name] for b in bones}
        for name, rotations in keys.items():
            q = world[bones[name].parent.name].inverted() @ world[name]
            q = (TO_BLENDER.inverted() @ q @ TO_BLENDER).normalized()
            if q.dot(rotations[-1] if rotations else Quaternion()) < 0:
                q.negate()
            rotations.append(q)
    tracks = {}
    for joint, rotations in keys.items():
        if all(sum(v*v for v in list(q)[1:]) < .0000002 for q in rotations):
            continue
        fine = any(part in joint for part in ('Finger', 'Knuckle', 'Tip'))
        tracks[joint] = reduce_keys(rotations, .008 if fine else .0015)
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
    figure = rig['figure']
    if figure not in SPELLS:
        raise ValueError('Only mage figures have actions')
    # Sampling the skeleton does not require deforming the entire surface.
    body.modifiers[0].show_viewport = False
    actions = {}
    for action in bpy.data.actions:
        if action.get('figure') != figure or action.get('move') not in SPELLS[figure]:
            raise ValueError('Unexpected action for ' + figure)
        if action['move'] in actions:
            raise ValueError('Duplicate action in ' + figure)
        actions[action['move']] = sample(scene, rig, action)
    if actions.keys() != SPELLS[figure]:
        raise ValueError('Missing spell in ' + figure)
    return figure, actions


def write(clips):
    # One line per joint keeps changes local to the edited spell.
    lines = []
    for figure, actions in sorted(clips.items()):
        takes = []
        for name, tracks in sorted(actions.items()):
            channels = [json.dumps(k) + ':' + json.dumps(v, separators=(',', ':'))
                        for k, v in sorted(tracks.items())]
            takes.append(json.dumps(name) + ':{\n' + ',\n'.join(channels) + '\n}')
        lines.append(json.dumps(figure) + ':{\n' + ',\n'.join(takes) + '\n}')
    TAKES.parent.mkdir(exist_ok=True)
    TAKES.write_text('{\n' + ',\n'.join(lines) + '\n}\n')


if __name__ == '__main__':
    paths = [Path(arg) for arg in sys.argv[1:]]
    if not paths:
        paths = sorted(Path(__file__).with_name('figures').glob('*.blend'))
    clips = json.loads(TAKES.read_text()) if TAKES.exists() else {}
    for path in paths:
        figure, clip = bake(path)
        clips[figure] = clip
        print('Baked', figure, *clip, flush=True)
    write({figure: clips[figure] for figure in SPELLS})
