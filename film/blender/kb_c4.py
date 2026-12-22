"""C4 - the fix: three memory cards rise out of the well and a CLOSED stamp lands on each (frames 1-60 = 2 s).
  f1-36   the three cards (her case's signals) rise from inside the shaft and stand above the lip, 5 f apart, power3.out
  f32/40/48  a lavender stamp frame lands on each card (scale 1.25 -> 1.0 over 3 f). The frame is empty: HyperFrames sets
          the word CLOSED in Geist inside it (stamp<n>.* corners); Blender cannot read the woff2 fonts
  tag     a small blank paper tag hangs on a string from the middle card ('ST-114 - hers - this wallet only' goes on it)
  camera  low at the lip, 45 mm, f/5, sine.inOut push of ~6%
Track (c4-track.json, every frame): mcard1-3.tl/tr/br/bl/c, stamp1-3.tl/tr/br/bl/c, tag.tl/tr/br/bl/c, well.
Cards are numbered left to right. Lavender appears only on the stamps and in the well's own light."""
import sys, os
sys.path.insert(0, "film/blender")
try: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
except NameError: pass
import bpy, math
from mathutils import Vector
from kb_core import *
from kb_props import *
from kb_set import *

sc = reset(); build_set(); set_lamps(True); END = 60
ink = principled("stamp_ink", PAL["memory"], .8, spec=.3, tone=.05, tscale=300.0)


def stamp_frame(name, w, h, stroke, r, parent, loc, rot):
    """Rounded-rectangle stamp border, flat, a hair above the card face; tracked as a sheet of w x h."""
    a, b = outline(w, h, r, 4), outline(w - 2 * stroke, h - 2 * stroke, max(.0005, r - stroke), 4); n = len(a)
    V = [(x, y, 0) for x, y in a] + [(x, y, 0) for x, y in b]
    F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh(name, V, F, ink, loc, rot, parent, smooth=0); o["w"], o["h"] = w, h; return o


R = rng(42); cards = []
for i, (x, y, yaw) in enumerate(((-.225, .02, .10), (0, -.01, 0.0), (.225, .02, -.10))):
    c = index_card(f"mcard{i + 1}", (x, y, -.40), (math.radians(80), 0, yaw)); cards.append(c)
    track_corners(c, f"mcard{i + 1}", animated=True)
    a, b = 1 + 5 * i, 31 + 5 * i
    bake(c, "location", lambda f, x=x, y=y, a=a, b=b: (x, y, -.40 + .80 * seg(f, a, b, "out3")), 1, END)
    s = stamp_frame(f"stamp{i + 1}", .105, .040, .0045, .006, c, (-.02, -.005, .0008), (0, 0, R.uniform(-.09, .06)))
    track_corners(s, f"stamp{i + 1}", animated=True)
    F0 = (32, 40, 48)[i]
    bake(s, "scale", lambda f, F0=F0: (lambda k: (k, k, 1.0))(.001 if f < F0 else {0: 1.25, 1: 1.12, 2: 1.04}.get(f - F0, 1.0)), 1, END)

mid = cards[1]
tag = sheet("tag", .075, .032, paper("tag_paper", PAL["paper"]), (.058, -.112, .004), (0, 0, .06), mid)
track_corners(tag, "tag", animated=True)
tube("tag.string", [(.088, -.058, .001), (.08, -.08, .003), (.07, -.093, .004), (.062, -.096, .004)], .0008, plastic("string", "#9aa3b2", .7), mid)

A, B, T = Vector((0, -1.30, .50)), Vector((0, -1.22, .49)), Vector((0, -.01, .40))
cam = camera("cam.C4", tuple(A), tuple(T), 45, 5.0); sc.camera = cam
bake_cam(cam, lambda f: dict(loc=A.lerp(B, seg(f, 1, END)), target=T), 1, END)
frames(sc, 1, END); commit()
