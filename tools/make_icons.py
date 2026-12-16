# アプリアイコン・PWA アイコンを作る。使い方：python3 tools/make_icons.py .（pip install cairosvg が必要）
import cairosvg, sys, os
out = sys.argv[1]
BELL = "M -44 -74 Q -50 -78 -50 -70 L -54 40 Q -56 66 -66 74 Q -68 80 -60 80 L 60 80 Q 68 80 66 74 Q 56 66 54 40 L 50 -70 Q 50 -78 44 -74 Q 0 -86 -44 -74 Z"
def bell(fill='#5fa596', ink='#3a2a1e', face=True, mono=False):
    f = '#000' if mono else fill
    s = '#000' if mono else ink
    parts = [
      f'<path d="M -16 -78 Q -16 -96 0 -96 Q 16 -96 16 -78" fill="none" stroke="{s}" stroke-width="10" stroke-linecap="round"/>',
      f'<path d="{BELL}" fill="{f}" stroke="{s}" stroke-width="5" stroke-linejoin="round"/>',
    ]
    if not mono:
      parts += [
      '<path d="M -40 -50 Q -46 0 -40 40" fill="none" stroke="#8fd0bf" stroke-width="8" stroke-linecap="round" opacity="0.7"/>',
      '<line x1="-52" y1="-34" x2="52" y2="-34" stroke="#3f7a6c" stroke-width="3"/>',
      '<line x1="-56" y1="44" x2="56" y2="44" stroke="#3f7a6c" stroke-width="3"/>',
      ''.join(f'<circle cx="{x}" cy="-52" r="3.6" fill="#3f7a6c"/>' for x in (-30,-15,0,15,30)),
      '<ellipse cx="-28" cy="18" rx="9" ry="5" fill="#ff9d9d"/><ellipse cx="28" cy="18" rx="9" ry="5" fill="#ff9d9d"/>',
      '<ellipse cx="-19" cy="4" rx="4.5" ry="6" fill="#3a2a1e"/><ellipse cx="19" cy="4" rx="4.5" ry="6" fill="#3a2a1e"/>',
      '<path d="M -7 17 Q 0 25 7 17" fill="none" stroke="#3a2a1e" stroke-width="3" stroke-linecap="round"/>',
      ]
    return ''.join(parts)
def svg(size, body, bg=None):
    b = f'<rect width="{size}" height="{size}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">{b}{body}</svg>'
def full(size, scale, bg=True, rounded=False):
    s = size
    sky = f'<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1f45"/><stop offset="1" stop-color="#47407e"/></linearGradient></defs><rect width="{s}" height="{s}" fill="url(#g)"/>' if bg else ''
    rays = ''.join(f'<circle cx="{s/2}" cy="{s*0.52}" r="{s*r}" fill="none" stroke="#ffe08a" stroke-width="{s*0.012}" opacity="{o}"/>' for r,o in ((0.36,0.5),(0.43,0.25)))
    moon = f'<circle cx="{s*0.5}" cy="{s*0.52}" r="{s*0.3}" fill="#e2473b"/>'
    g = f'<g transform="translate({s/2} {s*0.54}) scale({s*scale/200})">{bell()}</g>'
    return svg(s, sky + (moon + rays if bg else '') + g)
def png(name, svgtext, size):
    cairosvg.svg2png(bytestring=svgtext.encode(), write_to=os.path.join(out, name), output_width=size, output_height=size)
os.makedirs(os.path.join(out,'public/icons'), exist_ok=True)
png('assets/icon.png', full(1024, 0.66), 1024)
png('assets/splash-icon.png', svg(1024, f'<g transform="translate(512 540) scale(4.2)">{bell()}</g>'), 1024)
png('assets/favicon.png', full(196, 0.8), 48)
# Android adaptive：前景は中央66%に収める
png('assets/android-icon-foreground.png', svg(1024, f'<circle cx="512" cy="530" r="250" fill="#e2473b"/><g transform="translate(512 540) scale(2.5)">{bell()}</g>'), 1024)
png('assets/android-icon-background.png', svg(1024, '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1f45"/><stop offset="1" stop-color="#47407e"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/>'), 1024)
png('assets/android-icon-monochrome.png', svg(1024, f'<g transform="translate(512 540) scale(2.5)">{bell(mono=True)}</g>'), 1024)
png('public/icons/icon-192.png', full(512, 0.66), 192)
png('public/icons/icon-512.png', full(512, 0.66), 512)
png('public/icons/icon-maskable-512.png', full(512, 0.52), 512)
png('public/icons/apple-touch-icon.png', full(512, 0.66), 180)
print('ok')
