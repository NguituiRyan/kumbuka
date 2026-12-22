"""Kumbuka cut 3 - the shared set. Every shot script calls reset() then build_set().

Layout (metres, +y away from the front camera): a round stone-lipped well at the origin (inner radius 0.42, lip top ~0.115),
four open-front clay booths on an arc of radius 2.0 facing it, left to right SIM, device, care, money (1.3 m apart),
all inside a clay floor + curved sweep (never black). Lights: warm key upper left, cool rim behind right, a wash on the
sweep, a room fill, one practical lamp per booth in its channel colour, and the lavender light inside the well.

  build_set()            the set, lamps on, walls up; returns dict(booths=...)
  set_lamps(on, keys)    channel lamps (and the care desk's call light) on or off
  set_dusk(on)           key at 2700 K, a little dimmer, cooler room (P5)
  to_world(key, p)       booth-local point -> world;  polar(deg, r, z)
  build_monitor(), build_tokens(), build_wires(), attack_thread(), thread()   extras some shots add"""
import math
from mathutils import Vector, Matrix
from kb_core import *
from kb_props import *

WELL_R, LIP_TOP = .42, .115
BOOTH_R = 2.0
BOOTH_ANG = dict(sim=-57.0, device=-19.0, care=19.0, money=57.0)
BOOTH_W, BOOTH_D, WALL_H, WALL_T = 1.0, .8, 1.05, .05
DESK_W, DESK_D, DESK_Y = .80, .55, .075
LAMP_LOC = (.29, .26)
KEY_W, RIM_W, WASH_W, ROOM_W = 1500.0, 420.0, 380.0, 1.6


def polar(deg, r, z=0.0):
    a = math.radians(deg); return Vector((r * math.sin(a), r * math.cos(a), z))


def to_world(key, p):
    """Booth-local (x across the booth, y away from the well, z up) -> world."""
    t = math.radians(BOOTH_ANG[key]); x, y, z = p
    return Vector((BOOTH_R * math.sin(t) + x * math.cos(t) + y * math.sin(t), BOOTH_R * math.cos(t) - x * math.sin(t) + y * math.cos(t), z))


# ---------------------------------------------------------------- floor, sweep, well
def bowl():
    fl = clay("floor_clay", PAL["floor"], .9)
    lathe("floor", [(WELL_R + .004, 0), (.8, 0), (1.6, 0), (3.0, 0), (6.0, 0)], fl, seg=96, smooth=0, caps=False)
    prof = [(6.0 + 1.5 * math.cos(math.radians(a)), 1.5 + 1.5 * math.sin(math.radians(a))) for a in range(-90, 1, 10)] + [(7.5, 6.0)]
    sw = lathe("sweep", prof, fl, seg=96, smooth=30, caps=False)
    sw.visible_shadow = False; sw.visible_diffuse = False      # the sweep is seen, but lets the room fill through like an open studio


def well():
    sh = principled("shaft_stone", PAL["shaft"], .88, spec=.3, tone=.10, tscale=7.0, bump=.4, bscale=14.0)
    lathe("well.shaft", [(WELL_R + .004, .012), (WELL_R + .004, -1.5), (0.0, -1.5)], sh, seg=64, smooth=0, caps=False)
    lathe("well.mortar", [(WELL_R, 0), (WELL_R, .012), (.565, .012), (.565, 0)], principled("mortar", "#3a3a3e", .9, tone=.08, bump=.2, bscale=60.0), seg=64, smooth=0, caps=False)
    R = rng(11); st = stone(); n = 18; rc = .4875
    for i in range(n):
        a = 2 * math.pi * i / n + R.uniform(-.03, .03); w = 2 * math.pi * rc / n - .008 + R.uniform(-.006, .004)
        h = .098 + R.uniform(0, .014)
        rbox(f"well.stone{i:02d}", w, .135 + R.uniform(-.006, .006), h, .012, .013, st, (rc * math.cos(a), rc * math.sin(a), .010),
             (R.uniform(-.03, .03), R.uniform(-.03, .03), a + math.pi / 2), seg=3, bseg=2)
    point("well.L", (0, 0, -.55), 30.0, PAL["memory"], .08)        # the well's inner light: lavender, memory only
    empty("well.c", (0, 0, LIP_TOP), size=.05)


# ---------------------------------------------------------------- booths
def booth(key):
    t = math.radians(BOOTH_ANG[key])
    root = empty(f"booth.{key}", (BOOTH_R * math.sin(t), BOOTH_R * math.cos(t), 0), (0, 0, -t), size=.2)
    wm = clay("wall_clay", PAL["wall"], .9); dm = clay("desk_clay", PAL["desk"], .85)
    walls = [rbox(f"wall.{key}.back", BOOTH_W, WALL_T, WALL_H, .006, .008, wm, (0, BOOTH_D / 2 - WALL_T / 2, 0), parent=root),
             rbox(f"wall.{key}.l", WALL_T, BOOTH_D, WALL_H, .006, .008, wm, (-BOOTH_W / 2 + WALL_T / 2, 0, 0), parent=root),
             rbox(f"wall.{key}.r", WALL_T, BOOTH_D, WALL_H, .006, .008, wm, (BOOTH_W / 2 - WALL_T / 2, 0, 0), parent=root)]
    rbox(f"desk.{key}", DESK_W, DESK_D, DESK_H, .012, .01, dm, (0, DESK_Y, 0), parent=root)
    lamp = desk_lamp(root, key, (LAMP_LOC[0], LAMP_LOC[1], DESK_H))
    z = DESK_H + .0006
    if key == "sim":
        sim_tray(root, (.06, .17, DESK_H), .08)
        slip("slip.sim", .18, .12, (-.17, -.06, z), (0, 0, .07), root)
    elif key == "device":
        charging_stand(root, (-.06, .15, DESK_H), -.12)
    elif key == "care":
        headset(root, (-.15, .15, DESK_H), .25)
        call_light(root, (.13, .20, DESK_H), "care")
        slip("slip.care", .16, .11, (.04, -.08, z), (0, 0, -.05), root)
    elif key == "money":
        till(root, (-.06, .17, DESK_H))
    return dict(root=root, walls=walls, lamp=lamp)


def lights():
    area("key", (-3.4, -2.4, 4.4), (0, .6, .3), 2.2, KEY_W, PAL["key"])
    area("rim", (3.2, 3.9, 2.6), (0, .7, .5), 1.6, RIM_W, PAL["rim"])
    area("wash", (0, -1.0, 4.6), (0, 6.5, 1.4), 3.0, WASH_W, "#d9dde6", spread=70)
    world("#8e939c", ROOM_W)


def build_set():
    bowl(); well(); B = {k: booth(k) for k in CHANNELS}; lights()
    for k in CHANNELS: track(f"lamp.{k}", f"lamp.{k}.bulbpos")
    track("well", "well.c")
    return dict(booths=B)


def set_lamps(on=True, keys=CHANNELS):
    for k in CHANNELS:
        v = 1.0 if (on and k in keys) else 0.0
        set_glow(bpy.data.materials[f"glow.lining.{k}"], 2.5 * v); set_glow(bpy.data.materials[f"glow.bulb.{k}"], 9.0 * v)
        bpy.data.objects[f"lamp.{k}.L"].data.energy = 16.0 * v
    v = 1.0 if (on and "care" in keys) else 0.0
    set_glow(bpy.data.materials["glow.call.care"], 4.0 * v); bpy.data.objects["calllight.L.care"].data.energy = 1.5 * v


def set_dusk(on=False):
    k = bpy.data.objects["key"].data; k.color = lin(PAL["key_dusk"] if on else PAL["key"])[:3]; k.energy = KEY_W * (.72 if on else 1.0)
    bpy.data.objects["rim"].data.energy = RIM_W * (1.3 if on else 1.0)
    bpy.data.objects["wash"].data.energy = WASH_W * (.75 if on else 1.0)
    bg = C.scene.world.node_tree.nodes["BG"]; bg.inputs[0].default_value = lin("#7c8597" if on else "#8e939c"); bg.inputs[1].default_value = ROOM_W * (.55 if on else 1.0)


def descendants(o): return [o.name] + [c.name for c in o.children_recursive]


# ---------------------------------------------------------------- extras
def build_monitor(loc=(0, -1.15, 0)):
    root, scr, centre = monitor(loc); track_corners(scr, "screen"); return root, scr, centre


def build_tokens(tag, n, pitch, k_shared, k_alone, seed, rows=(-1.93, -2.045)):
    """Two rows of clay tokens on the floor in front of the well: far row = shared ('s'), near row = alone ('a').
    The first k of each row, left to right, carry a closed steel clasp. Each token centre is tracked as <tag>.s01 ..."""
    R = rng(seed); tm = token_mat(); st = steel("clasp_steel", "#c2c6cc", .25); toks, clasps = [], []
    for row, y, k in (("s", rows[0], k_shared), ("a", rows[1], k_alone)):
        for i in range(n):
            x = (i - (n - 1) / 2) * pitch + R.uniform(-.0012, .0012); yy = y + R.uniform(-.0012, .0012); lab = f"{tag}.{row}{i + 1:02d}"
            toks.append(token(lab, (x, yy, 0), tm).name); track(lab, (x, yy, .0049))
            yaw = R.uniform(-.12, .12)
            if i < k: clasps += descendants(clasp(f"{tag}.clasp.{row}{i + 1:02d}", (x, yy, 0), yaw, st))
    return toks, clasps


def build_wires():
    """Taut steel wires across each booth's doorway at 0.42 m and 0.78 m (the playbook thresholds are labelled in HF)."""
    for k in CHANNELS:
        root = bpy.data.objects[f"booth.{k}"]
        for lab, z in (("lo", .42), ("hi", .78)):
            wire(f"wire.{k}.{lab}", (-.45, -.395, z), (.45, -.395, z), root); track(f"wire.{k}.{lab}", to_world(k, (0, -.395, z)))
    return [o.name for o in bpy.data.objects if o.name.startswith("wire.")]


def attack_thread():
    """P5: the crew's thread weaves through every doorway between the two wires without touching one (pale ink, not lavender)."""
    ctrl = [polar(-84, 1.55, .32)]
    for i, k in enumerate(CHANNELS):
        ctrl += [to_world(k, (-.34, -.37, .60)), to_world(k, (0, -.33, .61)), to_world(k, (.34, -.37, .60))]
        if i < 3: ctrl.append(polar((BOOTH_ANG[k] + BOOTH_ANG[CHANNELS[i + 1]]) / 2, 1.30, .50))
    ctrl.append(polar(84, 1.50, .38))
    pts = catmull(ctrl, 10); o = tube("thread.attack", pts, .005, thread_mat("thread_ink", PAL["ink"], "plain"), res=2)
    for j, u in enumerate((0.0, .25, .5, .75, 1.0)): track(f"thread.attack.u{j}", point_at(pts, cumlen(pts), u))
    return o


def thread(name, pts, mat, r=.006):
    """Draw-on cord: animate data.bevel_factor_end 0 -> 1 (mapped by length, so point_at() gives the tip)."""
    o = tube(name, pts, r, mat, res=2); cu = o.data; cu.bevel_factor_mapping_start = "SPLINE"; cu.bevel_factor_mapping_end = "SPLINE"
    cu.bevel_factor_start = 0.0; cu.bevel_factor_end = 1.0
    return o, cumlen(pts)
