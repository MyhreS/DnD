# Mage casting gestures

Only the six mages have spells. Each scene in `figures/` holds one weighted game mesh, its own armature and three Blender Actions. The skin uses a relative link to the original turnaround in `art-src/hunters/`. Pack resources before sharing a scene outside the repository.

## Edit a spell in Blender 4.5 LTS

1. Select the armature in the Outliner. In the Dope Sheet, switch to the Action Editor and select a named spell. Leave the NLA reference strips muted. Turn on Show Overlays in the 3D Viewport to see the rig.
2. Scrub frames 1–109 at 24 fps. Keep the feet planted and use a small upper-body gesture. Start and end at rest, hold the central pose, then ease out. The game samples the middle frame for reduced motion.
3. Key local joint rotations. Keep the root, positions and scales fixed. Preserve the Action’s `figure` and `move` properties. Check front and side views for hand, sleeve and shoulder clearance.
4. Keep the character unarmed. The game renders light, mist and summons around the posed hands and fingertips. No shared item models or overlays belong in the scene.

## Export

Run from the repository root. The game does not require Blender or Python at runtime.

```sh
python3.11 -m venv /tmp/hunter-blender
/tmp/hunter-blender/bin/python -m pip install bpy==4.5.3
/tmp/hunter-blender/bin/python art-src/motion/export.py
bun run test:hunter-rig
```

Pass one or more scene paths to export only those spells. Commit the modified scenes and `src/world/motion/actions.json` together. Check the release, hold and return to rest in the appearance picker, including mobile widths, manual rotation and switching to a still figure during a cast.

## Refresh the bind pose

If the game mesh changes, run `bun art-src/motion/mesh.ts art-src/motion/bind stormbinder` with the mage ID you need. In a new Blender process, import `figure` from `skin.py` and pass the generated JSON path. This resets the scene and returns the appearance data, armature, skin and rest transforms. Save separately until the three Actions have been transferred and checked.
