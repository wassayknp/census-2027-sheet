#!/usr/bin/env python3
"""Draw the app icons without any third-party library (zlib is Python's own)."""
import zlib, struct, os

NAVY = (0x12, 0x22, 0x4A)
WHITE = (0xFF, 0xFF, 0xFF)

# 5x7 pixel digits
DIGITS = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
}
TEXT = "2027"


def make(size, maskable):
    plate = int(size * (0.74 if not maskable else 0.72))
    plate_x = (size - plate) // 2
    plate_y = plate_x

    # digits use 1 cell gap between them: 4*5 + 3 = 23 cells across
    cell = max(1, plate // 23)
    grid_w = 23 * cell
    grid_h = 7 * cell
    ox = plate_x + (plate - grid_w) // 2
    oy = plate_y + (plate - grid_h) // 2

    plate_r = int(plate * 0.07)

    def in_round_rect(px, py, x, y, w, h, r):
        if px < x + r and py < y + r:
            return (px - (x + r)) ** 2 + (py - (y + r)) ** 2 <= r * r
        if px > x + w - r and py < y + r:
            return (px - (x + w - r)) ** 2 + (py - (y + r)) ** 2 <= r * r
        if px < x + r and py > y + h - r:
            return (px - (x + r)) ** 2 + (py - (y + h - r)) ** 2 <= r * r
        if px > x + w - r and py > y + h - r:
            return (px - (x + w - r)) ** 2 + (py - (y + h - r)) ** 2 <= r * r
        return True

    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            colour = NAVY + (255,)
            if in_round_rect(x, y, plate_x, plate_y, plate - 1, plate - 1, plate_r):
                colour = WHITE + (255,)
                dx, dy = x - ox, y - oy
                if 0 <= dx < grid_w and 0 <= dy < grid_h:
                    col = dx // cell
                    digit = col // 5
                    within = col % 5
                    rowc = dy // cell
                    if digit < len(TEXT) and within < 5 and 0 <= rowc < 7:
                        if TEXT[digit] in DIGITS and DIGITS[TEXT[digit]][rowc][within] == "1":
                            colour = NAVY + (255,)
            row += bytes(colour)
        rows.append(b"\x00" + bytes(row))
    return b"".join(rows)


def png(size, path, maskable=False):
    raw = make(size, maskable)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(
            ">I", zlib.crc32(kind + data) & 0xFFFFFFFF
        )

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", ihdr))
        f.write(chunk(b"IDAT", zlib.compress(raw, 9)))
        f.write(chunk(b"IEND", b""))


os.makedirs("icons", exist_ok=True)
png(192, "icons/icon-192.png")
png(512, "icons/icon-512.png")
png(512, "icons/icon-maskable-512.png", maskable=True)
print("icons written")
