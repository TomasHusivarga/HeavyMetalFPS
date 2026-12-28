from mathutils import Euler, Quaternion


def standby(scene, rig):
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 128
    beats = [
        (0, 0, 0, 0, 0, 0),
        (1, -0.035, -0.19, 0.187, -0.117, 0.032),
        (18, -0.019, -0.24, 0.162, -0.145, 0.051),
        (28, 0.012, -0.28, 0.215, -0.06, 0.058),
        (38, 0.165, -0.36, 0.14, -0.98, 0.019),
        (46, 0.207, -0.431, 0.184, -1.486, -0.022),
        (52, 0.188, -0.46, 0.192, -1.422, -0.012),
        (63, 0.198, -0.38, 0.211, -1.469, 0.008),
        (70, 0.223, 0.042, 0.055, -1.421, 0.019),
        (76, 0.229, 0.103, 0.081, -1.365, 0.012),
        (91, 0.19, 0.022, 0.067, -0.498, 0.024),
        (99, 0.112, -0.034, 0.123, -0.093, 0.038),
        (108, 0.083, -0.022, 0.114, -0.202, 0.021),
        (128, 0.062, -0.026, 0.084, -0.156, 0.036),
    ]
    for frame, twist, look, pitch, reach, lean in beats:
        world = {}

        def key(name, x, y, z, frame=frame, world=world):
            bone = rig.pose.bones[name]
            rest = bone.bone.matrix_local.to_quaternion()
            parent = world.get(bone.parent.name, Quaternion())
            delta = Euler((x, y, z)).to_quaternion()
            world[name] = delta
            local = rest.inverted() @ parent.inverted() @ delta @ rest
            if local.dot(bone.rotation_quaternion) < 0:
                local.negate()
            bone.rotation_quaternion = local
            bone.keyframe_insert(
                data_path="rotation_quaternion", frame=frame, group=name
            )

        held = -reach / 1.49
        active = int(frame != 0)
        key("Chest", lean, -twist * 0.29, twist)
        key("Mask", pitch, look * 0.12, look)
        key("UpperR", reach * 0.27, 0.077 * active, twist)
        key("ForearmR", reach, -0.05 * held, 0.385 * held)
        key("HandR", reach * 0.94, 0.032 * held, 0.287 * held)
        key("UpperL", 0.097 * active + 0.133 * held, -0.084 * active, twist)
        key("ForearmL", -0.196 * active + 0.127 * held, -0.025 * active, twist * 0.71)
        key("Rag", -0.059 * held, -0.116 * twist, twist * 0.37)
    rig.animation_data.action.name = "Standby - Soundcheck"
    scene.frame_set(0)
