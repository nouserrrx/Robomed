"""Mise en page PDF des certificats RoBomed (A4 paysage) : logo, titulaire, signature, QR code de vérification."""
import io
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

ASSETS = Path(__file__).resolve().parent / 'assets'
LOGO = ASSETS / 'logo.png'
SIGNATURE = ASSETS / 'signature.png'  # facultatif : signature scannée (PNG transparent)

NAVY = colors.HexColor('#0B2447')
GOLD = colors.HexColor('#B8913A')
GREEN = colors.HexColor('#059669')
GRAY = colors.HexColor('#64748B')
LIGHT = colors.HexColor('#E2E8F0')

ORGANISATION = "RoBomed"
SOUS_TITRE = "ORGANISATION HUMANITAIRE DE JEUNESSE  ·  CANADA — TCHAD"
CONTACT = ("robomedx@gmail.com   ·   Canada : +1 (514) 781-5268   ·   "
           "Tchad : +235 60 90 90 92 / +235 91 59 98 27")
MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
        'août', 'septembre', 'octobre', 'novembre', 'décembre']


def _date_fr(d) -> str:
    return f"{d.day}{'er' if d.day == 1 else ''} {MOIS[d.month - 1]} {d.year}"


def _corps(cert) -> str:
    """Texte de l'attestation, construit uniquement à partir des données figées du certificat."""
    if cert.type == 'benevolat':
        heures = f"<b>{cert.heures} heure{'s' if (cert.heures or 0) > 1 else ''}</b>"
        return (f"a participé en qualité de bénévole à la {escape(cert.details)}, "
                f"et y a accompli {heures} de bénévolat certifiées par la coordination de RoBomed.")
    # Les fonctions s'exercent pour l'association entière (Canada et Tchad), pas pour une branche.
    return (f"exerce la fonction de <b>{escape(cert.fonction)}</b> au sein de l'association RoBomed "
            "et contribue à ses actions humanitaires et éducatives au Canada et au Tchad. "
            "RoBomed lui exprime sa reconnaissance pour son engagement.")


def _qr(c, url: str, x: float, y: float, size: float) -> None:
    widget = QrCodeWidget(url)
    widget.barFillColor = NAVY
    x0, y0, x1, y1 = widget.getBounds()
    drawing = Drawing(size, size, transform=[size / (x1 - x0), 0, 0, size / (y1 - y0), 0, 0])
    drawing.add(widget)
    renderPDF.draw(drawing, c, x, y)


def build_certificate_pdf(cert) -> io.BytesIO:
    buffer = io.BytesIO()
    W, H = landscape(A4)
    c = canvas.Canvas(buffer, pagesize=(W, H))
    c.setTitle(f"Certificat {cert.numero} — {cert.titulaire_nom}")
    c.setAuthor(ORGANISATION)

    # ── Cadre ──
    c.setStrokeColor(NAVY); c.setLineWidth(3)
    c.rect(18, 18, W - 36, H - 36)
    c.setStrokeColor(GOLD); c.setLineWidth(0.8)
    c.rect(27, 27, W - 54, H - 54)
    # Ornements d'angle
    for (x, y, dx, dy) in [(27, 27, 1, 1), (W - 27, 27, -1, 1), (27, H - 27, 1, -1), (W - 27, H - 27, -1, -1)]:
        c.setLineWidth(2)
        c.line(x + dx * 6, y + dy * 6, x + dx * 40, y + dy * 6)
        c.line(x + dx * 6, y + dy * 6, x + dx * 6, y + dy * 40)

    # ── En-tête : logo + organisation ──
    logo = ImageReader(str(LOGO))
    lw, lh = logo.getSize()
    logo_w = 190
    logo_h = logo_w * lh / lw
    c.drawImage(logo, (W - logo_w) / 2, H - 60 - logo_h, width=logo_w, height=logo_h, mask='auto')
    c.setFillColor(GRAY); c.setFont('Helvetica', 8.5)
    c.drawCentredString(W / 2, H - 74 - logo_h, SOUS_TITRE)

    # ── Titre ──
    y_title = H - 132 - logo_h
    c.setFillColor(NAVY); c.setFont('Times-Bold', 26)
    c.drawCentredString(W / 2, y_title, cert.get_type_display().upper())
    c.setStrokeColor(GOLD); c.setLineWidth(1.2)
    c.line(W / 2 - 70, y_title - 12, W / 2 + 70, y_title - 12)

    # ── Titulaire ──
    c.setFillColor(GRAY); c.setFont('Times-Italic', 13)
    c.drawCentredString(W / 2, y_title - 48, "RoBomed atteste par la présente que")
    c.setFillColor(NAVY); c.setFont('Times-Bold', 34)
    c.drawCentredString(W / 2, y_title - 94, cert.titulaire_nom)

    # ── Corps ──
    style = ParagraphStyle('corps', fontName='Times-Roman', fontSize=13, leading=19,
                           alignment=TA_CENTER, textColor=colors.HexColor('#1E293B'))
    style.leading = 21
    p = Paragraph(_corps(cert), style)
    largeur = 560
    _, hauteur = p.wrap(largeur, 120)
    p.drawOn(c, (W - largeur) / 2, y_title - 128 - hauteur)

    # ── Pied : lieu et date (gauche), signature (centre), QR (droite) ──
    base = 92
    c.setFillColor(colors.HexColor('#1E293B')); c.setFont('Times-Roman', 11.5)
    c.drawString(62, base + 30, f"Fait à {cert.lieu_emission}, le {_date_fr(cert.date_emission)}")
    c.setFillColor(GRAY); c.setFont('Helvetica', 8.5)
    c.drawString(62, base + 14, f"Certificat n° {cert.numero}")

    sx = W / 2
    if SIGNATURE.exists():
        sig = ImageReader(str(SIGNATURE)); sw, sh = sig.getSize()
        c.drawImage(sig, sx - 60, base + 22, width=120, height=120 * sh / sw, mask='auto')
    c.setStrokeColor(NAVY); c.setLineWidth(0.8)
    c.line(sx - 95, base + 18, sx + 95, base + 18)
    c.setFillColor(NAVY); c.setFont('Times-Bold', 12)
    c.drawCentredString(sx, base + 4, cert.signataire_nom)
    c.setFillColor(GRAY); c.setFont('Helvetica', 8.5)
    c.drawCentredString(sx, base - 8, cert.signataire_titre)

    qr_size = 74
    qx = W - 62 - qr_size
    _qr(c, cert.url_verification, qx, base - 14, qr_size)
    c.setFillColor(GRAY); c.setFont('Helvetica', 7.5)
    c.drawRightString(qx - 8, base + 42, "Vérifier l'authenticité :")
    c.drawRightString(qx - 8, base + 31, "scannez le QR code ou saisissez")
    c.drawRightString(qx - 8, base + 20, "ce code sur la page « Vérifier » du site")
    c.setFillColor(GREEN); c.setFont('Courier-Bold', 10)
    c.drawRightString(qx - 8, base + 6, cert.code)

    # ── Coordonnées ──
    c.setStrokeColor(LIGHT); c.setLineWidth(0.6)
    c.line(62, 50, W - 62, 50)
    c.setFillColor(GRAY); c.setFont('Helvetica', 7.5)
    c.drawCentredString(W / 2, 38, f"{ORGANISATION}   ·   {CONTACT}")

    # ── Certificat révoqué : filigrane ──
    if cert.revoque:
        c.saveState()
        c.setFillColor(colors.Color(0.86, 0.15, 0.15, alpha=0.18))
        c.setFont('Helvetica-Bold', 110)
        c.translate(W / 2, H / 2); c.rotate(28)
        c.drawCentredString(0, -30, 'RÉVOQUÉ')
        c.restoreState()

    c.showPage()
    c.save()
    buffer.seek(0)
    return buffer
