"""Cut 3 plates (stills) on the shared set: one Blender scene, one camera per plate. Render frame N to get plate N.
A frame_change handler switches the camera, the lamps, dusk and which props are shown, so all plates come from one
build (fewer runner jobs). Outputs arrive as <scene>-000.png ... in frame order.

  frame plate  what                                            camera
   1    P2     four booths round the well, lamps OFF           wide, 35 mm, from the front and above
   2    P2b    the same, lamps ON                              = P2
   3    P3a    SIM desk close: SIM tray, paper slip            32 mm into the SIM booth
   4    P3b    care desk close: headset, call light, slip      32 mm into the care booth
   5    P3c    money desk close: till, receipt                 32 mm into the money booth
   6    P5     dusk (key 2700 K), wires across every doorway,  30 mm, low three-quarter from front left
               the pale attack thread weaving between them
   7    P7     SIM desk with her case card (blank face)        40 mm over the SIM desk
   8    P7b    till receipt close-up (blank)                   40 mm, steep over the receipt
   9    M1     27-inch monitor, screen square to camera        50 mm on the screen axis (exact rectangle)
  10    P4     2 rows x 18 clay tokens, open                   45 mm, 71 degrees down
  11    P4b    the same, clasps on 10 shared + 3 alone          = P4
  12    P6     2 rows x 30 tokens, open                        40 mm
  13    P6b    the same, clasps on 27 shared, 0 alone           = P6
Rows: far row = shared (s), near row = alone (a); clasps are the first k tokens of a row, left to right.

args ["thread"] (with "alpha": true, frame 6): P5's attack thread alone on transparency; every other object is a holdout,
so walls and wires in front of it still cut it. Use it for HyperFrames' draw-on reveal.

Track labels in <scene>-track.json (every frame carries every label; read the ones for that frame's plate):
  slip.sim.* (P3a), slip.care.* (P3b), rcpt.* (P3c and P7b), card.* (P7), screen.* (M1)   corners tl tr br bl + c
  tok4.s01-18 / tok4.a01-18 (P4, P4b), tok6.s01-30 / tok6.a01-30 (P6, P6b)                token centres
  lamp.sim|device|care|money (bulbs), well, wire.<booth>.lo|hi (P5), thread.attack.u0-u4 (P5)"""
import sys, os
sys.path.insert(0, "film/blender")
try: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
except NameError: pass
import bpy, math
from mathutils import Vector, Euler
from kb_core import *
from kb_props import *
from kb_set import *

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sc = reset(); build_set()

# ---------------------------------------------------------------- extras only some plates show
card = index_card("card.her", (-.12, -.07, DESK_H + .0006), (0, 0, .05), bpy.data.objects["booth.sim"])
mon_root, mon_scr, mon_c = build_monitor((0, -1.15, 0))
tok4, cl4 = build_tokens("tok4", 18, .033, 10, 3, seed=4)
tok6, cl6 = build_tokens("tok6", 30, .031, 27, 0, seed=6)
wires = build_wires(); att = attack_thread()
for o in (bpy.data.objects["slip.sim"], bpy.data.objects["slip.care"], bpy.data.objects["rcpt"], card):
    track_corners(o, {"card.her": "card"}.get(o.name, o.name))

GROUPS = dict(slipsim=["slip.sim"], card7=descendants(card), monitor=descendants(mon_root), tok4=tok4, clasp4=cl4,
              tok6=tok6, clasp6=cl6, wires=wires, thread=[att.name])


# ---------------------------------------------------------------- cameras
def cam_booth(name, key, loc, target, lens, fstop):
    return camera(name, to_world(key, loc), to_world(key, target), lens, fstop)


camera("cam.P2", (0, -4.9, 3.2), (0, .95, .35), 35, 11.0)
cam_booth("cam.P3a", "sim", (.02, -.80, 1.20), (-.07, -.04, .76), 32, 5.6)
cam_booth("cam.P3b", "care", (0, -.80, 1.20), (0, -.02, .77), 32, 5.6)
cam_booth("cam.P3c", "money", (.06, -.84, 1.18), (0, .02, .80), 32, 5.6)
camera("cam.P5", (-.7, -3.3, 1.3), (.2, 1.3, .55), 30, 8.0)
cam_booth("cam.P7", "sim", (-.07, -.58, 1.13), (-.12, -.07, DESK_H), 40, 4.5)
cam_booth("cam.P7b", "money", (.065, -.30, 1.10), (.065, -.115, DESK_H), 40, 5.6)
camera("cam.P4", (0, -2.30, .92), (0, -1.988, 0), 45, 8.0)
camera("cam.P6", (0, -2.44, 1.28), (0, -1.988, 0), 40, 8.0)
# M1: on the screen's axis, no roll, no tilt -> the screen projects to an exact axis-aligned rectangle, centred, 62% wide
LENS_M1 = 50.0; D_M1 = SCREEN_W / .62 / (36.0 / LENS_M1)
m1 = camera("cam.M1", (mon_c.x, mon_c.y - D_M1, mon_c.z), tuple(mon_c), LENS_M1, 4.0, focus=D_M1)
m1.rotation_mode = "XYZ"; m1.rotation_euler = Euler((math.pi / 2, 0, 0), "XYZ"); m1.location = (mon_c.x, mon_c.y - D_M1, mon_c.z)
hw, hh = .62 * 960, .62 * 540
print(f"KB M1 screen expected px: x {960 - hw:.1f}..{960 + hw:.1f}  y {540 - hh:.1f}..{540 + hh:.1f}", flush=True)

PL = [dict(f=1, id="P2", cam="cam.P2", lamps=False, show={"slipsim"}),
      dict(f=2, id="P2b", cam="cam.P2", show={"slipsim"}),
      dict(f=3, id="P3a", cam="cam.P3a", show={"slipsim"}),
      dict(f=4, id="P3b", cam="cam.P3b", show={"slipsim"}),
      dict(f=5, id="P3c", cam="cam.P3c", show={"slipsim"}),
      dict(f=6, id="P5", cam="cam.P5", dusk=True, show={"slipsim", "wires", "thread"}),
      dict(f=7, id="P7", cam="cam.P7", show={"card7"}),
      dict(f=8, id="P7b", cam="cam.P7b", show={"slipsim"}),
      dict(f=9, id="M1", cam="cam.M1", show={"slipsim", "monitor"}),
      dict(f=10, id="P4", cam="cam.P4", show={"tok4"}),
      dict(f=11, id="P4b", cam="cam.P4", show={"tok4", "clasp4"}),
      dict(f=12, id="P6", cam="cam.P6", show={"tok6"}),
      dict(f=13, id="P6b", cam="cam.P6", show={"tok6", "clasp6"})]
BY = {p["f"]: p for p in PL}
for p in PL:
    m = sc.timeline_markers.new(p["id"], frame=p["f"]); m.camera = bpy.data.objects[p["cam"]]


def apply(f):
    p = BY.get(f, PL[0]); s = bpy.context.scene
    s.camera = bpy.data.objects[p["cam"]]
    for g, names in GROUPS.items():
        hide = g not in p["show"]
        for n in names: bpy.data.objects[n].hide_render = hide
    set_lamps(p.get("lamps", True)); set_dusk(p.get("dusk", False))
    s.render.use_persistent_data = False          # each plate is a different set-up: sync it fresh
    print("KB plate", f, p["id"], flush=True)


def _on_frame(scene, *a): apply(scene.frame_current)


bpy.app.handlers.frame_change_pre.append(_on_frame)
frames(sc, 1, len(PL)); sc.frame_set(1); apply(1)

if "thread" in ARGS:                               # P5 thread layer: everything but the thread is a holdout
    for o in bpy.data.objects:
        if o.type in {"MESH", "CURVE"} and o.name != att.name: o.is_holdout = True
commit()
