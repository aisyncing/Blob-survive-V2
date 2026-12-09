# Night-look preview for Blob Shooter. Run inside Blender 5.3 (MCP bridge).
# Builds a NEW scene "NightPreview" (never touches other scenes or saves files),
# matching the game camera: fov 34 (vertical), tilt 58 deg, distance 24, looking at the hero.
import bpy, math, json, os

OUT = r"C:\Users\rishab.choksi\Desktop\BLOB GAME\Heroes\waves"
SRC = r"C:\Users\rishab.choksi\Desktop\BLOB GAME\Heroes\gumdrop_v6.blend"

def hex_rgb(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def mat(name, color, emit=None, emit_k=0.0, rough=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*hex_rgb(color), 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*hex_rgb(emit), 1)
        b.inputs["Emission Strength"].default_value = emit_k
    return m

def build():
    if "NightPreview" in bpy.data.scenes:
        bpy.data.scenes.remove(bpy.data.scenes["NightPreview"])
    sc = bpy.data.scenes.new("NightPreview")
    bpy.context.window.scene = sc
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    sc.view_settings.view_transform = "Standard"
    root = sc.collection

    # camera: game framing
    cd = bpy.data.cameras.new("GameCam"); cd.sensor_fit = "VERTICAL"; cd.angle_y = math.radians(34)
    cam = bpy.data.objects.new("GameCam", cd); root.objects.link(cam)
    tilt, dist = math.radians(58), 24
    # Blender: Z up. Game y-up, camera sits at +z (toward viewer) -> Blender -Y.
    cam.location = (0, -math.cos(tilt) * dist, math.sin(tilt) * dist)
    cam.rotation_euler = (math.pi / 2 - tilt, 0, 0)
    sc.camera = cam

    # floor (game ground #27472a)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    fl = bpy.context.object; fl.name = "Floor"; fl.data.materials.append(mat("floor", "#27472a", rough=1))
    for o in list(sc.collection.objects):
        pass

    # Gumdrop: append the "fresh" collection
    with bpy.data.libraries.load(SRC) as (src, dst):
        dst.collections = ["fresh"]
    g = dst.collections[0]; root.children.link(g)

    # blobs: brown furry critters (body #8a4524, tufts #c0703a, eyes)
    eye_m = mat("blob_eye", "#120e0e", emit="#ffcf5a", emit_k=0.0, rough=.3)
    body_m = mat("blob_body", "#8a4524"); tuft_m = mat("blob_tuft", "#c0703a")
    for name, r, d, ang in (("small", .38, 4.0, 200), ("mid", .7, 7.5, 320), ("big", 1.2, 10.0, 60)):
        x, y = d * math.cos(math.radians(ang)), d * math.sin(math.radians(ang))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, r), segments=24, ring_count=16)
        b = bpy.context.object; b.name = "blob_" + name; b.data.materials.append(body_m)
        bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_cone_add(radius1=r * .35, depth=r * .6, location=(x, y, 2 * r + r * .2))
        t = bpy.context.object; t.name = "tuft_" + name; t.data.materials.append(tuft_m)
        # eyes face the hero
        fx, fy = -x / d, -y / d; px, py = -fy, fx
        for s in (-1, 1):
            ex, ey = x + fx * r * .85 + px * s * r * .32, y + fy * r * .85 + py * s * r * .32
            bpy.ops.mesh.primitive_uv_sphere_add(radius=r * .16, location=(ex, ey, r * 1.25))
            e = bpy.context.object; e.name = f"eye_{name}_{s}"; e.data.materials.append(eye_m)

    # lights
    world = bpy.data.worlds.new("NightPreviewWorld"); sc.world = world; world.use_nodes = True
    sun_d = bpy.data.lights.new("Sun", "SUN"); sun = bpy.data.objects.new("Sun", sun_d); root.objects.link(sun)
    sun.rotation_euler = (math.radians(40), math.radians(20), math.radians(30))
    torch_d = bpy.data.lights.new("Torch", "POINT"); torch = bpy.data.objects.new("Torch", torch_d)
    root.objects.link(torch); torch.location = (0, 0, 1.4)
    return sc

def apply(look, mix):
    """mix 0 = day, 1 = night"""
    sc = bpy.data.scenes["NightPreview"]
    lerp = lambda a, b: a + (b - a) * mix
    lerpc = lambda a, b: tuple(lerp(x, y) for x, y in zip(hex_rgb(a), hex_rgb(b)))
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*lerpc(look["day"]["sky"], look["night"]["sky"]), 1)
    bg.inputs["Strength"].default_value = lerp(look["day"]["skyK"], look["night"]["skyK"])
    s = bpy.data.lights["Sun"]; s.color = lerpc(look["day"]["sun"], look["night"]["sun"])
    s.energy = lerp(look["day"]["sunK"], look["night"]["sunK"])
    t = bpy.data.lights["Torch"]; T = look["night"]["torch"]
    t.color = hex_rgb(T["color"]); t.energy = T["watts"] * mix; t.shadow_soft_size = .3
    t.use_custom_distance = True; t.cutoff_distance = T["cutoff"]
    t.use_shadow = False
    e = bpy.data.materials["blob_eye"].node_tree.nodes["Principled BSDF"]
    e.inputs["Emission Color"].default_value = (*hex_rgb(look["night"]["eyes"]["color"]), 1)
    e.inputs["Emission Strength"].default_value = look["night"]["eyes"]["strength"] * mix

def render(name):
    sc = bpy.data.scenes["NightPreview"]
    sc.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True, scene=sc.name)
