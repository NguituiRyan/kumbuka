"""C2 - the case card sinks into the well (frames 1-60 = 2 s; place it so frame 1 = film ~52.8 s).
The card lies in the analyst's steel tray on the near lip, top edge towards the tray, face blank for HyperFrames.
  f1-8    still in the tray (CONFIRMED / ids can be read here)
  f8-34   slides over the stone lip towards the well's centre, power2.inOut
  f24-46  tips forward over the inner edge (to 78 degrees), its face turning to the camera
  f30-60  sinks, power2.in; the well's lavender light catches its lower edge
  camera  from the booths' side of the well looking back over it, 40 mm, f/4.5, sine.inOut push of ~6%
Track (c2-track.json): card.tl/tr/br/bl/c (the card face as read, every frame), well."""
import sys, os
sys.path.insert(0, "film/blender")
try: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
except NameError: pass
import bpy, math
from mathutils import Vector, Euler
from kb_core import *
from kb_props import *
from kb_set import *

sc = reset(); build_set(); set_lamps(True); END = 60

# the analyst's tray on a clay pedestal at the near lip (top of the tray floor at z .1296, just above the highest stone)
TY = -.74
rbox("tray.pedestal", .30, .22, .125, .012, .008, clay("desk_clay", PAL["desk"], .85), (0, TY, 0))
st = steel("tray_steel", "#b9bdc4", .28)
rbox("tray.base", .26, .18, .004, .008, .0015, st, (0, TY, .125))
for w, d, x, y in ((.004, .18, .128, TY), (.004, .18, -.128, TY), (.26, .004, 0, TY - .088)):   # open towards the well
    rbox("tray.rim", w, d, .016, .0015, .0012, st, (x, y, .125))
Z0 = .125 + .004 + .0006

card = index_card("card", (0, TY, Z0), (0, 0, math.pi))         # top edge towards the tray: upright to this camera
track_corners(card, "card", animated=True)


def pose(f):
    y = TY + .50 * seg(f, 8, 34, "inout2") + .10 * seg(f, 34, 60, "sine")
    z = Z0 - .85 * seg(f, 30, 60, "in2")
    b = math.radians(78) * seg(f, 24, 46, "inout2")
    return (0, y, z), (b, 0, math.pi)


bake(card, "location", lambda f: pose(f)[0], 1, END)
bake(card, "rotation_euler", lambda f: pose(f)[1], 1, END)

A, B, TA, TB = Vector((.18, .45, .62)), Vector((.16, .38, .585)), Vector((0, -.45, .06)), Vector((0, -.42, .03))
cam = camera("cam.C2", tuple(A), tuple(TA), 40, 4.5); sc.camera = cam
bake_cam(cam, lambda f: dict(loc=A.lerp(B, seg(f, 1, END)), target=TA.lerp(TB, seg(f, 1, END)),
                             focus=(Vector(pose(f)[0]) - A.lerp(B, seg(f, 1, END))).length), 1, END)
frames(sc, 1, END); commit()
