"""Kumbuka cut 3 - core helpers for the clay-and-steel set. 1 Blender unit = 1 m. Blender 5.0, Cycles, run headless by
film/tools/run_blender.py (blender -b --factory-startup -P <shot> -P film/tools/render_frames.py).

Geometry : rbox() rounded box, lathe(), tube(), sheet() flat paper/screen with tracked corners, ring_plate()
Shading  : clay(), steel(), paper(), stone(), wood(), plastic(), glow(), screen_mat(), thread_mat()
Light    : area(), point(), world()
Camera   : camera(), aim(), bake_cam(), bake(), ease(), seg()
Tracking : track(label, object name | [x, y, z]); commit() writes scene["track"] for render_frames.py, which turns it into
           <scene>-track.json = {frame: {label: [x_px, y_px, depth_m]}} in 1920x1080 space (y down).
Everything is deterministic: all randomness goes through rng(seed)."""
import bpy, math, json, random
from mathutils import Vector, Matrix, Quaternion, Euler

# SPEC.md LOOK. Each colour keeps one job: channel lamps, lavender = memory only, red = BLOCK only (never used in 3D).
PAL = dict(floor="#1a1d23", wall="#23272f", desk="#2a2f38", ink="#e8eaef", muted="#9aa3b2",
           key="#ffd9a8", key_dusk="#ffad66", rim="#9fb7ff",
           sim="#338ced", device="#e76624", care="#00a888", money="#d28e05", memory="#c4b5fd", block="#dc3c3d",
           paper="#e4e6ea", receipt="#eceef0", token="#8a8f99", stone="#66656a", shaft="#4c4c52", plastic="#1d2025")
CHANNELS = ("sim", "device", "care", "money")
EXPOSURE = 0.0          # one knob for the whole film if the first check stills come back dark or hot
C = bpy.context
_track, _mats = {}, {}


def rng(seed): return random.Random(seed)


def lin(h, a=1.0):
    """'#c4b5fd' -> linear RGBA"""
    h = h.lstrip("#"); v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (a,)


def reset(fps=30):
    """Empty scene, Cycles, light-weight path settings, the film's view transform."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _track.clear(); _mats.clear()
    sc = C.scene; sc.render.engine = "CYCLES"; sc.render.fps = fps; sc.frame_start = sc.frame_end = 1
    sc.unit_settings.system = "METRIC"; sc.unit_settings.scale_length = 1.0
    cy = sc.cycles
    cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.transmission_bounces = 0; cy.volume_bounces = 0
    cy.transparent_max_bounces = 4; cy.caustics_reflective = False; cy.caustics_refractive = False
    cy.sample_clamp_direct = 0.0; cy.sample_clamp_indirect = 4.0; cy.blur_glossy = 1.0
    sc.render.use_motion_blur = False
    look(sc)
    return sc


def look(sc, exposure=None):
    """SPEC asks for ACES. Blender 5.0 names vary by build, so try ACES first and fall back to AgX (logged)."""
    v = sc.view_settings; used = None
    for name in ("ACES 2.0", "ACES 1.3", "ACES", "AgX"):
        try:
            v.view_transform = name; used = name; break
        except TypeError:
            continue
    try: v.look = "None"
    except TypeError: pass
    v.exposure = EXPOSURE if exposure is None else exposure; v.gamma = 1.0
    print("KB view transform:", used, "exposure", v.exposure, flush=True)


# ---------------------------------------------------------------- objects
def link(o, parent=None):
    C.scene.collection.objects.link(o)
    if parent is not None: o.parent = parent
    return o


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, size=.05):
    o = bpy.data.objects.new(name, None); o.location = loc; o.rotation_euler = rot; o.empty_display_size = size
    return link(o, parent)


def mesh(name, V, F, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=40):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); me.validate()
    if smooth:
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    if mat is not None: me.materials.append(mat)
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot
    return link(o, parent)


def outline(w, d, r, seg=4):
    """Rounded rectangle, counter-clockwise, centred on the origin."""
    r = max(1e-5, min(r, w / 2 - 1e-5, d / 2 - 1e-5)); p = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); p.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return p


def rbox(name, w, d, h, r=.005, b=.003, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, seg=4, bseg=2):
    """Rounded box w (x) by d (y) by h (z), base on local z=0, corner radius r, edge bevel b on top and bottom."""
    b = max(1e-5, min(b, h / 2 - 1e-5, w / 2 - 1e-4, d / 2 - 1e-4))
    rings = [(b * (1 - math.sin(math.pi / 2 * i / bseg)), b * (1 - math.cos(math.pi / 2 * i / bseg))) for i in range(bseg + 1)]
    rings += [(b * (1 - math.cos(math.pi / 2 * i / bseg)), h - b + b * math.sin(math.pi / 2 * i / bseg)) for i in range(bseg + 1)]
    V, F = [], []; n = 4 * (seg + 1)
    for ins, z in rings: V += [(x, y, z) for x, y in outline(w - 2 * ins, d - 2 * ins, max(r - ins, 1e-4), seg)]
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n; F.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    F.append(tuple(reversed(range(n)))); F.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    return mesh(name, V, F, mat, loc, rot, parent)


def lathe(name, prof, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, seg=48, smooth=40, caps=True):
    """Revolve [(radius, z), ...] around local z. caps=False leaves open ends (the floor's hole for the well)."""
    V, F = [], []; m = len(prof)
    for r, z in prof:
        V += [(max(r, 1e-6) * math.cos(2 * math.pi * i / seg), max(r, 1e-6) * math.sin(2 * math.pi * i / seg), z) for i in range(seg)]
    for k in range(m - 1):
        for i in range(seg):
            j = (i + 1) % seg; F.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    if caps and prof[0][0] > 1e-4: F.append(tuple(reversed(range(seg))))
    if caps and prof[-1][0] > 1e-4: F.append(tuple(range((m - 1) * seg, m * seg)))
    return mesh(name, V, F, mat, loc, rot, parent, smooth)


def tube(name, pts, r, mat=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), res=2, caps=True):
    """Round wire / cord / handle through points (poly spline, so lengths along it are exact)."""
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = res; cu.use_fill_caps = caps
    s = cu.splines.new("POLY"); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (q[0], q[1], q[2], 1)
    s.use_smooth = True
    if mat is not None: cu.materials.append(mat)
    o = bpy.data.objects.new(name, cu); o.location = loc; o.rotation_euler = rot
    return link(o, parent)


def catmull(ctrl, n=12):
    """Dense points through control points (centripetal-free uniform Catmull-Rom; ends repeated)."""
    P = [Vector(p) for p in ctrl]; P = [P[0]] + P + [P[-1]]; out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2]); return out


def cumlen(pts):
    c = [0.0]
    for a, b in zip(pts, pts[1:]): c.append(c[-1] + (Vector(b) - Vector(a)).length)
    return c


def point_at(pts, cum, u):
    """Point at fraction u (0..1) of the polyline's length."""
    L = cum[-1] * min(1, max(0, u))
    for i in range(1, len(cum)):
        if cum[i] >= L:
            t = (L - cum[i - 1]) / max(1e-9, cum[i] - cum[i - 1]); return Vector(pts[i - 1]).lerp(Vector(pts[i]), t)
    return Vector(pts[-1])


def sheet(name, w, h, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, notch=0.0):
    """Flat rectangle in local XY, normal +Z, centred. Local +y = the top of the page as it is read.
    notch > 0 punches the top-right corner (index card). The corners used for compositing are the full rectangle's."""
    if notch > 0:                                    # quarter-circle bite centred on the top-right corner
        pts = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2 - notch)]
        for i in range(1, 6):
            a = math.pi / 2 * i / 6; pts.append((w / 2 - notch * math.sin(a), h / 2 - notch * math.cos(a)))
        pts += [(w / 2 - notch, h / 2), (-w / 2, h / 2)]
    else:
        pts = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    o = mesh(name, [(x, y, 0) for x, y in pts], [tuple(range(len(pts)))], mat, loc, rot, parent, smooth=0)
    o["w"], o["h"] = w, h
    uv = o.data.uv_layers.new(name="UVMap")
    for l in o.data.loops:
        x, y, _ = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (x / w + .5, y / h + .5)
    return o


def ring_plate(name, w, h, hw, hh, hx=0.0, hy=0.0, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, z=0.0008):
    """Thin plate w x h with a rectangular hole hw x hh centred at (hx, hy): a SIM holder card with the SIM punched out."""
    o4 = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    i4 = [(hx - hw / 2, hy - hh / 2), (hx + hw / 2, hy - hh / 2), (hx + hw / 2, hy + hh / 2), (hx - hw / 2, hy + hh / 2)]
    V = [(x, y, z) for x, y in o4] + [(x, y, z) for x, y in i4] + [(x, y, 0) for x, y in o4] + [(x, y, 0) for x, y in i4]
    F = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),                # top face around the hole
         (8, 12, 13, 9), (9, 13, 14, 10), (10, 14, 15, 11), (11, 15, 12, 8)]   # bottom
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
        F.append((a, b, b + 8, a + 8)); F.append((b + 4, a + 4, a + 12, b + 12))
    return mesh(name, V, F, mat, loc, rot, parent, smooth=0)


def local_corners(o):
    w, h = o["w"], o["h"]
    return dict(tl=(-w / 2, h / 2, 0), tr=(w / 2, h / 2, 0), br=(w / 2, -h / 2, 0), bl=(-w / 2, -h / 2, 0), c=(0, 0, 0))


def world_corners(o):
    C.view_layer.update(); M = o.matrix_world
    return {k: M @ Vector(v) for k, v in local_corners(o).items()}


def track_corners(o, prefix, animated=False):
    """Static: fixed world points. Animated: four empties parented to the sheet, so they follow it every frame."""
    if animated:
        for k, v in local_corners(o).items():
            e = empty(f"{prefix}.{k}", v, parent=o, size=.01); track(f"{prefix}.{k}", e.name)
    else:
        for k, v in world_corners(o).items(): track(f"{prefix}.{k}", v)


def track(label, v):
    _track[label] = v if isinstance(v, str) else [round(float(x), 5) for x in v]


def commit():
    C.scene["track"] = json.dumps(_track, sort_keys=True); print("KB track labels:", len(_track), flush=True)


def wpos(o):
    C.view_layer.update(); return o.matrix_world.translation.copy()


# ---------------------------------------------------------------- shading
class N:
    """Tiny node-tree builder."""
    def __init__(s, m):
        m.use_nodes = True; s.t = m.node_tree; s.m = m
        s.b = next((n for n in s.t.nodes if n.type == "BSDF_PRINCIPLED"), None)
        s.out = next(n for n in s.t.nodes if n.type == "OUTPUT_MATERIAL")
    def new(s, typ, **props):
        n = s.t.nodes.new(typ)
        for k, v in props.items(): setattr(n, k, v)
        return n
    def link(s, a, b): s.t.links.new(a, b)
    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.link(v, sock)
        else: sock.default_value = v
    def obj(s): return s.new("ShaderNodeTexCoord").outputs["Object"]
    def pos(s): return s.new("ShaderNodeNewGeometry").outputs["Position"]
    def scale_vec(s, v, k):
        n = s.new("ShaderNodeVectorMath", operation="MULTIPLY"); s.put(n.inputs[0], v); n.inputs[1].default_value = k; return n.outputs[0]
    def noise(s, v, scale, detail=3.0, rough=.55):
        n = s.new("ShaderNodeTexNoise"); s.put(n.inputs["Vector"], v); n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough; return n.outputs["Fac"]
    def maprange(s, x, a, b, lo, hi, smooth=True):
        n = s.new("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP" if smooth else "LINEAR"); n.clamp = True
        s.put(n.inputs[0], x); n.inputs[1].default_value = a; n.inputs[2].default_value = b; n.inputs[3].default_value = lo; n.inputs[4].default_value = hi
        return n.outputs[0]
    def math(s, op, a, b=0.0):
        n = s.new("ShaderNodeMath", operation=op); s.put(n.inputs[0], a); s.put(n.inputs[1], b); return n.outputs[0]
    def mix(s, f, a, b):
        n = s.new("ShaderNodeMix", data_type="RGBA", blend_type="MIX"); n.clamp_factor = True
        s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def bump(s, h, strength, dist=.002):
        n = s.new("ShaderNodeBump"); s.put(n.inputs["Height"], h); n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = dist; return n.outputs["Normal"]
    def rand(s): return s.new("ShaderNodeObjectInfo").outputs["Random"]
    def set(s, **k):
        for name, v in k.items(): s.put(s.b.inputs[name.replace("_", " ")], v)


def _cached(name):
    m = _mats.get(name)
    if m is not None:
        try: m.name; return m
        except ReferenceError: pass
    return None


def principled(name, hexcol, rough=.5, metal=0.0, spec=.5, tone=0.0, tscale=6.0, rvar=.08, bump=0.0, bscale=40.0,
               stretch=None, per_object=0.0, coat=0.0):
    """Principled with a value-noise tone (tone=.03 is SPEC's 3%), a little roughness variation and an optional bump."""
    m = _cached(name)
    if m: return m
    m = bpy.data.materials.new(name); n = N(m); c = lin(hexcol); co = n.obj()
    if stretch: co = n.scale_vec(co, stretch)
    nz = n.noise(co, tscale, 4.0, .6)
    if tone or per_object:
        f = nz
        if per_object: f = n.math("ADD", n.math("MULTIPLY", nz, 1 - per_object), n.math("MULTIPLY", n.rand(), per_object))
        lo = tuple(max(0, x * (1 - tone - per_object)) for x in c[:3]) + (1,); hi = tuple(min(1, x * (1 + tone + per_object)) for x in c[:3]) + (1,)
        n.set(Base_Color=n.mix(n.maprange(f, .3, .7, 0, 1), lo, hi))
    else:
        n.set(Base_Color=c)
    n.set(Roughness=n.maprange(nz, .3, .7, rough * (1 - rvar), min(1, rough * (1 + rvar))), Metallic=metal, Specular_IOR_Level=spec, Coat_Weight=coat)
    if bump:
        n.set(Normal=n.bump(n.noise(co, bscale, 2.0, .5), bump))
    _mats[name] = m; return m


def clay(name, hexcol, rough=.9):            # matte clay: 3% value noise, faint finger texture
    return principled(name, hexcol, rough, spec=.35, tone=.03, tscale=3.0, bump=.06, bscale=18.0)


def steel(name="steel", hexcol="#b8bcc3", rough=.3):     # brushed: noise stretched along local z
    return principled(name, hexcol, rough, metal=1.0, tone=.04, tscale=4.0, rvar=.25, bump=.02, bscale=300.0, stretch=(40, 40, 1))


def paper(name="paper", hexcol=None):
    return principled(name, hexcol or PAL["paper"], .82, spec=.3, tone=.015, tscale=8.0, bump=.04, bscale=900.0)


def stone(name="stone", hexcol=None):
    return principled(name, hexcol or PAL["stone"], .86, spec=.3, tone=.12, tscale=9.0, bump=.35, bscale=28.0, per_object=.10)


def plastic(name, hexcol, rough=.45):
    return principled(name, hexcol, rough, spec=.45, tone=.02, tscale=10.0, bump=.02, bscale=400.0)


def wood(name="farm_wood"):
    """Weathered farm planks, grain along local x: wave bands + fibre noise, grey where it has dried out."""
    m = _cached(name)
    if m: return m
    m = bpy.data.materials.new(name); n = N(m); co = n.obj()
    rnd = n.math("MULTIPLY", n.rand(), 37.0)                           # each plank its own slice of the log
    cmb = n.new("ShaderNodeCombineXYZ"); n.put(cmb.inputs[0], rnd); n.put(cmb.inputs[1], rnd)
    p = n.new("ShaderNodeVectorMath", operation="ADD"); n.put(p.inputs[0], co); n.put(p.inputs[1], cmb.outputs[0])
    wv = n.new("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Y"); n.put(wv.inputs["Vector"], p.outputs[0])
    wv.inputs["Scale"].default_value = 9.0; wv.inputs["Distortion"].default_value = 7.0; wv.inputs["Detail"].default_value = 3.0
    fib = n.noise(n.scale_vec(p.outputs[0], (.6, 30, 30)), 6.0, 5.0, .6)
    dry = n.noise(co, 2.2, 3.0, .5)
    col = n.mix(n.maprange(wv.outputs["Fac"], .15, .85, 0, 1), lin("#5b3e29"), lin("#8b6a4c"))
    col = n.mix(n.maprange(fib, .35, .65, 0, .45), col, lin("#3e2a1d"))
    col = n.mix(n.maprange(dry, .45, .7, 0, .55), col, lin("#8c8378"))
    n.set(Base_Color=col, Roughness=n.maprange(dry, .3, .7, .62, .82), Specular_IOR_Level=.4,
          Normal=n.bump(n.math("ADD", n.math("MULTIPLY", wv.outputs["Fac"], .4), fib), .25, .003))
    _mats[name] = m; return m


def glow(name, hexcol, strength):
    """Visible practical surface (lamp shade inside, bulb, call light). Not sampled as a light: a real light sits beside it.
    Its strength is the node named 'E' (set_glow)."""
    m = bpy.data.materials.new(name); n = N(m)
    e = n.new("ShaderNodeEmission"); e.name = "E"; e.inputs["Color"].default_value = lin(hexcol); e.inputs["Strength"].default_value = strength
    if n.b: n.t.nodes.remove(n.b)
    n.link(e.outputs[0], n.out.inputs[0]); m.cycles.emission_sampling = "NONE"; _mats[name] = m; return m


def set_glow(m, strength): m.node_tree.nodes["E"].inputs["Strength"].default_value = strength


def screen_mat(name="screen", hexcol="#050607", refl=.03):
    """Blank screen for compositing: flat near-black emission with a faint glossy reflection (SPEC: 1%-3%)."""
    m = _cached(name)
    if m: return m
    m = bpy.data.materials.new(name); n = N(m)
    if n.b: n.t.nodes.remove(n.b)
    e = n.new("ShaderNodeEmission"); e.inputs["Color"].default_value = lin(hexcol); e.inputs["Strength"].default_value = 1.0
    g = n.new("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = .12
    mx = n.new("ShaderNodeMixShader"); mx.inputs[0].default_value = refl
    n.link(e.outputs[0], mx.inputs[1]); n.link(g.outputs[0], mx.inputs[2]); n.link(mx.outputs[0], n.out.inputs[0])
    m.cycles.emission_sampling = "NONE"; _mats[name] = m; return m


def thread_mat(name, hexcol, mode="radial", a=.95, b=.55, glowk=.45):
    """A cord in its channel colour that turns lavender (memory) where the threads meet.
    radial: lavender when the world distance from the well axis drops from a to b.  height: lavender when world z drops from a to b.
    plain: never lavender (the attack thread in P5)."""
    m = _cached(name)
    if m: return m
    m = bpy.data.materials.new(name); n = N(m)
    if mode == "plain":
        col = lin(hexcol)
    else:
        sep = n.new("ShaderNodeSeparateXYZ"); n.put(sep.inputs[0], n.pos()); x, y, z = sep.outputs[0], sep.outputs[1], sep.outputs[2]
        if mode == "radial":
            d = n.math("SQRT", n.math("ADD", n.math("MULTIPLY", x, x), n.math("MULTIPLY", y, y)))
        else:
            d = z
        col = n.mix(n.maprange(d, a, b, 0, 1, smooth=False), lin(hexcol), lin(PAL["memory"]))   # linear: safe for a > b
    n.set(Base_Color=col, Roughness=.55, Specular_IOR_Level=.4, Emission_Color=col, Emission_Strength=glowk,
          Normal=n.bump(n.noise(n.scale_vec(n.obj(), (1, 1, 1)), 900.0, 2.0, .5), .15))
    m.cycles.emission_sampling = "NONE"; _mats[name] = m; return m


# ---------------------------------------------------------------- light
def aim(o, loc, target, roll=0.0):
    o.rotation_mode = "QUATERNION"; o.location = loc
    q = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y")
    o.rotation_quaternion = q @ Quaternion((0, 0, 1), math.radians(roll)); return o


def area(name, loc, target, size, power, hexcol, size_y=None, spread=180):
    l = bpy.data.lights.new(name, "AREA"); l.shape = "RECTANGLE"; l.size = size; l.size_y = size_y or size
    l.energy = power; l.color = lin(hexcol)[:3]; l.spread = math.radians(spread)
    o = link(bpy.data.objects.new(name, l)); aim(o, loc, target); o.visible_camera = False; return o


def point(name, loc, power, hexcol, radius=.02, parent=None):
    l = bpy.data.lights.new(name, "POINT"); l.energy = power; l.color = lin(hexcol)[:3]; l.shadow_soft_size = radius
    o = link(bpy.data.objects.new(name, l), parent); o.location = loc; o.visible_camera = False; return o


def world(hexcol="#8e939c", strength=1.6):
    """Soft room fill (SPEC: RoomEnvironment at 0.35 in three.js terms). Background node is named 'BG'."""
    w = bpy.data.worlds.new("room"); C.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.name = "BG"; bg.inputs[0].default_value = lin(hexcol); bg.inputs[1].default_value = strength
    return w


# ---------------------------------------------------------------- camera and motion
def camera(name, loc, target, lens=35, fstop=8.0, focus=None, roll=0.0):
    """f-stop is real: the scene is in metres."""
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.sensor_width = 36; cd.sensor_fit = "HORIZONTAL"
    cd.clip_start = .01; cd.clip_end = 60
    o = link(bpy.data.objects.new(name, cd)); aim(o, loc, target, roll)
    cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.aperture_blades = 0
    cd.dof.focus_distance = focus if isinstance(focus, (int, float)) else (Vector(focus or target) - Vector(loc)).length
    return o


def ease(t, k="sine"):
    t = min(1.0, max(0.0, t))
    if k == "sine": return .5 - .5 * math.cos(math.pi * t)                      # sine.inOut (camera)
    if k == "out3": return 1 - (1 - t) ** 3                                     # power3.out (enter)
    if k == "in2": return t * t                                                 # power2.in (exit, falls)
    if k == "inout2": return 2 * t * t if t < .5 else 1 - (-2 * t + 2) ** 2 / 2  # power2.inOut (move)
    return t


def seg(f, a, b, k="sine"): return ease((f - a) / float(b - a), k)


def bake_cam(cam, fn, a, b):
    """fn(frame) -> dict(loc, target | quat, lens?, focus?). One key per frame: exact and deterministic."""
    prev = None
    for f in range(a, b + 1):
        p = fn(f); loc = Vector(p["loc"])
        if "quat" in p: cam.location = loc; cam.rotation_quaternion = p["quat"]
        else: aim(cam, loc, p["target"], p.get("roll", 0.0))
        q = cam.rotation_quaternion
        if prev is not None and prev.dot(q) < 0: cam.rotation_quaternion = -q
        prev = cam.rotation_quaternion.copy()
        cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f)
        cd = cam.data
        if "lens" in p: cd.lens = p["lens"]; cd.keyframe_insert("lens", frame=f)
        foc = p.get("focus", p.get("target"))
        if foc is not None:
            cd.dof.focus_distance = foc if isinstance(foc, (int, float)) else (Vector(foc) - loc).length
            cd.dof.keyframe_insert("focus_distance", frame=f)


def bake(o, path, fn, a, b):
    """Key a property on every frame from fn(frame): location / rotation_euler / scale or a float such as bevel_factor_end."""
    for f in range(a, b + 1):
        setattr(o, path, fn(f)); o.keyframe_insert(path, frame=f)


def frames(sc, a, b): sc.frame_start, sc.frame_end = a, b
