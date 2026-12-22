"""C3 - dive into the well (frames 1-45 = 1.5 s). The transition that opens onto the monitor (HyperFrames
zoom-through: the focal shape is the well's inner rim, tracked below).
  f1      from the front, 1.6 m up, 58 degrees down at the well; the lit stone rim sits mid-frame
  f1-45   the camera rises over the well's axis and falls into it (power2.in: it gathers speed), ending 0.4 m inside
          the shaft looking straight down at the lavender-lit stone; the rim passes the frame edges around f34
  lens    30 mm, f/5.6, focus on the rim, then on the shaft bottom
Track (c3-track.json): well (rim centre), rim.n / rim.s / rim.e / rim.w (inner rim points), every frame."""
import sys, os
sys.path.insert(0, "film/blender")
try: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
except NameError: pass
import bpy
from mathutils import Vector
from kb_core import *
from kb_props import *
from kb_set import *

sc = reset(); build_set(); set_lamps(True); END = 45
for k, p in (("n", (0, WELL_R, LIP_TOP)), ("s", (0, -WELL_R, LIP_TOP)), ("e", (WELL_R, 0, LIP_TOP)), ("w", (-WELL_R, 0, LIP_TOP))):
    track(f"rim.{k}", p)

P = [Vector((0, -1.05, 1.55)), Vector((0, -.35, 1.35)), Vector((0, -.02, .55)), Vector((0, 0, -.40))]


def bez(t):
    q = list(P)
    while len(q) > 1: q = [a.lerp(b, t) for a, b in zip(q, q[1:])]
    return q[0]


def pose(f):
    loc = bez(seg(f, 1, END, "in2"))
    tgt = Vector((0, 0, .10)).lerp(Vector((0, 0, -1.4)), seg(f, 1, 34, "sine"))
    if (tgt - loc).length < .05 or loc.z - tgt.z < .05: tgt = loc + Vector((0, .0001, -1))
    d_rim, d_bot = (Vector((0, 0, LIP_TOP)) - loc).length, (Vector((0, 0, -1.5)) - loc).length
    return dict(loc=loc, target=tgt, focus=max(.2, d_rim + (d_bot - d_rim) * seg(f, 18, 38, "sine")))


cam = camera("cam.C3", tuple(P[0]), (0, 0, .1), 30, 5.6); sc.camera = cam
bake_cam(cam, pose, 1, END)
frames(sc, 1, END); commit()
