"""C1 - the walls fall (frames 1-75 = 2.5 s at 30 fps; clip frame 1 = film 34.8 s).
  f1-34   every booth wall sinks into the floor together, power2.in, so they hit at f34 (put the low impact there)
  f30-74  four threads draw from each desk front, down to the floor and along it into the well, 4 f apart
          (SIM, device, care, money), power2.inOut; each is in its channel colour and turns lavender within ~0.9 m
          of the well axis, where they meet
  camera  high front wide, 30 mm, f/11, sine.inOut push of about 5% over the clip
Lamps on. Track (c1-track.json): lamp.<booth>, well, tip.<booth> (each thread's drawing tip, every frame)."""
import sys, os
sys.path.insert(0, "film/blender")
try: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
except NameError: pass
import bpy
from mathutils import Vector
from kb_core import *
from kb_props import *
from kb_set import *

sc = reset(); S = build_set(); set_lamps(True); END = 75

for k, b in S["booths"].items():
    for w in b["walls"]:
        z0 = w.location.copy()
        bake(w, "location", lambda f, z0=z0: (z0.x, z0.y, z0.z - (WALL_H + .06) * seg(f, 1, 34, "in2")), 1, END)

for i, k in enumerate(CHANNELS):
    x = -.05
    ctrl = [to_world(k, (x, -.19, DESK_H + .005)), to_world(k, (x, -.212, .70)), to_world(k, (x, -.222, .25)), to_world(k, (x, -.27, .008)),
            to_world(k, (x, -.70, .008)), to_world(k, (x, -1.10, .008)), to_world(k, (x, -1.37, .02)), to_world(k, (x, -1.47, .135)),
            to_world(k, (x, -1.60, .10)), to_world(k, (x, -1.68, -.15)), to_world(k, (-.04, -1.76, -.50))]
    pts = catmull(ctrl, 10)
    o, cum = thread(f"thread.{k}", pts, thread_mat(f"thread_{k}", PAL[k], "radial", .95, .60))
    a, b = 30 + 4 * i, 62 + 4 * i
    bake(o.data, "bevel_factor_end", lambda f, a=a, b=b: seg(f, a, b, "inout2"), 1, END)
    tip = empty(f"tip.{k}", tuple(pts[0]), size=.02)
    bake(tip, "location", lambda f, a=a, b=b, pts=pts, cum=cum: tuple(point_at(pts, cum, seg(f, a, b, "inout2"))), 1, END)
    track(f"tip.{k}", tip.name)

cam = camera("cam.C1", (0, -4.3, 3.5), (0, .65, .25), 30, 11.0); sc.camera = cam
A, B, TA, TB = Vector((0, -4.3, 3.5)), Vector((0, -3.95, 3.7)), Vector((0, .65, .25)), Vector((0, .45, .15))
bake_cam(cam, lambda f: dict(loc=A.lerp(B, seg(f, 1, END)), target=TA.lerp(TB, seg(f, 1, END))), 1, END)
frames(sc, 1, END); commit()
