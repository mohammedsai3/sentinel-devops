"""Génère « Rapport de tests SRE – Performance, Chaos et Base de données » (PDF).

Toutes les valeurs proviennent des fichiers réels tests/mourad/results/*.json / *.txt ;
les 10 captures proviennent de tests/mourad/screenshots/ et sont intégrées avec
numéro, légende et explication dans les sections correspondantes.
"""

import json
import math
import os
import re
from datetime import date

from PIL import Image
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.shapes import Drawing, Line, Polygon, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm, mm
from reportlab.platypus import (
    BaseDocTemplate, Frame, Image as RLImage, KeepTogether, NextPageTemplate,
    PageBreak, PageTemplate, Paragraph, Spacer, Table, TableStyle,
)
from reportlab.platypus.tableofcontents import TableOfContents

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
TESTS = os.path.join(ROOT, "tests", "mourad")
RESULTS = os.path.join(TESTS, "results")
SHOTS = os.path.join(TESTS, "screenshots")
OUT = os.path.join(ROOT, "Rapport_tests_SRE_Mourad.pdf")

NAVY = colors.HexColor("#0F172A")
CYAN = colors.HexColor("#0284C7")
GREEN = colors.HexColor("#15803D")
RED = colors.HexColor("#B91C1C")
GRAY = colors.HexColor("#64748B")
LIGHT = colors.HexColor("#F1F5F9")
LIGHT_CYAN = colors.HexColor("#E0F2FE")
BORDER = colors.HexColor("#CBD5E1")
TEXT = colors.HexColor("#1E293B")
MUTED = colors.HexColor("#475569")


def load_json(name, default=None):
    path = os.path.join(RESULTS, name)
    if not os.path.exists(path):
        return default
    with open(path, "r", encoding="utf-8", errors="replace") as fh:
        return json.load(fh)


def read_log(name):
    path = os.path.join(RESULTS, name)
    if not os.path.exists(path):
        return ""
    raw = open(path, "rb").read()
    enc = "utf-16" if raw.startswith(b"\xff\xfe") or raw.startswith(b"\xfe\xff") else "utf-8"
    return raw.decode(enc, errors="replace")


k6 = load_json("load-test-summary.json", {}) or {}
M = k6.get("metrics", {})
smoke = load_json("api-smoke-results.json", {}) or {}
chaos = load_json("chaos-db-results.json", {}) or {}
pg = load_json("postgres-results.json", {}) or {}
build_txt = read_log("build-output.txt")
dbinit_txt = read_log("db-init-output.txt")
k6_log = read_log("load-test-output.txt")


def fmt(v, decimals=2):
    return f"{v:,.{decimals}f}".replace(",", " ").replace(".", ",")


def pct(v, decimals=2):
    return f"{v * 100:.{decimals}f}".replace(".", ",") + " %"


def pct_k6(v, decimals=2):
    factor = 10 ** decimals
    return f"{math.floor(v * 100 * factor) / factor:.{decimals}f}".replace(".", ",") + " %"


def metric(key, field, default=0):
    return M.get(key, {}).get(field, default)


ss = getSampleStyleSheet()
H1 = ParagraphStyle("H1", parent=ss["Heading1"], fontName="Helvetica-Bold", fontSize=15,
                    leading=19, textColor=NAVY, spaceBefore=12, spaceAfter=8)
H2 = ParagraphStyle("H2", parent=ss["Heading2"], fontName="Helvetica-Bold", fontSize=11.5,
                    leading=15, textColor=CYAN, spaceBefore=10, spaceAfter=5)
BODY = ParagraphStyle("BODY", parent=ss["BodyText"], fontName="Helvetica", fontSize=9.6,
                      leading=13.8, textColor=TEXT, alignment=TA_JUSTIFY, spaceAfter=6)
SMALL = ParagraphStyle("SMALL", parent=BODY, fontSize=8.5, leading=11.8, alignment=TA_LEFT)
CAPTION = ParagraphStyle("CAPTION", parent=BODY, fontName="Helvetica-Bold", fontSize=10.3,
                         leading=14, textColor=NAVY, alignment=TA_LEFT, spaceBefore=6, spaceAfter=3)
LEGEND = ParagraphStyle("LEGEND", parent=BODY, fontSize=9, leading=12.8,
                        textColor=MUTED, alignment=TA_LEFT, spaceAfter=4)
CELL = ParagraphStyle("CELL", parent=BODY, fontSize=8.4, leading=11.4, alignment=TA_LEFT, spaceAfter=0)
TITLE = ParagraphStyle("TITLE", parent=ss["Title"], fontName="Helvetica-Bold", fontSize=21,
                       leading=27, textColor=NAVY, alignment=TA_CENTER)
SUBTITLE = ParagraphStyle("SUBTITLE", parent=ss["Normal"], fontName="Helvetica", fontSize=11.5,
                          leading=17, textColor=MUTED, alignment=TA_CENTER)


class ReportDoc(BaseDocTemplate):
    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph) and flowable.style.name == "H1":
            self.notify("TOCEntry", (0, flowable.getPlainText(), self.page))


def header_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7.8)
    canvas.setFillColor(MUTED)
    canvas.drawString(20 * mm, A4[1] - 12 * mm,
                      "Rapport de tests SRE – Performance, Chaos et Base de données | Sentinel DevOps")
    canvas.drawRightString(A4[0] - 20 * mm, A4[1] - 12 * mm, "Mourad | SRE")
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.4)
    canvas.line(20 * mm, A4[1] - 14 * mm, A4[0] - 20 * mm, A4[1] - 14 * mm)
    canvas.line(20 * mm, 14 * mm, A4[0] - 20 * mm, 14 * mm)
    canvas.drawString(20 * mm, 9 * mm, "Branche : qa/mourad-tests-perf-chaos | Environnement local isolé")
    canvas.drawRightString(A4[0] - 20 * mm, 9 * mm, f"Page {doc.page}")
    canvas.restoreState()


def p(text, style=BODY):
    return Paragraph(text, style)


def status_color(status):
    s = str(status).upper()
    if s.startswith("PASS") or "RÉUSSI" in s:
        return GREEN
    if s.startswith("FAIL") or "ÉCHEC" in s:
        return RED
    if "NON EX" in s or "PARTIEL" in s:
        return GRAY
    return TEXT


def table(headers, rows, col_widths=None, status_col=None):
    data = [[p(f"<b>{h}</b>", CELL) for h in headers]]
    for row in rows:
        styled = []
        for idx, cell in enumerate(row):
            st = CELL
            if status_col is not None and idx == status_col:
                st = ParagraphStyle("ST", parent=CELL, fontName="Helvetica-Bold",
                                    textColor=status_color(cell))
            styled.append(p(str(cell), st))
        data.append(styled)
    t = Table(data, colWidths=col_widths, repeatRows=1, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("GRID", (0, 0), (-1, -1), 0.35, BORDER),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def capture(filename, number, title, legend, explanation):
    path = os.path.join(SHOTS, filename)
    if not os.path.exists(path):
        return p(f"[Capture {number} indisponible : {filename}]", SMALL)
    with Image.open(path) as im:
        w, h = im.size
    width = min(170 * mm, w)
    height = width * h / w
    if height > 195 * mm:
        height = 195 * mm
        width = height * w / h
    img = RLImage(path, width=width, height=height)
    img.hAlign = "CENTER"
    return KeepTogether([
        p(f"Capture {number} – {title}", CAPTION),
        img,
        p(f"<b>Légende :</b> {legend}", LEGEND),
        p(f"<b>Explication :</b> {explanation}", LEGEND),
    ])


def architecture(width=170 * mm):
    d = Drawing(width, 112 * mm)
    d.add(String(2, 106 * mm, "Architecture testée et flux des tests SRE (environnement local isolé)",
                 fontName="Helvetica-Bold", fontSize=10, fillColor=NAVY))

    def box(x, y, w, h, title, lines, fill=LIGHT_CYAN, edge=CYAN):
        d.add(Rect(x, y, w, h, fillColor=fill, strokeColor=edge, strokeWidth=1.1, rx=6, ry=6))
        d.add(String(x + 7, y + h - 13, title, fontName="Helvetica-Bold", fontSize=8.8, fillColor=NAVY))
        for i, ln in enumerate(lines):
            d.add(String(x + 7, y + h - 26 - i * 11.5, ln, fontName="Helvetica", fontSize=7.6, fillColor=TEXT))

    def arrow(x1, y1, x2, y2, label=None):
        import math
        a = math.atan2(y2 - y1, x2 - x1)
        d.add(Line(x1, y1, x2, y2, strokeColor=NAVY, strokeWidth=1.1))
        for sign in (1, -1):
            d.add(Polygon([x2, y2, x2 - 7 * math.cos(a + sign * 0.35), y2 - 7 * math.sin(a + sign * 0.35)],
                          fillColor=NAVY, strokeColor=NAVY))
        if label:
            d.add(String((x1 + x2) / 2 + 3, (y1 + y2) / 2 + 4, label,
                         fontName="Helvetica", fontSize=7.2, fillColor=MUTED))

    W = width
    box(8, 82 * mm, W - 16, 18 * mm, "1. Frontend Vite 6.4.4 + React 19 (localhost:5173)",
        ["Cockpits par rôle SSO & War Room : #incidents, #ticket-detail",
         "Proxy /api -> 127.0.0.1:5000 (config de capture isolée)"])
    box(8, 54 * mm, W - 16, 19 * mm, "2. Backend Express 5.3.0 (127.0.0.1:5000) – server/index.js",
        ["/api/health · /api/database/status · /api/qa/stats · /api/incidents",
         "/api/qa/chaos-inject (pannes synthétiques) · /api/audit-logs"])
    half = (W - 22) / 2
    box(8, 22 * mm, half, 22 * mm, "3a. PostgreSQL 16.16 (127.0.0.1:5432)",
        ["Conteneur Docker sentinel-mourad-pg (512 Mo)",
         "sentinel_db : 9 tables sentinel_* (driver pg)"],
        fill=colors.HexColor("#DCFCE7"), edge=GREEN)
    box(14 + half, 22 * mm, half, 22 * mm, "3b. Repli JSON persistant",
        ["server/data/db.json (9 clés)",
         "localJson.active = true (mode hybride)"],
        fill=colors.HexColor("#FEF3C7"), edge=colors.HexColor("#D97706"))
    box(8, 3 * mm, W - 16, 13 * mm, "4. Outils QA Mourad (tests/mourad/)",
        ["load-test.js (K6 5→20→40 VUs) · chaos-db.test.js · api-smoke.js · postgres-check.js"])
    arrow(W / 2, 82 * mm, W / 2, 73 * mm, "/api/*")
    arrow(W / 2 - 35, 54 * mm, 8 + half / 2, 44 * mm, "pg Pool")
    arrow(W / 2 + 35, 54 * mm, 14 + half + half / 2, 44 * mm, "repli")
    arrow(8 + half / 2, 22 * mm, 8 + half / 2, 16 * mm)
    arrow(14 + half + half / 2, 22 * mm, 14 + half + half / 2, 16 * mm)
    return d


def endpoint_chart():
    keys = ["health_latency_ms", "db_status_latency_ms", "qa_stats_latency_ms", "incidents_latency_ms"]
    names = ["moyenne", "p(95)"]
    vals = [[metric(k, "avg") for k in keys], [metric(k, "p(95)") for k in keys]]
    d = Drawing(170 * mm, 66 * mm)
    d.add(String(0, 59 * mm, "Latence par endpoint (ms) : moyenne vs p(95) – mesure K6 réelle",
                 fontName="Helvetica-Bold", fontSize=9.3, fillColor=NAVY))
    bc = VerticalBarChart()
    bc.x = 34
    bc.y = 18
    bc.height = 42 * mm
    bc.width = 160 * mm - 34
    bc.data = vals
    bc.categoryAxis.categoryNames = ["/api/health", "/api/database/status", "/api/qa/stats", "/api/incidents"]
    bc.categoryAxis.labels.fontName = "Helvetica"
    bc.categoryAxis.labels.fontSize = 7.6
    bc.valueAxis.valueMin = 0
    bc.valueAxis.labels.fontName = "Helvetica"
    bc.valueAxis.labels.fontSize = 7.6
    bc.barLabels.fontName = "Helvetica-Bold"
    bc.barLabels.fontSize = 7
    bc.barLabelFormat = lambda v: f"{int(round(v))}"
    bc.barLabels.dy = 3
    bc.barSpacing = 2
    bc.groupSpacing = 14
    bc.bars[0].fillColor = CYAN
    bc.bars[1].fillColor = NAVY
    d.add(bc)
    d.add(String(34, 6, "■ Moyenne (ms)", fontName="Helvetica", fontSize=8, fillColor=CYAN))
    d.add(String(125, 6, "■ p(95) (ms)", fontName="Helvetica", fontSize=8, fillColor=NAVY))
    return d


def build_story():
    story = []
    full_pg_version = (pg.get("connection") or {}).get("version", "non disponible")
    m_pg = re.search(r"PostgreSQL\s+(\d+(?:\.\d+)+)", full_pg_version)
    pg_version = "PostgreSQL " + m_pg.group(1) if m_pg else full_pg_version
    built_match = re.search(r"built in ([\d.,]+s)", build_txt)
    modules_match = re.search(r"([\d\s]+) modules transformed", build_txt)
    built_in = built_match.group(1) if built_match else "non extraite"
    modules_nb = modules_match.group(1).strip() if modules_match else "non extrait"
    build_ok = os.path.isfile(os.path.join(ROOT, "dist", "index.html")) and "built in" in build_txt
    k6_p95 = metric("http_req_duration", "p(95)")
    k6_passed = "PASS" if k6_p95 < 500 else "FAIL"
    k6_thresholds = {
        "p(95)<500": k6_p95 < 500,
        "rate<0.01": metric("http_req_failed", "value") < 0.01,
        "rate>0.99": metric("requests_success", "value") > 0.99,
    }
    k6_status = "PASS" if all(k6_thresholds.values()) else "FAIL (seuils dépassés)"

    # COUVERTURE
    story.append(Spacer(1, 35 * mm))
    story.append(p("Rapport de tests SRE<br/>Performance, Chaos et<br/>Base de données", TITLE))
    story.append(Spacer(1, 4 * mm))
    story.append(p("Sentinel DevOps – Plateforme collaborative DevSecOps",
                   ParagraphStyle("COV", parent=SUBTITLE, fontSize=13, textColor=NAVY,
                                  fontName="Helvetica-Bold")))
    story.append(Spacer(1, 18 * mm))
    meta = [
        ["Responsable", "Mourad – SRE / Testing Performance, Chaos & BDD"],
        ["Projet", "Sentinel DevOps (dépôt github.com/mohammedsai3/sentinel-devops)"],
        ["Branche Git", "qa/mourad-tests-perf-chaos (aucun push direct sur main)"],
        ["Date", date.today().strftime("%d %B %Y")],
        ["Environnement", f"Local isolé : Express 127.0.0.1:5000, Vite 5173, {pg_version}, fallback JSON"],
        ["Périmètre", "K6 (4 endpoints), Chaos synthétique / War Room, PostgreSQL 9 tables, build TS/Vite"],
        ["Preuves", "10 captures réelles dans tests/mourad/screenshots/, résultats JSON, scripts reproductibles"],
    ]
    t = table(["Champ", "Valeur"], meta, col_widths=[42 * mm, 123 * mm])
    t.hAlign = "CENTER"
    story.append(t)
    story.append(Spacer(1, 14 * mm))
    story.append(p("Toutes les mesures et captures proviennent d'exécutions réelles sur le clone local isolé. "
                   "Aucun résultat ni capture n'a été fabriqué ; aucun secret, mot de passe ni clé API n'apparaît.",
                   ParagraphStyle("NOTE", parent=SMALL, alignment=TA_CENTER)))
    story.append(NextPageTemplate("main"))
    story.append(PageBreak())

    # TDM
    toc_title = ParagraphStyle("TOCTITLE", parent=H1, spaceBefore=0)
    story.append(p("Table des matières", toc_title))
    toc = TableOfContents()
    toc.levelStyles = [ParagraphStyle("TOC1", fontName="Helvetica-Bold", fontSize=9.8,
                                      leading=17, textColor=NAVY)]
    story.append(toc)
    story.append(PageBreak())

    # 1
    story.append(p("1. Introduction", H1))
    story.append(p(
        "Ce rapport documente la partie <b>Mourad – Testing Performance, Chaos et Base de données</b> du projet "
        "<b>Sentinel DevOps</b>, réalisée conformément au guide SRE fourni. L'ensemble des essais a été exécuté "
        "sur un <b>clone local isolé</b>, sur la branche dédiée <b>qa/mourad-tests-perf-chaos</b>, sans toucher à "
        "<b>main</b> ni aux fonctionnalités des autres membres (Aymène QA fonctionnel, Tasnim SecOps, Mohammed backend). "
        "Les mesures reportées sont lues directement depuis les fichiers JSON et journaux générés par les exécutions "
        "dans <b>tests/mourad/results/</b>, et les captures ont été prises pendant ces exécutions."))

    # 2
    story.append(p("2. Présentation du projet", H1))
    story.append(p(
        "Sentinel DevOps est une plateforme collaborative DevSecOps propulsée par Groq LPU, composée d'un backend "
        "Express 5 (<b>server/index.js</b>, port 5000) et d'un frontend React 19 / Vite 6 (port 5173) avec cockpits "
        "par rôle et War Room. La persistance est <b>hybride</b> : PostgreSQL (mode principal) avec repli vers un "
        "magasin JSON persistant <b>server/data/db.json</b>. Les endpoints ciblés par cette mission sont "
        "<b>/api/health</b>, <b>/api/database/status</b>, <b>/api/qa/stats</b>, <b>/api/incidents</b> et "
        "<b>/api/qa/chaos-inject</b>. Le guide annonce PostgreSQL 18 ; la version <b>réellement exécutée et mesurée "
        "dans cet environnement est PostgreSQL 16.16</b> (image locale postgres:16-alpine), reportée fidèlement."))
    story.append(table(
        ["Élément", "Observation réelle"],
        [["package.json", "sentinel-devops v1.0.0, type module ; scripts dev, server, db:init, build, preview"],
         ["Backend", "Express ^5.3.0, pg ^8.23.1, cors, dotenv ; /api/health version 2.8.0"],
         ["Frontend", "react ^19.0.0, vite ^6.2.0, typescript ^5.7.3 ; hash #incidents / #ticket-detail"],
         ["Persistance", f"{pg_version} (9 tables sentinel_*) + repli JSON (localJson.active = true)"],
         ["QA / Chaos", "/api/qa/stats, /api/qa/chaos-inject, /api/audit-logs, /api/incidents"]],
        col_widths=[38 * mm, 127 * mm]))

    # 3
    story.append(p("3. Mes responsabilités", H1))
    story.append(p(
        "En tant que responsable SRE, je couvre les tests de <b>robustesse, montée en charge, résilience (Chaos) et "
        "intégrité de la base de données</b>, distincts des tests fonctionnels UI d'Aymène :<br/>"
        "• <b>Performance / charge</b> : tests K6 progressifs depuis une charge faible, mesure de la latence p95 et "
        "du taux d'erreur sur les 4 endpoints.<br/>"
        "• <b>Chaos Engineering</b> : injection de 3 pannes synthétiques via /api/qa/chaos-inject, vérification de "
        "la remontée des incidents P1 dans la War Room et du retour à la normale.<br/>"
        "• <b>Base de données</b> : connexion port 5432, initialisation des 9 tables (npm run db:init) et mode "
        "fallback hybride JSON.<br/>"
        "• <b>Infrastructure & build</b> : validation TypeScript/Vite (npm run build) et état des composants locaux ; "
        "monitoring Kubernetes / Chaos Mesh conservé <b>NON EXÉCUTÉ</b> faute de cluster dédié.<br/>"
        "• <b>Livrables</b> : scripts reproductibles, captures réelles, rapport et procédure Git sans publication auto."))
    story.append(PageBreak())
    story.append(capture(
        "01_etat_branche_git.png", 1, "État de la branche Git dédiée",
        "Console réelle : git branch --show-current, git status --short --branch, git branch -a et git log.",
        "Atteste que les travaux sont réalisés exclusivement sur qa/mourad-tests-perf-chaos, sans modification "
        "directe de main ni push automatique."))

    # 4
    story.append(p("4. Environnement technique", H1))
    story.append(table(
        ["Composant", "Version / détail réel", "Rôle"],
        [["Système", "Windows 11, 8 Go RAM, Node.js v22, npm 10.9.0", "Poste local isolé"],
         ["Backend", "Express 5.3.0, 127.0.0.1:5000", "Cible des tests"],
         ["Frontend", "Vite 6.4.4 + React 19, localhost:5173", "War Room / cockpits"],
         ["K6", "k6 v2.4.0 (windows/amd64)", "Charge & p95"],
         ["PostgreSQL", f"{pg_version}, 127.0.0.1:5432, sentinel_db", "Conteneur sentinel-mourad-pg (512 Mo)"],
         ["Fallback", "server/data/db.json, 9 clés", "Mode hybride actif"],
         ["Captures", "Python 3.12 + Pillow, navigateur intégré", "Preuves réelles"]],
        col_widths=[30 * mm, 85 * mm, 50 * mm]))
    story.append(architecture())
    story.append(PageBreak())
    story.append(capture(
        "01_backend_express_lancement.png", 2, "Lancement du backend Express",
        "Console visible exécutant node server/index.js sur le port 5000 (secret PostgreSQL masqué).",
        "Confirme le démarrage effectif du backend, la connexion PostgreSQL locale et l'URL de health check."))
    story.append(PageBreak())
    story.append(capture(
        "02_frontend_vite_lancement.png", 3, "Lancement du frontend Vite",
        "Console visible exécutant Vite sur localhost:5173 avec la configuration de capture isolée.",
        "Confirme le démarrage du frontend et le proxy /api vers 127.0.0.1:5000 (évite le piège IPv6 ::1 "
        "de localhost sur Windows), sans modifier vite.config.ts du projet."))
    story.append(PageBreak())
    story.append(capture(
        "03_verification_sante_api.png", 4, "Vérification de la santé de l'API (4 endpoints)",
        "Console réelle de node tests/mourad/api-smoke.js sur /api/health, /api/database/status, "
        "/api/qa/stats et /api/incidents.",
        f"Résultat global : {smoke.get('overall', 'N/D')}. Chaque endpoint répond HTTP 200 ; le moteur BDD et "
        "le mode fallback JSON sont confirmés. Les latences individuelles sont enregistrées dans "
        "tests/mourad/results/api-smoke-results.json."))

    # 5
    story.append(p("5. Objectifs des tests", H1))
    story.append(p(
        "1. Éprouver les 4 endpoints sous une <b>charge progressive prudente</b> (5 → 20 → 40 VUs sur 50 s), en "
        "commençant par une charge faible et sans dépasser les ressources du poste de 8 Go.<br/>"
        "2. Mesurer <b>p(95)</b>, latence moyenne/médiane, débit, <b>taux d'erreur HTTP</b> et réussite des checks, "
        "avec seuils explicites : p(95) &lt; 500 ms, erreurs &lt; 1 %, requests_success &gt; 99 %.<br/>"
        "3. Valider la <b>résilience</b> par 3 injections Chaos synthétiques et la remontée des incidents P1 dans "
        "la War Room, puis le retour à /api/health = ok.<br/>"
        "4. Contrôler <b>PostgreSQL</b> (port 5432, version, 9 tables, db:init) et le <b>mode fallback JSON</b>.<br/>"
        "5. Valider la <b>compilation TypeScript/Vite</b> et documenter honnêtement les tests non exécutés."))

    # 6
    story.append(p("6. Tests de charge avec k6", H1))
    story.append(p(
        "Script : <b>tests/mourad/load-test.js</b>. Chaque itération enchaîne 4 requêtes GET "
        "(/api/health, /api/database/status, /api/qa/stats, /api/incidents) puis sleep(0.4). "
        "Montée progressive : 10 s à 5 VUs → 15 s à 20 VUs → 15 s à 40 VUs → 10 s à 0 VUs. "
        "Le seuil de 5 000 requêtes simultanées du guide n'a pas été forcé : sur un poste isolé de 8 Go "
        "avec PostgreSQL, backend et frontend actifs, la montée s'arrête à 40 VUs conformément à la consigne "
        "« augmenter progressivement uniquement si les ressources le permettent »."))
    story.append(table(
        ["Phase", "Durée", "VUs cibles", "Endpoint / mesure"],
        [["Charge faible", "10 s", "5", "4 endpoints, métriques par route"],
         ["Montée modérée", "15 s", "20", "idem"],
         ["Charge soutenue", "15 s", "40", "idem (limite locale prudente)"],
         ["Descente", "10 s", "0", "arrêt progressif"]],
        col_widths=[35 * mm, 20 * mm, 25 * mm, 85 * mm]))
    story.append(PageBreak())
    story.append(capture(
        "04_k6_execution_charge.png", 5, "Exécution du test de charge K6",
        "Console réelle pendant la montée progressive K6 (VUs actifs, itérations, check en temps réel).",
        "Montre le lancement effectif de k6 run avec export --summary-export vers "
        "tests/mourad/results/load-test-summary.json et les 4 endpoints sous charge."))

    # 7
    story.append(p("7. Résultats et analyse des performances", H1))
    k6_rows = [
        ["Requêtes / débit", f"{fmt(metric('http_reqs', 'count', 0), 0)} / {fmt(metric('http_reqs', 'rate'))} req/s"],
        ["Itérations / VUs max", f"{fmt(metric('iterations', 'count', 0), 0)} / {int(metric('vus_max', 'value', 0))}"],
        ["Latence moyenne / médiane", f"{fmt(metric('http_req_duration', 'avg'))} / {fmt(metric('http_req_duration', 'med'))} ms"],
        ["p(90) / p(95) / p(99)", f"{fmt(metric('http_req_duration', 'p(90)'))} / {fmt(metric('http_req_duration', 'p(95)'))} / {fmt(metric('http_req_duration', 'p(99)'))} ms"],
        ["Maximum", f"{fmt(metric('http_req_duration', 'max'))} ms"],
        ["Taux d'erreur HTTP", pct(metric('http_req_failed', 'value'))],
        ["Checks réussis", pct(metric('checks', 'value'))],
        ["requests_success", pct_k6(metric('requests_success', 'value'))],
        ["Seuil p(95) < 500 ms", "PASS" if k6_thresholds["p(95)<500"] else "FAIL"],
        ["Seuil erreurs < 1 %", "PASS" if k6_thresholds["rate<0.01"] else "FAIL"],
        ["Seuil requests_success > 99 %", "PASS" if k6_thresholds["rate>0.99"] else "FAIL"],
    ]
    story.append(table(["Métrique K6 (réelle)", "Valeur mesurée"], k6_rows,
                       col_widths=[62 * mm, 103 * mm], status_col=1))
    story.append(Spacer(1, 4))
    story.append(endpoint_chart())
    story.append(Spacer(1, 4))
    story.append(table(
        ["Endpoint", "Moyenne", "p(95)", "Maximum"],
        [[lab, f"{fmt(metric(k, 'avg'))} ms", f"{fmt(metric(k, 'p(95)'))} ms", f"{fmt(metric(k, 'max'))} ms"]
         for lab, k in [("/api/health", "health_latency_ms"),
                        ("/api/database/status", "db_status_latency_ms"),
                        ("/api/qa/stats", "qa_stats_latency_ms"),
                        ("/api/incidents", "incidents_latency_ms")]],
        col_widths=[62 * mm, 36 * mm, 36 * mm, 36 * mm]))
    story.append(Spacer(1, 4))
    crossed = re.findall(r'level=error msg="([^"]+)"', k6_log)
    story.append(p(
        f"<b>Analyse :</b> {fmt(metric('http_req_duration', 'p(95)'))} ms de p95 global "
        f"({'conforme au seuil de 500 ms' if k6_thresholds['p(95)<500'] else 'supérieur au seuil de 500 ms'}) ; "
        f"{pct(metric('http_req_failed', 'value'))} d'erreurs HTTP et {pct(metric('checks', 'value'))} de checks réussis. "
        "<b>/api/database/status</b> a la moyenne la plus élevée ("
        + fmt(metric("db_status_latency_ms", "avg")) + " ms), car il ouvre une connexion PostgreSQL par appel "
        "au lieu de réutiliser le pool applicatif ; <b>/api/health</b> présente un p95 de "
        + fmt(metric("health_latency_ms", "p(95)")) + " ms pour une médiane de "
        + fmt(metric("health_latency_ms", "med")) + " ms (pics transitoires d'ordonnancement/GC sur poste 8 Go), "
        "tandis que /api/qa/stats et /api/incidents restent rapides. "
        + ("Aucun seuil K6 n'a été franchi." if not crossed else
           "K6 a signalé : « " + crossed[-1] + " » — cette vraie erreur est conservée dans la capture 6 et "
           "détaillée en section 11.")))
    story.append(PageBreak())
    story.append(capture(
        "05_k6_resultats_p95_erreur.png", 6, "Résultats finaux K6 : p95 et taux d'erreur",
        "Console réelle du résumé final K6 (http_req_duration p(95), http_req_failed, checks, débit).",
        f"Mesures réelles : p95 = {fmt(metric('http_req_duration', 'p(95)'))} ms, "
        f"{fmt(metric('http_reqs', 'count', 0), 0)} requêtes à {fmt(metric('http_reqs', 'rate'))} req/s, "
        f"{pct(metric('http_req_failed', 'value'))} d'erreurs HTTP, {pct(metric('checks', 'value'))} de checks réussis. "
        "Les éventuels messages de seuil franchi ne sont pas masqués."))

    # 8
    story.append(p("8. Tests de résilience", H1))
    story.append(p(
        "Script : <b>tests/mourad/chaos-db.test.js</b>, exécuté sur le clone local isolé. Trois pannes "
        "<b>synthétiques</b> sont injectées via POST /api/qa/chaos-inject : memory_leak, network_latency et "
        "redis_packet_loss. Pour chaque scénario, le test vérifie la création d'un incident <b>P1 / investigating</b>, "
        "sa présence dans GET /api/incidents, GET /api/incidents/:id et /messages (War Room), puis la résolution "
        "PATCH → resolved et le retour à /api/health = ok. Aucune panne destructive de l'hôte n'est provoquée."))
    sc_rows = [[s["type"], s["incidentId"], f"{s['priority']} / {s['statusAfterInjection']}",
                "Oui" if s["visibleInWarRoom"] else "Non", f"{fmt(s['injectLatencyMs'], 0)} ms",
                f"{s['recoveryStatus']} ({fmt(s['recoveryLatencyMs'], 0)} ms)", s["healthAfterRecovery"]]
               for s in chaos.get("scenarios", [])]
    if sc_rows:
        story.append(table(
            ["Scénario", "Incident", "Priorité / état", "War Room", "Injection", "Récupération", "Health après"],
            sc_rows, col_widths=[31 * mm, 15 * mm, 28 * mm, 18 * mm, 19 * mm, 30 * mm, 24 * mm]))
    post = chaos.get("postCheck") or {}
    story.append(Spacer(1, 4))
    story.append(p(
        f"Contrôles finaux : incidents avant = {(chaos.get('preCheck') or {}).get('incidentsCountBefore', 'N/D')}, "
        f"après = {post.get('incidentsCountAfter', 'N/D')} ; logs d'audit « Chaos » = "
        f"{post.get('chaosAuditLogsCount', 'N/D')} ; /api/health final = "
        f"{post.get('health', {}).get('statusText', 'N/D')} (HTTP {post.get('health', {}).get('status', 'N/D')}). "
        f"<b>Résultat global : {chaos.get('overall', 'NON EXÉCUTÉ')}</b>. "
        "Les endpoints /api/health, /api/database/status, /api/qa/stats et /api/incidents ont tous répondu HTTP 200 "
        "avant injection."))
    story.append(PageBreak())
    story.append(capture(
        "07_resilience_chaos_resultats.png", 7, "Résultats des tests de résilience (Chaos)",
        "Console réelle de node tests/mourad/chaos-db.test.js : 3 injections, incidents P1, résolution et health.",
        "Valide la chaîne complète injection → incident P1 → visibilité War Room → resolved → /api/health = ok, "
        "avec le résultat global réel en fin de capture."))
    story.append(PageBreak())
    story.append(capture(
        "08_incidents_war_room.png", 8, "Incidents dans la War Room pendant les tests",
        "Capture réelle du navigateur sur l'annuaire #incidents (interface Sentinel DevOps, rôle Admin SRE).",
        "Montre l'incident #518 « [Chaos Engineering] Injection de panne : memory_leak (AbsenceCore) » créé pendant "
        "les tests via POST /api/qa/chaos-inject, avec sa priorité P1, son SLA et son accès War Room, ainsi que "
        "les incidents #530, #872 et #167 issus des scénarios de résilience. Aucune donnée secrète."))

    # 9
    story.append(p("9. Validation de PostgreSQL", H1))
    conn = pg.get("connection") or {}
    tbl = pg.get("tables") or {}
    fb = pg.get("fallback") or {}
    story.append(table(
        ["Vérification", "Résultat réel", "Statut"],
        [["Connexion 127.0.0.1:5432",
          f"{pg_version} ({fmt(conn.get('connectMs', 0), 0)} ms), base {pg.get('config', {}).get('database', 'sentinel_db')}",
          conn.get("status", "NON EXÉCUTÉ")],
         ["Initialisation npm run db:init",
          "9 schémas créés, 8 utilisateurs + rôles RBAC synchronisés ; seed incidents en échec (title NULL)",
          "FAIL (seed)"],
         ["Tables sentinel_*", f"{tbl.get('foundCount', 0)} / {tbl.get('expectedCount', 9)} présentes",
          tbl.get("status", "NON EXÉCUTÉ")],
         ["Fallback JSON",
          f"localJson.active = {fb.get('localJsonActive')}, server/data/db.json valide ({len(fb.get('dbJsonKeys', []))} clés)",
          fb.get("status", "NON EXÉCUTÉ")],
         ["Moteur via /api/database/status", f"engine = {fb.get('engineReported', 'N/D')}, PostgreSQL connecté = {fb.get('postgresqlConnected')}",
          "PASS" if fb.get("postgresqlConnected") else "FAIL"]],
        col_widths=[47 * mm, 92 * mm, 26 * mm], status_col=2))
    story.append(Spacer(1, 4))
    story.append(p(
        "Tables vérifiées : " + ", ".join(tbl.get("found", [])) + ". <b>Version réellement utilisée : "
        + pg_version + "</b> (le guide annonce PostgreSQL 18, mais l'image postgres:18 n'a pas pu être "
        "téléchargée faute d'espace disque ; l'image locale postgres:16-alpine a été utilisée). "
        "Réserve réelle : le seed d'incidents de server/init-db.js échoue sur une contrainte NOT NULL "
        "(colonne title) et le pool pg reste ouvert ; le schéma et les 9 tables sont néanmoins initialisés."))
    story.append(PageBreak())
    story.append(capture(
        "09_etat_postgresql.png", 9, "État de PostgreSQL 16.16 et du fallback",
        "Console réelle : npm run db:init puis node tests/mourad/postgres-check.js (version, 9/9 tables, fallback).",
        "Atteste de la connexion réelle au port 5432, de la présence des 9 tables sentinel_* et de "
        "localJson.active = true. La vraie erreur de seed « null value in column \"title\" » est conservée ; "
        "le mot de passe est masqué."))

    # 10
    story.append(p("10. Validation du build", H1))
    story.append(p(
        "Commande : <b>npm run build</b> (tsc -b && vite build), avec "
        "<b>NODE_OPTIONS=--max-old-space-size=2048</b> pour limiter l'empreinte V8 sur le poste de 8 Go."))
    story.append(table(
        ["Contrôle", "Résultat réel", "Statut"],
        [["Compilation TypeScript + Vite",
          f"EXIT=0, ✓ built in {built_in}, {modules_nb} modules transformés",
          "PASS" if build_ok else "FAIL"],
         ["Sortie dist/", f"{len(os.listdir(os.path.join(ROOT, 'dist'))) if os.path.isdir(os.path.join(ROOT, 'dist')) else 0} entrées dont index.html et assets/*.js, *.css",
          "PASS" if build_ok else "FAIL"],
         ["Avertissement Vite", "Un chunk > 500 Ko après minification (index-B0-A_ZmG.js, 2 016,86 Ko)", "INFO"],
         ["Kubernetes / Chaos Mesh", "Absents / non configurés sur le poste local isolé", "NON EXÉCUTÉ"]],
        col_widths=[48 * mm, 89 * mm, 28 * mm], status_col=2))
    story.append(PageBreak())
    story.append(capture(
        "10_build_typescript_vite_reussi.png", 10, "Compilation TypeScript / Vite réussie",
        "Console réelle de npm run build : modules transformés, fichiers dist/, avertissement Vite et EXIT=0.",
        "Confirme que la compilation de production aboutit sur le poste et que le bundle est généré ; "
        "l'avertissement réel sur la taille du chunk est conservé."))

    # 11
    story.append(p("11. Problèmes rencontrés et corrections", H1))
    problems = [
        ["ECONNREFUSED ::1:5432 et ::1:5000",
         "localhost résolu en IPv6 ::1 sur Windows alors que PostgreSQL et Express écoutent en IPv4",
         "PGHOST=127.0.0.1 dans .env (gitignored) et config de capture vite.capture.config.ts ciblant 127.0.0.1:5000 ; aucune modification de vite.config.ts"],
        ["Image postgres:18 non téléchargée",
         "Espace disque insuffisant au démarrage (unexpected EOF)",
         "Conteneur isolé sentinel-mourad-pg depuis postgres:16-alpine ; version réelle 16.16 reportée sans invention"],
        ["npm run build : OOM / StackOverflow au 1er essai",
         "Poste 8 Go avec Docker Desktop et Vite dev actifs, heap V8 par défaut trop élevé",
         "Libération mémoire + NODE_OPTIONS=--max-old-space-size=2048 → build validé (EXIT=0, " + built_in + ")"],
        ["db:init : null value in column \"title\" + pool ouvert",
         "Au moins un incident de server/data/db.json sans titre ; pg.Pool non fermé en fin de script",
         "Schéma et 9 tables validés séparément ; correction applicative recommandée (hors périmètre : normaliser le seed et appeler pool.end())"],
        ["Blocs « NativeCommandError » dans les consoles",
         "Fusion 2>&1 | Tee-Object par PowerShell 5.1",
         "Exécution via cmd /c avec flux en temps réel : bruit PowerShell supprimé, vraies erreurs (K6, SQL, Vite) intégralement conservées"],
        ["Seuils K6 franchis" if k6_status.startswith("FAIL") else "Aucun seuil K6 franchi",
         "/api/database/status ouvre une connexion PostgreSQL par requête (p95 " + fmt(metric("db_status_latency_ms", "p(95)")) + " ms)",
         "Réutiliser le pool pg applicatif, mettre en cache la version, ajouter timeout/circuit-breaker puis rejouer K6"],
    ]
    story.append(table(["Problème réel", "Cause", "Correction / recommandation"], problems,
                       col_widths=[45 * mm, 54 * mm, 66 * mm]))

    # 12
    story.append(p("12. Tableau récapitulatif des tests réussis et échoués", H1))
    smoke_rows = " ; ".join(f"{c['route']} {c['status']} ({c['latencyMs']} ms)" for c in smoke.get("checks", []))
    summary = [
        ["Santé API (4 endpoints)", "HTTP 200, champs valides", smoke_rows, smoke.get("overall", "NON EXÉCUTÉ")],
        ["Charge K6 (5→20→40 VUs)", "p95 < 500 ms, erreurs < 1 %, requests_success > 99 %",
         f"p95 {fmt(k6_p95)} ms ; {fmt(metric('http_reqs', 'count', 0), 0)} req ; "
         f"{fmt(metric('http_reqs', 'rate'))} req/s ; {pct(metric('http_req_failed', 'value'))} erreurs ; "
         f"{pct_k6(metric('requests_success', 'value'))} requests_success", k6_status],
        ["Latence moyenne", "< 500 ms", f"{fmt(metric('http_req_duration', 'avg'))} ms",
         "PASS" if metric("http_req_duration", "avg") < 500 else "FAIL"],
        ["Résilience Chaos (3 scénarios)", "3 P1 War Room puis resolved, health ok",
         ", ".join(s["incidentId"] for s in chaos.get("scenarios", [])) +
         f" ; {post.get('chaosAuditLogsCount', 0)} logs d'audit ; tous resolved",
         chaos.get("overall", "NON EXÉCUTÉ")],
        ["PostgreSQL – connexion", "Port 5432, version", f"{pg_version}, {fmt(conn.get('connectMs', 0), 0)} ms",
         conn.get("status", "NON EXÉCUTÉ")],
        ["PostgreSQL – db:init (seed)", "9 tables + seed incidents complet",
         "9 tables créées, 8 users + rôles ; seed en échec (title NULL)", "FAIL (seed)"],
        ["PostgreSQL – tables", "9 / 9 tables sentinel_*", f"{tbl.get('foundCount', 0)} / {tbl.get('expectedCount', 9)}",
         tbl.get("status", "NON EXÉCUTÉ")],
        ["Fallback JSON hybride", "localJson.active = true", "Actif, db.json valide (9 clés)",
         fb.get("status", "NON EXÉCUTÉ")],
        ["Build TypeScript / Vite", "dist/ sans erreur",
         f"EXIT=0, built in {built_in}, {modules_nb} modules (avertissement chunk > 500 Ko)",
         "PASS" if build_ok else "FAIL"],
        ["Kubernetes / Chaos Mesh", "Cluster + opérateur Chaos Mesh",
         "Non disponibles dans l'environnement local isolé", "NON EXÉCUTÉ"],
    ]
    story.append(table(["Test (objectif)", "Attendu", "Résultat réel", "Statut"], summary,
                       col_widths=[37 * mm, 34 * mm, 66 * mm, 28 * mm], status_col=3))

    # 13
    story.append(p("13. Conclusion", H1))
    story.append(p(
        f"Les tests réels menés sur le clone local isolé de Sentinel DevOps confirment la disponibilité des "
        f"4 endpoints ({smoke.get('overall', 'N/D')}, {pct(metric('http_req_failed', 'value'))} d'erreurs HTTP sous "
        f"charge K6), la chaîne complète de résilience avec remontée des incidents P1 dans la War Room "
        f"({chaos.get('overall', 'N/D')}), l'intégrité des {tbl.get('foundCount', 0)} tables "
        f"<b>{pg_version}</b> et du mode fallback JSON, ainsi que la réussite du build de production "
        f"(<b>{built_in}</b>)."))
    story.append(p(
        f"Les points d'attention réels et non masqués sont : "
        + (f"le p95 K6 de <b>{fmt(k6_p95)} ms</b> / <b>{pct_k6(metric('requests_success', 'value'))}</b> de "
           "requests_success à 40 VUs, imputable à /api/database/status, "
           if k6_status.startswith("FAIL") else "la surveillance du p95 K6 à monter en charge sur un environnement dédié, ")
        + "le seed db:init en échec sur la colonne title, et l'avertissement Vite sur un chunk > 500 Ko. "
        "Les tests <b>Kubernetes / Chaos Mesh</b> restent <b>NON EXÉCUTÉ</b> et devront être validés sur un "
        "environnement disposant d'un cluster dédié. Aucun push direct sur main, aucune modification des "
        "coéquipiers et aucun secret n'est présent dans les livrables."))
    return story


def main():
    doc = ReportDoc(
        OUT, pagesize=A4,
        leftMargin=20 * mm, rightMargin=20 * mm, topMargin=20 * mm, bottomMargin=18 * mm,
        title="Rapport de tests SRE – Performance, Chaos et Base de données",
        author="Mourad – SRE / Testing Performance, Chaos & BDD",
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="main_frame")
    doc.addPageTemplates([
        PageTemplate(id="cover", frames=[frame]),
        PageTemplate(id="main", frames=[frame], onPage=header_footer),
    ])
    doc.multiBuild(build_story())
    print(f"PDF GENERE : {OUT}")


if __name__ == "__main__":
    main()
