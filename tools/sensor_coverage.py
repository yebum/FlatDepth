"""Flat Depth - depth camera placement study. Same visibility model as the drive DAT in TouchDesigner.

Booth metres: front wall z=0, left wall x=-1.95, right wall x=+1.95, floor y=0, entrance z=4, ceiling 3.0.
A head counts as seen when it is inside the field of view and inside the depth range.
"""
import math

HW, DD = 1.95, 4.0


def to_cam(p, pos, yaw, pitch):
    x, y, z = p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]
    cy, sy, cp, sp = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
    x1, z1 = x * cy - z * sy, x * sy + z * cy
    return x1, y * cp - z1 * sp, y * sp + z1 * cp


def seen(p, c):
    x, y, z = to_cam(p, c['pos'], c['yaw'], c['pitch'])
    if z <= 0.01:
        return False
    r = math.sqrt(x * x + y * y + z * z)
    return (c['near'] <= r <= c['far'] and abs(x) <= z * math.tan(math.radians(c['fovh'] / 2))
            and abs(y) <= z * math.tan(math.radians(c['fovv'] / 2)))


CANDS = [
    ('A 천장 중앙 하향, 넓은 시야(binning)', dict(pos=(0, 2.90, 2.0), yaw=180, pitch=-90, fovh=120, fovv=120, near=0.25, far=2.88)),
    ('B 천장 입구 쪽 0.6 m, 12도 기울임, 넓은 시야(binning)', dict(pos=(0, 2.90, 2.6), yaw=180, pitch=-78, fovh=120, fovv=120, near=0.25, far=2.88)),
    ('C 입구 위 정면형, 좁은 시야(binning)', dict(pos=(0, 2.85, 4.0), yaw=180, pitch=-35, fovh=75, fovv=65, near=0.5, far=5.46)),
    ('D 입구 위 정면형, 좁은 시야', dict(pos=(0, 2.85, 4.0), yaw=180, pitch=-35, fovh=75, fovv=65, near=0.5, far=3.86)),
]
HEADS = [('어른 머리 1.70 m', 1.70), ('아이 머리 1.10 m', 1.10)]


def grid():
    pts = []
    x = -HW + 0.15
    while x <= HW - 0.149:
        z = 0.15
        while z <= DD - 0.149:
            pts.append((round(x, 2), round(z, 2)))
            z += 0.1
        x += 0.1
    return pts


def main():
    pts = grid()
    wall = [p for p in pts if p[1] < 0.6 or abs(p[0]) > HW - 0.6]      # within reach of a wall
    print('| 배치 | 머리 높이 | 전체 바닥 | 벽에서 0.6 m 안 | 가장 먼 머리까지 |')
    print('|---|---|---|---|---|')
    for name, c in CANDS:
        for hn, h in HEADS:
            a = sum(seen((x, h, z), c) for x, z in pts) / len(pts) * 100
            w = sum(seen((x, h, z), c) for x, z in wall) / len(wall) * 100
            far = max(math.dist(c['pos'], (x, h, z)) for x, z in pts)
            print('| %s | %s | %.0f %% | %.0f %% | %.2f m |' % (name, hn, a, w, far))
    # where does candidate A lose an adult head?
    c = CANDS[0][1]
    miss = [(x, z) for x, z in pts if not seen((x, 1.70, z), c)]
    if miss:
        print('\nA에서 어른 머리를 놓치는 곳: %d곳, 예 %s' % (len(miss), miss[:6]))


if __name__ == '__main__':
    main()
