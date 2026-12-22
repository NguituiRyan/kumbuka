"""P1 - No service (frame 1, a still). A bare farm table at first light; a generic budget Android lies face-up near its
right edge (blank screen, tracked for the status bar); a steel milk churn stands on the ground beside the table, its domed
lid, band and side handles above the table edge. The table's far edge sits at the top of frame for the match cut to the
SIM desk counter.

Camera: 35 mm, 40 cm above the phone, 33 cm in front of it, 44 degrees down, turned 20 degrees right; f/4 on the phone.
Track (p1-track.json): phone.tl/tr/br/bl/c = the screen as read (tl = top-left of the status bar), churn.lid,
edge.l / edge.c / edge.r = the table's far edge."""
import sys, os
sys.path.insert(0, "film/blender")
try: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
except NameError: pass
import bpy, math
from mathutils import Vector
from kb_core import *
from kb_props import *
from kb_set import bowl, WELL_R

sc = reset()
bowl(); lathe("floor.cap", [(0, 0), (WELL_R + .01, 0)], clay("floor_clay", PAL["floor"], .9), seg=48, smooth=0, caps=False)   # no well here

t = farm_table((0, 0, 0), 1.0, .78, .76); TOP = .76
PH = Vector((.36, -.05, TOP))
body, scr = phone("phone", None, tuple(PH), (0, 0, -.25))
churn((.74, .12, 0))

# first light: low warm key from the left, cool rim behind right, a wash on the sweep, soft room fill
area("key", (-1.1, -.6, 1.45), (.4, .05, .76), .9, 210.0, PAL["key"])
area("rim", (1.3, 1.6, 1.7), (.5, .1, .7), .8, 70.0, PAL["rim"])
area("wash", (0, -.5, 3.5), (0, 6.5, 1.2), 3.0, 260.0, "#d9dde6", spread=70)
world("#8e939c", 1.3)

cam_loc = PH + Vector((-.05, -.33, .40))
d = Vector((math.sin(math.radians(20)) * math.cos(math.radians(44)), math.cos(math.radians(20)) * math.cos(math.radians(44)), -math.sin(math.radians(44))))
camera("cam.P1", tuple(cam_loc), tuple(cam_loc + d * .6), 35, 4.0, focus=(PH - cam_loc).length)
sc.camera = bpy.data.objects["cam.P1"]

track_corners(scr, "phone")
track("churn.lid", (.74, .12, .652))
for k, x in (("l", -.5), ("c", PH.x), ("r", .5)): track(f"edge.{k}", (x, .39, TOP))
frames(sc, 1, 1); commit()
