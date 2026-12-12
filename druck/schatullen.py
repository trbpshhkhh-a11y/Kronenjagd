"""
Schatullen für „Kronen sammeln“ als 3D-Druckteile (STL), jeweils Unterteil + Steckdeckel:

1. Kartenschatulle – für die Ereigniskarten (Blankokarten 63 × 88 mm), mit Griffmulden an den Seiten.
   Innen 66 × 91 mm, 25 mm hoch: Platz für die 27 Karten, auch in Kartenhüllen, und mehr.
2. Figurenschatulle – drei Fächer: ein großes für die Spielfiguren, zwei kleinere für Krone,
   Würfel, Barrikade usw. Innen 120 × 80 mm, 32 mm hoch.

Die Deckel haben innen einen umlaufenden Rand, der in das Unterteil gesteckt wird, und oben eine
eingravierte Krone. Alle Teile liegen in der STL schon richtig zum Drucken (Deckel mit der Oberseite
nach unten) und brauchen kein Stützmaterial.

Benötigt: pip install manifold3d numpy
Aufruf:   python3 druck/schatullen.py [Ausgabeordner]
"""
import struct
import sys

import numpy as np
from manifold3d import CrossSection, Manifold

OUT = sys.argv[1] if len(sys.argv) > 1 else 'druck'

WAND = 2.0          # Wandstärke
BODEN = 1.6         # Bodenstärke
ECKE = 4.0          # Radius der äußeren Ecken
DECKEL = 2.0        # Dicke der Deckelplatte
RAND_H = 5.0        # Höhe des Steckrands am Deckel
RAND_W = 1.6        # Stärke des Steckrands
SPIEL = 0.3         # Luft zwischen Steckrand und Innenwand (je Seite)
TRENN = 1.6         # Stärke der Trennwände


def abgerundet(w: float, h: float, r: float) -> CrossSection:
    """Rechteck w × h (mittig) mit runden Ecken (Radius r)."""
    r = max(0.01, min(r, w / 2 - 0.01, h / 2 - 0.01))
    return CrossSection.square((w - 2 * r, h - 2 * r), center=True).offset(r, circular_segments=48)


def unterteil(iw: float, ih: float, tiefe: float) -> Manifold:
    """Offene Schale: innen iw × ih, Innentiefe `tiefe`."""
    aw, ah, hoehe = iw + 2 * WAND, ih + 2 * WAND, tiefe + BODEN
    aussen = Manifold.extrude(abgerundet(aw, ah, ECKE), hoehe)
    innen = Manifold.extrude(abgerundet(iw, ih, ECKE - WAND), tiefe + 1).translate((0, 0, BODEN))
    return aussen - innen


def krone_gravur(breite: float) -> Manifold:
    """Kronen-Umriss (Linie) + drei Edelsteine, als Körper zum Abziehen (Gravur 0,8 mm tief)."""
    # Umriss wie auf den Karten (SVG-Koordinaten 0..100, y nach unten)
    pts = [(8, 74), (8, 62), (4, 18), (28, 40), (50, 8), (72, 40), (96, 18), (92, 62), (92, 74)]
    s = breite / 92.0
    # gespiegelt, weil der Deckel kopfüber gedruckt wird – umgedreht steht die Krone richtig
    poly = [((x - 50) * s, (y - 41) * s) for x, y in pts]
    # Umlaufsinn gegen den Uhrzeigersinn, sonst gilt die Fläche als Loch
    form = CrossSection([poly])
    if form.area() <= 0:
        form = CrossSection([poly[::-1]])
    linie = form - form.offset(-1.4, circular_segments=24)
    band = CrossSection.square((84 * s, 1.4), center=True).translate((0, (62 - 41) * s))
    steine = [CrossSection.circle(r * s, 32).translate(((x - 50) * s, (y - 41) * s)) for x, y, r in [(50, 44, 6), (28, 50, 4.5), (72, 50, 4.5)]]
    gesamt = linie + band
    for st in steine:
        gesamt = gesamt + st
    return Manifold.extrude(gesamt, 0.8)


def deckel(iw: float, ih: float) -> Manifold:
    """Deckel zum Unterteil mit Innenmaß iw × ih. Liegt zum Drucken mit der Oberseite unten (z = 0)."""
    aw, ah = iw + 2 * WAND, ih + 2 * WAND
    platte = Manifold.extrude(abgerundet(aw, ah, ECKE), DECKEL)
    rw, rh = iw - 2 * SPIEL, ih - 2 * SPIEL
    ring = abgerundet(rw, rh, ECKE - WAND - SPIEL) - abgerundet(rw - 2 * RAND_W, rh - 2 * RAND_W, max(0.5, ECKE - WAND - SPIEL - RAND_W))
    rand = Manifold.extrude(ring, RAND_H).translate((0, 0, DECKEL))
    # Krone auf der Oberseite (beim Drucken unten) – symmetrisch, daher nicht spiegeln
    gravur = krone_gravur(min(aw, ah) * 0.5)
    return (platte + rand) - gravur.translate((0, 0, -0.01))


def kartenschatulle():
    iw, ih, tiefe = 66.0, 91.0, 25.0
    box = unterteil(iw, ih, tiefe)
    hoehe = tiefe + BODEN
    # Griffmulden in den beiden langen Seiten (halbrund von oben)
    mulde = Manifold.cylinder(iw + 4 * WAND + 10, 14, 14, 64, True).rotate((0, 90, 0)).translate((0, 0, hoehe))
    box = box - mulde
    return box, deckel(iw, ih)


def figurenschatulle():
    iw, ih, tiefe = 120.0, 80.0, 32.0
    box = unterteil(iw, ih, tiefe)
    # Trennwände: ein großes Fach (links) und zwei kleine (rechts), niedriger als der Deckelrand
    th = tiefe - RAND_H - 1.0
    x_trenn = -iw / 2 + 74
    laengs = Manifold.cube((TRENN, ih, th)).translate((x_trenn, -ih / 2, BODEN - 0.01))
    quer = Manifold.cube((iw / 2 - x_trenn, TRENN, th)).translate((x_trenn, -TRENN / 2, BODEN - 0.01))
    box = box + laengs + quer
    return box, deckel(iw, ih)


def stl_schreiben(m: Manifold, pfad: str, titel: str):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties)[:, :3]
    t = np.asarray(mesh.tri_verts)
    with open(pfad, 'wb') as f:
        f.write(titel.encode('ascii', 'replace')[:80].ljust(80, b' '))
        f.write(struct.pack('<I', len(t)))
        for a, b, c in t:
            p0, p1, p2 = v[a], v[b], v[c]
            n = np.cross(p1 - p0, p2 - p0)
            ln = np.linalg.norm(n)
            n = n / ln if ln > 0 else n
            f.write(struct.pack('<12fH', *n, *p0, *p1, *p2, 0))


if __name__ == '__main__':
    teile = {
        'kartenschatulle_unterteil': None, 'kartenschatulle_deckel': None,
        'figurenschatulle_unterteil': None, 'figurenschatulle_deckel': None,
    }
    teile['kartenschatulle_unterteil'], teile['kartenschatulle_deckel'] = kartenschatulle()
    teile['figurenschatulle_unterteil'], teile['figurenschatulle_deckel'] = figurenschatulle()
    for name, m in teile.items():
        assert m.status().name == 'NoError', (name, m.status())
        bb = m.bounding_box()
        # flach auf z = 0 legen
        m = m.translate((0, 0, -bb[2]))
        stl_schreiben(m, f'{OUT}/{name}.stl', f'Kronen sammeln - {name}')
        print(f'{name}.stl: {bb[3]-bb[0]:.1f} × {bb[4]-bb[1]:.1f} × {bb[5]-bb[2]:.1f} mm, {m.num_tri()} Dreiecke, '
              f'Volumen {m.volume() / 1000:.1f} cm³, Genus {m.genus()}')
