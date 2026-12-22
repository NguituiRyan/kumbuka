"""Kumbuka cut 3 - hero props, all modelled in code (no downloaded assets). Metres. Each builder returns its root empty
(and handles where a shot needs them). Props must read without labels (SPEC OBJECTS)."""
import math
from mathutils import Vector
from kb_core import *

DESK_H = .74
CARD_W, CARD_H = .203, .127          # 5 x 8 in index card (case card, her card, memory cards)


# ---------------------------------------------------------------- farm table (P1)
def farm_table(loc=(0, 0, 0), w=1.0, d=.78, top=.76):
    r = empty("table", loc); wd = wood(); n = 4; gap = .006; pw = (d - gap * (n - 1)) / n
    for i in range(n):
        rbox(f"table.plank{i}", w, pw, .035, .004, .003, wd, (0, -d / 2 + pw / 2 + i * (pw + gap), top - .035), parent=r, seg=2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            rbox("table.leg", .06, .06, top - .035, .004, .003, wd, (sx * (w / 2 - .07), sy * (d / 2 - .07), 0), parent=r, seg=2)
        rbox("table.apron", .03, d - .16, .09, .003, .002, wd, (sx * (w / 2 - .07), 0, top - .125), parent=r, seg=2)
    r["top"] = top; return r


def churn(loc=(0, 0, 0), parent=None):
    """Steel milk churn: rolled foot, reinforcing band, shoulder, neck, domed lid with knob, two side handles."""
    st = steel("churn_steel", "#c3c6cb", .26); r = empty("churn", loc, parent=parent)
    lathe("churn.body", [(0, 0), (.150, 0), (.158, .004), (.162, .012), (.158, .02), (.163, .03), (.172, .05), (.172, .40),
                         (.168, .43), (.150, .47), (.120, .50), (.104, .52), (.100, .545), (.104, .555), (.112, .56), (.110, .566)], st, parent=r, seg=64)
    lathe("churn.band", [(.171, .19), (.177, .195), (.177, .215), (.171, .22)], st, parent=r, seg=64)
    lathe("churn.lid", [(.108, .548), (.121, .552), (.122, .575), (.117, .582), (.10, .592), (.07, .612), (.035, .624), (.018, .626),
                        (.018, .638), (.026, .642), (.022, .65), (0, .652)], st, parent=r, seg=64)
    for s in (-1, 1):
        tube("churn.handle", [(s * .168, -.055, .38), (s * .192, -.056, .388), (s * .210, -.03, .402), (s * .214, 0, .405),
                              (s * .210, .03, .402), (s * .192, .056, .388), (s * .168, .055, .38)], .0075, st, r, res=3)
    return r


# ---------------------------------------------------------------- phones
def phone(name, parent, loc, rot, screen=None):
    """Generic budget Android, no brand: thick chin, plain back. Screen is a blank sheet for HyperFrames (tracked)."""
    body = rbox(name, .076, .164, .0088, .009, .003, plastic("phone_body", PAL["plastic"], .42), loc, rot, parent, seg=5)
    scr = sheet(name + ".screen", .0686, .1475, screen or screen_mat(), (0, .00175, .0089), parent=body)
    rbox(name + ".key", .0016, .024, .003, .0006, .0004, plastic("phone_key", "#2a2d33", .4), (.0386, .03, .003), parent=body)
    rbox(name + ".key2", .0016, .012, .003, .0006, .0004, plastic("phone_key", "#2a2d33", .4), (.0386, .0, .003), parent=body)
    return body, scr


def charging_stand(parent, loc, yaw=0.0):
    """Device desk: a phone leaning on a charging stand, cable to the back of the desk."""
    r = empty("stand", loc, (0, 0, yaw), parent); dk = plastic("stand_dark", "#2b2f36", .5)
    rbox("stand.base", .09, .085, .012, .01, .003, dk, parent=r)
    rbox("stand.back", .07, .012, .11, .004, .003, dk, (0, .018, .008), (math.radians(-20), 0, 0), r)
    rbox("stand.lip", .07, .010, .02, .003, .002, dk, (0, -.006, .008), parent=r)
    t = .0883; o = Vector((0, .012 + .342 * t, .008 + .94 * t))              # the phone's back on the back panel's front plane
    phone("device_phone", r, tuple(o), (math.radians(70), 0, 0), screen_mat("screen_dim", "#0f141b", .04))
    tube("stand.cable", [(0, .03, .004), (0, .09, .003), (.04, .15, .003), (.12, .19, .003), (.2, .2, .003)], .0022, dk, r)
    return r


# ---------------------------------------------------------------- SIM desk
def sim_tray(parent, loc, yaw=0.0):
    """Steel tray of SIM holder cards; the top card's SIM is punched out and lies loose beside the tray."""
    r = empty("simtray", loc, (0, 0, yaw), parent); st = steel()
    rbox("simtray.base", .20, .13, .004, .006, .0015, st, parent=r)
    for w, d, x, y in ((.20, .004, 0, .063), (.20, .004, 0, -.063), (.004, .13, .098, 0), (.004, .13, -.098, 0)):
        rbox("simtray.rim", w, d, .014, .0015, .0012, st, (x, y, 0), parent=r)
    white = plastic("simcard", "#d9dce1", .4); gold = principled("contact_gold", "#c7a24e", .3, metal=1.0, tone=.03)
    chipm = plastic("simchip", "#d0d3d8", .35)
    for i, (x, y, a, punched) in enumerate(((-.040, .014, -.10, False), (.0, .0, .05, False), (.040, -.010, .16, True))):
        z = .004 + .0009 * i
        h = ring_plate(f"simholder{i}", .0856, .054, .025, .015, .022, -.004, white, (x, y, z), (0, 0, a), r)
        if not punched:
            c = rbox(f"simholder{i}.chip", .0248, .0148, .0008, .001, .0002, chipm, (.022, -.004, 0), parent=h)
            rbox("chip.gold", .011, .009, .0002, .0008, .0001, gold, (-.003, 0, .0008), parent=c)
    c = rbox("sim_loose", .025, .015, .0008, .001, .0002, chipm, (.135, -.035, 0), (0, 0, .5), r)
    rbox("chip.gold", .011, .009, .0002, .0008, .0001, gold, (-.003, 0, .0008), parent=c)
    return r


# ---------------------------------------------------------------- care desk
def headset(parent, loc, yaw=0.0):
    r = empty("headset", loc, (0, 0, yaw), parent); dk = plastic("headset", "#202329", .5)
    pad = principled("headset_pad", "#33363d", .85, bump=.12, bscale=300.0)
    for s in (-1, 1):
        c = empty(f"headset.cup{s}", (s * .085, 0, .04), (0, math.radians(90 * s), 0), r)
        lathe("headset.shell", [(0, 0), (.034, 0), (.040, .007), (.040, .02), (.034, .026), (0, .027)], dk, parent=c, seg=32)
        lathe("headset.pad", [(.012, 0), (.030, -.001), (.037, -.008), (.034, -.016), (.012, -.016)], pad, parent=c, seg=32)
    tube("headset.band", [(.09 * math.cos(a), 0, .075 + .085 * math.sin(a)) for a in [math.pi * i / 24 for i in range(25)]], .006, dk, r, res=2)
    tube("headset.boom", [(-.112, -.008, .04), (-.106, -.06, .036), (-.075, -.10, .031), (-.038, -.116, .028)], .0028, dk, r)
    lathe("headset.mic", [(0, -.008), (.006, -.006), (.008, 0), (.006, .006), (0, .008)], dk, (-.034, -.117, .028), parent=r, seg=16)
    return r


def call_light(parent, loc, key):
    """Desk call light: a beacon dome in the booth's channel colour."""
    r = empty("calllight", loc, parent=parent)
    lathe("calllight.base", [(0, 0), (.045, 0), (.047, .004), (.044, .02), (0, .02)], plastic("cl_base", "#24282f", .45), parent=r, seg=40)
    m = glow(f"glow.call.{key}", PAL[key], 4.0)
    lathe("calllight.dome", [(.034 * math.cos(a), .02 + .034 * math.sin(a)) for a in [math.pi / 2 * i / 8 for i in range(9)]], m, parent=r, seg=40)
    l = point(f"calllight.L.{key}", (0, 0, .08), 1.5, PAL[key], .02, parent=r)
    return r, m, l


# ---------------------------------------------------------------- money desk
def till(parent, loc, yaw=0.0):
    """Cash till: drawer base, sloped keypad, customer display on a post, receipt printer; the receipt drapes down the
    front and lies flat on the desk (that flat part is the tracked sheet 'rcpt')."""
    r = empty("till", loc, (0, 0, yaw), parent)
    body = clay("till_body", "#353a44", .6); keys = plastic("till_keys", "#c9ccd3", .45); dk = plastic("till_dark", "#16181c", .45)
    rbox("till.drawer", .36, .34, .085, .01, .004, body, parent=r)
    rbox("till.slot", .14, .003, .01, .001, .0008, dk, (0, -.1705, .04), parent=r)
    z0 = .085; zs = lambda y: z0 + .03 + .09 * (y + .17) / .34
    V = [(-.18, -.17, z0), (.18, -.17, z0), (.18, .17, z0), (-.18, .17, z0), (-.18, -.17, z0 + .03), (.18, -.17, z0 + .03), (.18, .17, z0 + .12), (-.18, .17, z0 + .12)]
    mesh("till.top", V, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], body, parent=r, smooth=0)
    a = math.atan2(.09, .34)
    for x in (-.15, -.112, -.074, -.036, .002, .040):
        for y in (-.13, -.093, -.056, -.019, .018):
            rbox("till.key", .03, .03, .008, .004, .0015, keys, (x, y, zs(y) - .002), (a, 0, 0), r, seg=2, bseg=1)
    tube("till.post", [(-.15, .14, zs(.14)), (-.15, .14, .27)], .008, dk, r)
    disp = rbox("till.display", .11, .025, .045, .005, .002, dk, (-.15, .135, .262), (math.radians(-8), 0, 0), r)
    sheet("till.display.face", .095, .032, screen_mat("screen_dim", "#0f141b", .04), (0, -.0128, .0225), (math.radians(90), 0, 0), disp)
    rbox("till.printer", .10, .11, .045, .008, .003, body, (.125, .10, .18), parent=r)
    rbox("till.paperslot", .085, .004, .004, .001, .0008, dk, (.125, .045, .203), parent=r)
    # receipt: out of the slot, over the slope, down the front, flat onto the desk
    path = catmull([(.125, .044, .205), (.125, .015, .207), (.125, -.03, zs(-.03) + .003), (.125, -.10, zs(-.10) + .002),
                    (.125, -.163, zs(-.163) + .002), (.125, -.177, .105), (.125, -.179, .06), (.125, -.181, .02), (.125, -.19, .004),
                    (.125, -.21, .0012)], 8)
    rp = paper("receipt", PAL["receipt"]); V, F = [], []
    for i, p in enumerate(path):
        V += [(p.x - .038, p.y, p.z), (p.x + .038, p.y, p.z)]
        if i: F.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    mesh("till.receipt_drape", V, F, rp, parent=r, smooth=60)
    flat = sheet("rcpt", .076, .15, rp, (.125, -.285, .0012), parent=r)
    return r, flat


# ---------------------------------------------------------------- booth lamp (channel colour)
def desk_lamp(parent, key, loc):
    """Steel desk lamp whose frosted bulb and shade lining glow in the channel colour; a real point light makes the pool."""
    hexc = PAL[key]; st = steel("steel_dark", "#7d828a", .35); shell = clay("lamp_shell", "#2e333c", .7)
    r = empty(f"lamp.{key}", loc, parent=parent)
    lathe(f"lamp.{key}.base", [(0, 0), (.065, 0), (.068, .006), (.062, .014), (.012, .018), (0, .018)], st, parent=r, seg=40)
    tube(f"lamp.{key}.arm", [(0, 0, .016), (0, 0, .30), (-.03, -.05, .40), (-.10, -.13, .43)], .006, st, r)
    hd = empty(f"lamp.{key}.head", (-.10, -.13, .43), (math.radians(-25), 0, 0), r)
    lathe(f"lamp.{key}.shade", [(.014, 0), (.03, -.006), (.08, -.085), (.091, -.10)], shell, parent=hd, seg=40)
    lining = glow(f"glow.lining.{key}", hexc, 2.5); bulb = glow(f"glow.bulb.{key}", hexc, 9.0)
    lathe(f"lamp.{key}.lining", [(.011, -.004), (.026, -.009), (.076, -.086), (.087, -.098)], lining, parent=hd, seg=40)
    lathe(f"lamp.{key}.bulb", [(.024 * math.sin(math.pi * i / 10), -.085 - .024 * math.cos(math.pi * i / 10)) for i in range(11)], bulb, parent=hd, seg=24)
    l = point(f"lamp.{key}.L", (0, 0, -.135), 16.0, hexc, .015, parent=hd)
    bulb_empty = empty(f"lamp.{key}.bulbpos", (0, 0, -.085), parent=hd, size=.01)
    return dict(root=r, mats=[(lining, 2.5), (bulb, 9.0)], lights=[(l, 16.0)], bulb=bulb_empty)


# ---------------------------------------------------------------- monitor (M1)
SCREEN_W, SCREEN_H = .5977, .3362    # 27 in 16:9 active area


def monitor(loc):
    """Matte black 27-inch display on a steel stand, on a clay plinth; screen faces -y, exact rectangle."""
    r = empty("monitor", loc); plinth = clay("plinth", PAL["desk"], .85); st = steel("steel_stand", "#aeb3ba", .28)
    blk = principled("monitor_black", "#0c0d10", .55, spec=.35, tone=.01)
    rbox("monitor.plinth", .56, .36, .62, .012, .006, plinth, parent=r)
    top = .62; W, H, D = SCREEN_W + .012, SCREEN_H + .012, .018
    rbox("monitor.foot", .25, .19, .012, .02, .004, st, (0, .03, top), parent=r)
    rbox("monitor.column", .055, .03, .32, .006, .003, st, (0, .045, top + .012), parent=r)
    cz = top + .012 + .14 + H / 2
    rbox("monitor.panel", W, D, H, .004, .002, blk, (0, 0, cz - H / 2), parent=r)
    rbox("monitor.back", .36, .03, .22, .02, .008, blk, (0, D / 2 + .012, cz - .11), parent=r)
    scr = sheet("monitor.screen", SCREEN_W, SCREEN_H, screen_mat(), (0, -D / 2 - .0004, cz), (math.radians(90), 0, 0), r)
    return r, scr, Vector(loc) + Vector((0, -D / 2 - .0004, cz))


# ---------------------------------------------------------------- counts
def token_mat():
    return principled("token_clay", PAL["token"], .8, spec=.35, tone=.03, tscale=60.0, bump=.10, bscale=140.0, per_object=.05)


def token(name, loc, mat):
    """Clay disc the size of a coin."""
    return lathe(name, [(0, 0), (.0125, 0), (.0131, .0008), (.0132, .0024), (.0127, .0042), (.0118, .0047), (0, .0049)], mat, loc, seg=28)


def clasp(name, loc, yaw, st):
    """Steel clasp closed over a disc: a strap over the top and a small plate."""
    r = empty(name, loc, (0, 0, yaw))
    tube(name + ".band", [(-.0145, 0, .0006), (-.0147, 0, .0042), (-.0126, 0, .0064), (.0126, 0, .0064), (.0147, 0, .0042), (.0145, 0, .0006)], .0011, st, r, res=1)
    rbox(name + ".plate", .011, .009, .0016, .0015, .0005, st, (0, 0, .0061), parent=r)
    lathe(name + ".rivet", [(0, 0), (.0016, 0), (.0016, .0005), (.0009, .0009), (0, .001)], st, (0, 0, .0077), parent=r, seg=12)
    return r


# ---------------------------------------------------------------- paper
def index_card(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    """Paper case card (5 x 8 in) with a punched corner; face blank for compositing."""
    return sheet(name, CARD_W, CARD_H, paper("card_paper"), loc, rot, parent, notch=.012)


def slip(name, w, h, loc, rot, parent):
    return sheet(name, w, h, paper("slip_paper"), loc, rot, parent)


def wire(name, p0, p1, parent=None):
    """Taut steel wire with a small eye at each end."""
    st = steel("wire_steel", "#c9ccd1", .22); o = tube(name, [p0, p1], .0022, st, parent, res=1)
    for p in (p0, p1): lathe(name + ".eye", [(0, -.006), (.006, -.004), (.007, 0), (.006, .004), (0, .006)], st, p, parent=parent, seg=12)
    return o
