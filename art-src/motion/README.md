# Hunter figure animation

Open a scene in `figures/` with Blender 4.5 LTS. It contains the character’s weighted game mesh, its armature and three Actions. The surface uses the original turnaround in `art-src/hunters/`, so keep the relative folders together. Use **File → External Data → Pack Resources** before sharing a scene on its own.

## Edit a take

1. Select the armature in the Outliner. In **Dope Sheet → Action Editor**, select one of the three named Actions. Leave the reference strips in the NLA muted. Turn on **Show Overlays** in the 3D Viewport if you need to see the rig.
2. Scrub frames 1–109 at 24 fps. Start and end at rest, settle into the gesture near the middle and leave time to read it. Check both profiles, the hands, clothing, foot contact and the transition back to idle.
3. Key local bone rotations and the location of **Hips**. Keep the Action’s `figure` and `move` properties in sync with the appearance list. Veteran’s `contraction` on the armature drives the biceps shape key. Preserve the vertex order when sculpting.
4. Keep every figure unarmed. Do not add a shared model or an item overlay. The exporter reads the motion of one rig and its own skin. Spell effects are rendered separately in `src/world/magic/`.

## Send changes to the game

Run these commands from the repository root. A local Python installation with the official Blender module is sufficient for export. The app does not need Python or Blender at runtime.

```sh
python3.11 -m venv /tmp/hunter-blender
/tmp/hunter-blender/bin/python -m pip install bpy==4.5.3
/tmp/hunter-blender/bin/python art-src/motion/export.py art-src/motion/figures/stalker.blend art-src/motion/figures/brute.blend
bun art-src/motion/framing.ts
bun run test:hunter-rig
```

Pass each modified scene to the exporter. To rebuild all takes, use `art-src/motion/figures/*.blend`. Commit the scenes with the generated tracks and framing data in `src/world/motion/`. Check the moves in the game on a narrow screen and with the figure turned sideways. The app shades the skin from three directions and blends in breathing and cloth movement.

## Start a new scene

To transfer the actual rest mesh, skeleton, UV projections and skin weights into Blender, run `bun art-src/motion/mesh.ts art-src/motion/bind stalker` with the desired figure ID. In a fresh Blender process, import `figure` from `skin.py` and pass it the exported JSON path. This resets the open scene and returns the appearance data, armature, skin and rest transforms. Save it separately until its three actions are complete. The intermediate bind files are local scratch data.
