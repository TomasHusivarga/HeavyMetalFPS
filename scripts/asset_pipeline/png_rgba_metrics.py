from __future__ import annotations

import struct
import zlib
from pathlib import Path


def png_metrics(path: Path, cell_size: int, columns: int, rows: int, padding: int) -> dict:
    content = Path(path).read_bytes()
    if content[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a PNG: {path}")
    offset = 8
    image_data = bytearray()
    width = height = bit_depth = color_type = None
    palette = b""
    transparency = b""
    ended = False
    while offset < len(content):
        if offset + 12 > len(content):
            raise ValueError(f"Truncated PNG chunk in {path}")
        length = struct.unpack_from(">I", content, offset)[0]
        chunk_type = content[offset + 4 : offset + 8]
        end = offset + 8 + length
        if end + 4 > len(content):
            raise ValueError(f"Truncated PNG chunk in {path}")
        chunk_data = content[offset + 8 : end]
        expected_crc = struct.unpack_from(">I", content, end)[0]
        actual_crc = zlib.crc32(chunk_type + chunk_data) & 0xFFFFFFFF
        if expected_crc != actual_crc:
            raise ValueError(f"Corrupt PNG chunk in {path}")
        if chunk_type == b"IHDR":
            if width is not None or len(chunk_data) != 13:
                raise ValueError(f"Invalid PNG header in {path}")
            width, height, bit_depth, color_type, compression, filtering, interlace = struct.unpack(
                ">IIBBBBB", chunk_data
            )
            if compression or filtering or interlace or bit_depth != 8 or color_type not in (2, 3, 6):
                raise ValueError(f"Expected a non-interlaced 8-bit RGB, indexed, or RGBA PNG: {path}")
        elif chunk_type == b"PLTE":
            palette = chunk_data
        elif chunk_type == b"tRNS":
            transparency = chunk_data
        elif chunk_type == b"IDAT":
            image_data.extend(chunk_data)
        elif chunk_type == b"IEND":
            ended = True
            break
        offset = end + 4
    if width is None or height is None or not ended or not image_data:
        raise ValueError(f"PNG is missing required chunks: {path}")
    if color_type == 3 and (not palette or len(palette) % 3 != 0):
        raise ValueError(f"Indexed PNG has an invalid palette: {path}")
    if color_type == 3 and len(transparency) > len(palette) // 3:
        raise ValueError(f"Indexed PNG has an invalid transparency table: {path}")
    rgb_transparency_key = None
    if color_type == 2:
        if len(transparency) not in (0, 6):
            raise ValueError(f"RGB PNG has an invalid transparency key: {path}")
        if transparency:
            rgb_transparency_key = struct.unpack(">HHH", transparency)
    if width != cell_size * columns or height != cell_size * rows:
        raise ValueError(f"Unexpected atlas dimensions {width}x{height}: {path}")

    bytes_per_pixel = {2: 3, 3: 1, 6: 4}[color_type]
    stride = width * bytes_per_pixel
    decoded = zlib.decompress(image_data)
    if len(decoded) != height * (stride + 1):
        raise ValueError(f"Unexpected PNG image data length in {path}")
    previous = bytearray(stride)
    row_offset = 0
    counts = [0] * (columns * rows)
    transparent = semi_transparent = opaque = gutter_nontransparent = gutter_cutoff_pixels = 0
    for y in range(height):
        filter_kind = decoded[row_offset]
        row_offset += 1
        current = bytearray(decoded[row_offset : row_offset + stride])
        row_offset += stride
        for index in range(stride):
            left = current[index - bytes_per_pixel] if index >= bytes_per_pixel else 0
            above = previous[index]
            upper_left = previous[index - bytes_per_pixel] if index >= bytes_per_pixel else 0
            if filter_kind == 1:
                predictor = left
            elif filter_kind == 2:
                predictor = above
            elif filter_kind == 3:
                predictor = (left + above) // 2
            elif filter_kind == 4:
                predictor = paeth_predictor(left, above, upper_left)
            elif filter_kind == 0:
                predictor = 0
            else:
                raise ValueError(f"Unsupported PNG row filter {filter_kind}: {path}")
            current[index] = (current[index] + predictor) & 0xFF

        for x in range(width):
            pixel_offset = x * bytes_per_pixel
            if color_type == 6:
                alpha = current[pixel_offset + 3]
            elif color_type == 3:
                palette_index = current[pixel_offset]
                if palette_index >= len(palette) // 3:
                    raise ValueError(f"Indexed PNG refers outside its palette: {path}")
                alpha = transparency[palette_index] if palette_index < len(transparency) else 255
            else:
                alpha = 255
                if rgb_transparency_key is not None and tuple(
                    current[pixel_offset : pixel_offset + 3]
                ) == rgb_transparency_key:
                    alpha = 0
            if alpha == 0:
                transparent += 1
                continue
            if alpha == 255:
                opaque += 1
            else:
                semi_transparent += 1
            column = x // cell_size
            row = y // cell_size
            counts[row * columns + column] += 1
            local_x = x % cell_size
            local_y = y % cell_size
            in_gutter = (
                local_x < padding
                or local_x >= cell_size - padding
                or local_y < padding
                or local_y >= cell_size - padding
            )
            if in_gutter:
                gutter_nontransparent += 1
                if alpha >= 128:
                    gutter_cutoff_pixels += 1
        previous = current
    return {
        "width": width,
        "height": height,
        "bit_depth": bit_depth,
        "color_type": color_type,
        "transparent_pixel_count": transparent,
        "semi_transparent_pixel_count": semi_transparent,
        "opaque_pixel_count": opaque,
        "nontransparent_pixels_by_cell": counts,
        "gutter_nontransparent_pixel_count": gutter_nontransparent,
        "gutter_alpha_cutoff_pixel_count": gutter_cutoff_pixels,
    }


def paeth_predictor(left: int, above: int, upper_left: int) -> int:
    estimate = left + above - upper_left
    left_distance = abs(estimate - left)
    above_distance = abs(estimate - above)
    diagonal_distance = abs(estimate - upper_left)
    if left_distance <= above_distance and left_distance <= diagonal_distance:
        return left
    if above_distance <= diagonal_distance:
        return above
    return upper_left
