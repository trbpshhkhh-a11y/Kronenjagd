"""
Schatulle für „Kronen sammeln“ als 3D-Druckteil (STL): eine Box für alles.

Grundfläche wie die bisherige Kartenschatulle (70 × 95 mm), dafür höher:
- untere Lage: 18 mm hohe Stege mit drei Fächern – Würfel, Kronen + Barrikade, Spielfiguren
- darüber: 15 mm Platz für die Karten (63 × 88 mm). Sie liegen auf den Stegen und auf einem
  umlaufenden Absatz, damit sie nicht in die Fächer durchhängen.
- oben: der bereits gedruckte Deckel der Kartenschatulle (unverändert, Datei schatulle_deckel.stl)

Damit der Deckel klemmt, ist der Innenraum oben nur 0,1 mm größer als der Steckrand des Deckels
(vorher 0,3 mm). Die Variante „fester“ hat gar keine Luft – für Drucker, bei denen 0,1 mm noch wackelt.
Unterteil und Deckel drucken ohne Stützmaterial (Deckel liegt schon kopfüber in der Datei).

Benötigt: pip install manifold3d numpy
Aufruf:   python3 druck/schatulle.py [Ausgabeordner]
"""
import struct
import sys

import numpy as np
from manifold3d import CrossSection, Manifold

OUT = sys.argv[1] if len(sys.argv) > 1 else 'druck'

# --- Deckel: exakt wie gedruckt (nicht ändern) ---
WAND = 2.0          # Wandstärke der alten Kartenschatulle
ECKE = 4.0          # Radius der äußeren Ecken
DECKEL = 2.0        # Dicke der Deckelplatte
RAND_H = 5.0        # Höhe des Steckrands am Deckel
RAND_W = 1.6        # Stärke des Steckrands
SPIEL = 0.3         # Luft der alten Kartenschatulle (bestimmt die Größe des Steckrands)
ALT_INNEN = (66.0, 91.0)
AUSSEN = (ALT_INNEN[0] + 2 * WAND, ALT_INNEN[1] + 2 * WAND)  # 70 × 95 mm

# --- neue Schatulle ---
BODEN = 1.6         # Bodenstärke
STEG_H = 18.0       # Höhe der Stege (untere Lage)
KARTEN_H = 15.0     # Platz für die Karten über den Stegen
AUFLAGE = 3.0       # umlaufender Absatz, auf dem die Karten aufliegen
TRENN = 1.6         # Stärke der Stege
OBEN_TIEFE = 26.0   # Tiefe der oberen Fächerreihe (Würfel | Kronen + Barrikade)
WUERFEL_B = 21.0    # Breite des Würfelfachs
MULDE_R = 17.0      # Griffmulden an den langen Seiten (zum Herausnehmen der Karten)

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



def steckrand_aussen():
    """Außenmaß und Eckradius des Steckrands am (schon gedruckten) Deckel"""
    w, h = ALT_INNEN[0] - 2 * SPIEL, ALT_INNEN[1] - 2 * SPIEL
    return w, h, ECKE - WAND - SPIEL


def schatulle(luft: float) -> Manifold:
    """Unterteil; `luft` = Spiel je Seite zwischen Steckrand des Deckels und Innenwand."""
    rw, rh, rr = steckrand_aussen()
    iw, ih, ir = rw + 2 * luft, rh + 2 * luft, rr + luft
    hoehe = BODEN + STEG_H + KARTEN_H + RAND_H
    box = Manifold.extrude(abgerundet(*AUSSEN, ECKE), hoehe)
    # obere Lage (Karten + Steckrand des Deckels)
    box = box - Manifold.extrude(abgerundet(iw, ih, ir), KARTEN_H + RAND_H + 1).translate((0, 0, BODEN + STEG_H))
    # untere Lage: etwas schmaler (Absatz, auf dem die Karten aufliegen)
    uw, uh = iw - 2 * AUFLAGE, ih - 2 * AUFLAGE
    box = box - Manifold.extrude(abgerundet(uw, uh, 1.5), STEG_H + 0.02).translate((0, 0, BODEN))
    # Stege: Querwand, darüber zwei Fächer (Würfel | Kronen + Barrikade), darunter die Spielfiguren
    y_quer = uh / 2 - OBEN_TIEFE - TRENN
    quer = Manifold.cube((uw + 1, TRENN, STEG_H)).translate((-uw / 2 - 0.5, y_quer, BODEN - 0.01))
    x_laengs = -uw / 2 + WUERFEL_B
    laengs = Manifold.cube((TRENN, OBEN_TIEFE + 1, STEG_H)).translate((x_laengs, y_quer + TRENN - 0.5, BODEN - 0.01))
    box = box + quer + laengs
    # Griffmulden in den langen Seiten (nur in der Kartenlage)
    mulde = Manifold.cylinder(AUSSEN[0] + 20, MULDE_R, MULDE_R, 72, True).rotate((0, 90, 0)).translate((0, 0, hoehe))
    return box - mulde


def faecher():
    """Innenmaße der Fächer (für die Beschreibung)"""
    rw, rh, _ = steckrand_aussen()
    uw, uh = rw + 0.2 - 2 * AUFLAGE, rh + 0.2 - 2 * AUFLAGE
    return {
        'Würfel': (WUERFEL_B, OBEN_TIEFE),
        'Kronen + Barrikade': (uw - WUERFEL_B - TRENN, OBEN_TIEFE),
        'Spielfiguren': (uw, uh - OBEN_TIEFE - TRENN),
    }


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
        'schatulle_unterteil': schatulle(0.1),
        'schatulle_unterteil_fester': schatulle(0.0),
        'schatulle_deckel': deckel(*ALT_INNEN),
    }
    for name, m in teile.items():
        assert m.status().name == 'NoError', (name, m.status())
        bb = m.bounding_box()
        m = m.translate((0, 0, -bb[2]))
        stl_schreiben(m, f'{OUT}/{name}.stl', f'Kronen sammeln - {name}')
        print(f'{name}.stl: {bb[3]-bb[0]:.1f} × {bb[4]-bb[1]:.1f} × {bb[5]-bb[2]:.1f} mm, {m.num_tri()} Dreiecke, '
              f'Volumen {m.volume() / 1000:.1f} cm³, Genus {m.genus()}')
    for k, (w, h) in faecher().items():
        print(f'Fach {k}: {w:.1f} × {h:.1f} mm, {STEG_H:.0f} mm tief')
