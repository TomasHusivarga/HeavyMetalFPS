def surface_finish(mat, kind, unit=1.0, tangent=None):
    if kind not in {'muscle', 'metal', 'cloth', 'hide'} or unit <= 0:
        raise ValueError((kind, unit))
    tree = mat.node_tree
    bs = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    wire = tree.links.new
    if tree.nodes.get('Surface finish'):
        raise ValueError('Surface finish already applied')

    def node(kind, x, y):
        obj = tree.nodes.new('ShaderNode' + kind)
        obj.location = (x, y)
        return obj

    def assign(socket, source):
        if isinstance(source, (float, tuple)):
            socket.default_value = source
        else:
            wire(source, socket)

    def mix(a, b, weight, y, operation='MIX'):
        obj = node('MixRGB', 1250, y)
        obj.blend_type = operation
        for socket, source in zip(obj.inputs, (weight, a, b)):
            assign(socket, source)
        return obj.outputs[0]

    def ramp(src, lo, hi, a, b, x, y):
        obj = node('ValToRGB', x, y)
        for e, pos, value in zip(obj.color_ramp.elements, (lo, hi), (a, b)):
            e.position = pos
            e.color = (value, value, value, 1)
        wire(src, obj.inputs[0])
        return obj.outputs[0]

    def read(key):
        socket = bs.inputs[key]
        if socket.is_linked:
            return socket.links[0].from_socket
        value = socket.default_value
        return value if isinstance(value, float) else tuple(value)

    pos = node('TexCoord', -550, -1110)
    pos.name = 'Surface finish'

    def noise(scale, y):
        t = node('TexNoise', -300, y)
        wire(pos.outputs['Object'], t.inputs['Vector'])
        t.inputs['Scale'].default_value = scale / unit
        t.inputs['Detail'].default_value = 5
        t.inputs['Roughness'].default_value = .68
        return t.outputs[0]

    pits = noise(74, -1100)
    patches = noise(10, -1490)
    base = read('Base Color')
    bump = node('Bump', 1530, -1040)
    if bs.inputs['Normal'].is_linked:
        wire(read('Normal'), bump.inputs['Normal'])
    bump.inputs['Distance'].default_value = .012 * unit
    bump.inputs['Strength'].default_value = .48
    height = pits
    if kind == 'muscle':
        bs.inputs['Subsurface Weight'].default_value = .16
        bs.inputs['Subsurface Scale'].default_value = .021 * unit
        bs.inputs['Subsurface Radius'].default_value = (1, .32, .16)
        if tangent:
            axis = node('Attribute', 520, -1810)
            axis.attribute_name = tangent
            wire(axis.outputs['Vector'], bs.inputs['Tangent'])
            bs.inputs['Anisotropic'].default_value = .58
        wet = ramp(patches, .42, .61, .08, .74, 240, -1530)
        wire(wet, bs.inputs['Coat Weight'])
        wire(ramp(patches, .39, .62, .41, .21, 550, -1460), bs.inputs['Roughness'])
        bs.inputs['Coat Roughness'].default_value = .155
        wire(bump.outputs[0], bs.inputs['Coat Normal'])
    elif kind == 'metal':
        ao = node('AmbientOcclusion', 0, -1840)
        ao.samples = 4
        ao.inputs['Distance'].default_value = .09 * unit
        dirt = ramp(ao.outputs['AO'], .35, .97, .96, .04, 260, -1810)
        wear = ramp(patches, .50, .635, .03, .89, 230, -1450)
        mask = mix(dirt, wear, .67, -1670, 'ADD')
        tarnish = mix(base, (.041, .016, .006, 1), mask, -1360)
        tint = mix(tarnish, (.44, .367, .308, 1), ramp(pits, .595, .70, .0, .72, 420, -1050), -900)
        wire(tint, bs.inputs['Base Color'])
        wire(ramp(mask, .08, .9, .93, .17, 1570, -1700), bs.inputs['Metallic'])
        wire(ramp(mask, .08, .92, .275, .71, 1570, -1380), bs.inputs['Roughness'])
        height = ramp(pits, .41, .53, .0, .89, 10, -1100)
        bump.inputs['Strength'].default_value = .64
    else:
        hide = kind == 'hide'
        bs.inputs['Sheen Weight'].default_value = .035 if hide else .036
        bs.inputs['Sheen Roughness'].default_value = .67
        wire(ramp(patches, .39, .64, .29 if hide else .61, .64 if hide else .88, 125, -1550), bs.inputs['Roughness'])
        wire(ramp(pits, .38, .68, .01, .09, 120, -1100), bs.inputs['Coat Weight'])
        tint = ramp(patches, .34, .63, .31, 1, 520, -1320)
        wire(mix(base, tint, .83, -1400, 'MULTIPLY'), bs.inputs['Base Color'])
        if not hide:
            waves = []
            for i, axis in enumerate(('X', 'Z')):
                w = node('TexWave', 220 + i * 320, -2000)
                w.bands_direction = axis
                w.inputs['Scale'].default_value = 90 / unit
                w.inputs['Distortion'].default_value = 2
                wire(pos.outputs['Object'], w.inputs['Vector'])
                waves.append(w.outputs[0])
            height = mix(*waves, .5, -1890)
            bump.inputs['Distance'].default_value = .002 * unit
    wire(height, bump.inputs['Height'])
    wire(bump.outputs[0], bs.inputs['Normal'])
    bs.location = (2010, 130)
    next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL').location = (2360, 130)
