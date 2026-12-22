"""C5 - end card: the four threads lift out of the well into the frame (frames 1-75 = 2.5 s; frame 1 = film 221.0 s).
  f6-72   each thread draws up out of the shaft, splays past the lip, then turns in to end on a level line above the well
          at x = -0.42 / -0.14 / 0.14 / 0.42 m (z 1.18), where HyperFrames hangs the Kumbuka wordmark off the tips.
          4 f apart (SIM, device, care, money), power2.inOut. Lavender low down (out of memory), its channel colour above.
  camera  front, at lamp height, 35 mm, f/5.6, sine.inOut push of ~5%; the booths sit softly behind, lamps on
Track (c5-track.json, every frame): tip.<booth> (each thread's tip), end.<booth> (where each thread will end), well."""
import sys, os
sys.path.insert(0, "film/blender")
try: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
except NameError: pass
import bpy
from mathutils import Vector
from kb_core import *
from kb_props import *
from kb_set import *

sc = reset(); build_set(); set_lamps(True); END = 75
ANG = dict(sim=-120.0, device=-40.0, care=40.0, money=120.0); XE = dict(sim=-.42, device=-.14, care=.14, money=.42)

for i, k in enumerate(CHANNELS):
    a = ANG[k]; xe = XE[k]
    ctrl = [polar(a, .10, -.90), polar(a, .13, -.35), polar(a, .20, .10), polar(a, .36, .50),
            Vector((xe * .9, -.04, .92)), Vector((xe, 0, 1.18)), Vector((xe * 1.02, 0, 1.24))]
    pts = catmull(ctrl, 12)
    o, cum = thread(f"thread.{k}", pts, thread_mat(f"thread_up_{k}", PAL[k], "height", .65, .20), r=.0065)
    s, e = 6 + 4 * i, 60 + 4 * i
    bake(o.data, "bevel_factor_end", lambda f, s=s, e=e: seg(f, s, e, "inout2"), 1, END)
    tip = empty(f"tip.{k}", tuple(pts[0]), size=.02)
    bake(tip, "location", lambda f, s=s, e=e, pts=pts, cum=cum: tuple(point_at(pts, cum, seg(f, s, e, "inout2"))), 1, END)
    track(f"tip.{k}", tip.name); track(f"end.{k}", pts[-1])

A, B, T = Vector((0, -2.75, .82)), Vector((0, -2.62, .82)), Vector((0, 0, .78))
cam = camera("cam.C5", tuple(A), tuple(T), 35, 5.6); sc.camera = cam
bake_cam(cam, lambda f: dict(loc=A.lerp(B, seg(f, 1, END)), target=T), 1, END)
frames(sc, 1, END); commit()
