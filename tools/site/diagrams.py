#!/usr/bin/env python3
"""Draws the architecture diagrams of the docs site as plain SVG files (site/assets/diagrams/).
Run: python3 tools/site/diagrams.py
Every diagram carries its own colours for light and dark, so it can be used as an image anywhere."""
from html import escape
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "site" / "assets" / "diagrams"

STYLE = """
:root { --bg:#ffffff; --ink:#172b4d; --soft:#505f79; --line:#8792a2; --frame:#c3cad5;
  --app:#e3f6ec; --app-s:#1f9d67; --atl:#e9f2ff; --atl-s:#0c66e4; --per:#f4f5f7; --per-s:#8c95a3;
  --ext:#fff4d1; --ext-s:#c99700; --sto:#f1edff; --sto-s:#6e5dc6; --ok:#1f845a; --warn:#a56a00; --bad:#c9372c; }
@media (prefers-color-scheme: dark) { :root { --bg:#0f1d2c; --ink:#e9eff6; --soft:#a9b7c7; --line:#7c8ea3; --frame:#3a4d63;
  --app:#12352a; --app-s:#3dd68c; --atl:#10294d; --atl-s:#6fb1ff; --per:#1a2838; --per-s:#7f92a8;
  --ext:#3a2e0c; --ext-s:#ffb020; --sto:#2a2350; --sto-s:#a99cf5; --ok:#3dd68c; --warn:#ffb020; --bad:#ff7a6b; } }
svg { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
.bg { fill: var(--bg); }
.t { fill: var(--ink); font-size: 17px; font-weight: 650; }
.s { fill: var(--soft); font-size: 13.5px; }
.m { fill: var(--soft); font-size: 12.5px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.h { fill: var(--ink); font-size: 22px; font-weight: 700; }
.fl { fill: var(--soft); font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.al { fill: var(--ink); font-size: 13px; paint-order: stroke; stroke: var(--bg); stroke-width: 6px; stroke-linejoin: round; }
.big { fill: var(--ink); font-size: 26px; font-weight: 700; }
.box { stroke-width: 1.6; }
.app { fill: var(--app); stroke: var(--app-s); } .atl { fill: var(--atl); stroke: var(--atl-s); }
.per { fill: var(--per); stroke: var(--per-s); } .ext { fill: var(--ext); stroke: var(--ext-s); } .sto { fill: var(--sto); stroke: var(--sto-s); }
.frame { fill: none; stroke: var(--frame); stroke-width: 1.6; stroke-dasharray: 7 6; }
.arr { fill: none; stroke: var(--line); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.dash { stroke-dasharray: 6 6; }
.head { fill: var(--line); }
.life { stroke: var(--frame); stroke-width: 1.6; stroke-dasharray: 3 6; }
.num { fill: var(--atl-s); } .numt { fill: var(--bg); font-size: 14px; font-weight: 700; }
.ok { fill: var(--ok); } .warn { fill: var(--warn); } .bad { fill: var(--bad); }
"""


class D:
    def __init__(self, name, w, h, title, desc):
        self.name, self.w, self.h, self.title, self.desc, self.o = name, w, h, title, desc, []

    def add(self, s):
        self.o.append(s)

    def text(self, x, y, s, cls="s", anchor="start"):
        self.add(f'<text x="{x}" y="{y}" class="{cls}" text-anchor="{anchor}">{escape(s)}</text>')

    def frame(self, x, y, w, h, label, lx=18):
        self.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="18" class="frame"/>')
        self.text(x + lx, y + 26, label, "fl")

    def box(self, x, y, w, h, title, lines=(), kind="app", mono=()):
        self.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" class="box {kind}"/>')
        self.text(x + 16, y + 28, title, "t")
        yy = y + 49
        for line in lines:
            self.text(x + 16, yy, line, "s"); yy += 19
        for line in mono:
            self.text(x + 16, yy, line, "m"); yy += 18

    def arrow(self, pts, label=None, lx=None, ly=None, dashed=False, both=False, anchor="middle"):
        d = "M" + " L".join(f"{x} {y}" for x, y in pts)
        self.add(f'<path d="{d}" class="arr{" dash" if dashed else ""}"/>')
        self._head(pts[-2], pts[-1])
        if both:
            self._head(pts[1], pts[0])
        if label:
            if lx is None:
                (x0, y0), (x1, y1) = pts[len(pts) // 2 - 1], pts[len(pts) // 2]
                lx, ly = (x0 + x1) / 2, (y0 + y1) / 2 - 7
            for k, part in enumerate(label.split("\n")):
                self.text(lx, ly + k * 17, part, "al", anchor)

    def _head(self, a, b):
        import math
        ang = math.atan2(b[1] - a[1], b[0] - a[0]); L, Wd = 11, 5
        p1 = (b[0] - L * math.cos(ang) + Wd * math.sin(ang), b[1] - L * math.sin(ang) - Wd * math.cos(ang))
        p2 = (b[0] - L * math.cos(ang) - Wd * math.sin(ang), b[1] - L * math.sin(ang) + Wd * math.cos(ang))
        self.add(f'<path d="M{b[0]} {b[1]} L{p1[0]:.1f} {p1[1]:.1f} L{p2[0]:.1f} {p2[1]:.1f} Z" class="head"/>')

    def num(self, x, y, n):
        self.add(f'<circle cx="{x}" cy="{y}" r="13" class="num"/>')
        self.text(x, y + 5, str(n), "numt", "middle")

    def save(self):
        OUT.mkdir(parents=True, exist_ok=True)
        body = "\n".join(self.o)
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}" role="img" aria-labelledby="t d">\n'
               f'<title id="t">{escape(self.title)}</title>\n<desc id="d">{escape(self.desc)}</desc>\n<style>{STYLE}</style>\n'
               f'<rect width="{self.w}" height="{self.h}" rx="16" class="bg"/>\n{body}\n</svg>\n')
        (OUT / f"{self.name}.svg").write_text(svg)
        print("wrote", self.name)


def problem():
    d = D("problem", 1200, 640, "The problem in one picture",
          "A mill makes steel and releases most of the CO2. A factory makes bolts from it. A buyer in Europe imports the bolts and pays for the CO2. For the sample order the bill is EUR 40,848 with no proof and EUR 14,067 with checked figures from the factory and one mill.")
    y, w, h = 40, 300, 112
    xs = [40, 450, 860]
    who = [("A mill makes the steel", ["Melting the metal releases", "most of the CO2."], "ext"),
           ("A factory makes the bolts", ["It buys that steel and burns", "a little fuel of its own."], "app"),
           ("A buyer in Europe imports", ["For imports since 2026 this", "buyer owes the EU for the CO2."], "atl")]
    for x, (t, ls, k), n in zip(xs, who, (1, 2, 3)):
        d.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" class="box {k}"/>')
        d.num(x + 26, y + 29, n)
        d.text(x + 48, y + 35, t, "t")
        for j, line in enumerate(ls):
            d.text(x + 16, y + 68 + j * 20, line, "s")
    d.arrow([(342, 72), (448, 72)], "steel", 395, 62)
    d.arrow([(752, 72), (858, 72)], "bolts", 805, 62)
    d.arrow([(858, 122), (752, 122)], "how much\nCO2?", 805, 143, dashed=True)
    d.arrow([(448, 122), (342, 122)], "how much\nCO2?", 395, 143, dashed=True)
    d.text(40, 226, "The buyer's CO2 bill for the same 100 tonnes of bolts", "h")
    full = 760
    rows = [("Nobody can prove the CO2", 40848, "ext", "The EU assumes a high value and adds 10% on top."),
            ("The factory and one mill can prove it", 14067, "app", "Their real figures count once an accredited verifier has checked them. The second mill stays on the EU's high value.")]
    yy = 268
    for name, eur, kind, note in rows:
        wbar = round(full * eur / 40848)
        d.text(40, yy, name, "t")
        d.add(f'<rect x="40" y="{yy + 14}" width="{wbar}" height="46" rx="8" class="box {kind}"/>')
        d.text(40 + wbar + 18, yy + 46, f"EUR {eur:,}", "big")
        d.text(40, yy + 82, note, "s")
        yy += 124
    d.add('<rect x="40" y="506" width="1120" height="68" rx="12" class="box per"/>')
    d.text(60, 534, "The hard part is asking every mill, on time, and keeping the proof.", "t")
    d.text(60, 556, "Carbon Desk runs that work in Jira: one task per missing figure, a private form for each mill, and the bill recalculated as proof arrives.", "s")
    d.text(40, 612, "Sample order: hex bolts made in India, 2026. EU values and price are official; the factory and mill figures are illustrative.", "s")
    d.save()


def overview():
    d = D("overview", 1200, 770, "Carbon Desk: the parts",
          "People at the top use four doors into one Forge app. The app's backend holds the services, the calculation engine and the official EU data, and uses Jira, Forge storage and a scheduled trigger.")
    cols = [40, 330, 620, 910]; w = 250
    people = [("Exporter's team", ["in Jira, on a computer", "or a phone"], "per"), ("Supplier (a mill)", ["no Jira account,", "opens a private link"], "per"),
              ("EU buyer", ["gets the data sheet", "with the proof trail"], "per"), ("Rovo chat, MCP clients", ["through Rovo and the", "Atlassian MCP server"], "atl")]
    for x, (t, ls, k) in zip(cols, people):
        d.box(x, 30, w, 92, t, ls, k)
    d.frame(20, 160, 1160, 400, "Carbon Desk: one Forge app", lx=165)
    doors = [("Screens", ["Custom UI: the app page", "and the work item panel"], ["globalPage, issuePanel"]),
             ("Supplier form", ["A public page for one", "supplier and one request"], ["webtrigger"]),
             ("Data sheet", ["PDF and CSV, attached", "to the Jira work item"], ["services/report, services/pdf"]),
             ("Agent tools", ["Six tools: four read,", "two add, after a yes"], ["rovo:agent, action, rovo:mcp"])]
    for x, (t, ls, m) in zip(cols, doors):
        d.box(x, 200, w, 112, t, ls, "app", m)
    for i, x in enumerate(cols):
        cx = x + w / 2
        if i == 2:
            d.arrow([(cx, 200), (cx, 124)])
        else:
            d.arrow([(cx, 122), (cx, 198)])
    d.add('<rect x="40" y="356" width="1120" height="176" rx="12" class="box app"/>')
    d.text(56, 384, "Backend: Forge functions (Node.js 22)", "t")
    d.text(56, 404, "The same code serves the screens, the form, the reminder, the agent and the tests.", "s")
    inner = [(56, 330, "Services", ["requests, suppliers, products,", "results, reports, reminders"], "per"),
             (410, 330, "Calculation engine", ["plain JavaScript, no Forge imports,", "tested on the Commission's examples"], "per"),
             (764, 380, "Official EU data, bundled", ["10,910 default values, 570 benchmark", "codes, from the Commission's workbooks"], "ext")]
    for x, ww, t, ls, k in inner:
        d.box(x, 420, ww, 96, t, ls, k)
    d.arrow([(386, 468), (408, 468)]); d.arrow([(740, 468), (762, 468)])
    for x in cols:
        d.arrow([(x + w / 2, 312), (x + w / 2, 354)])
    d.frame(20, 600, 1160, 150, "Atlassian platform")
    plat = [(40, 350, "Jira", ["work items, tasks, comments,", "attachments, permissions (REST API)"]),
            (425, 350, "Forge storage", ["key-value records; only the hash", "of a supplier link is kept"]),
            (810, 350, "Scheduled trigger", ["runs the reminder once a day;", "comments on tasks close to due"])]
    for x, ww, t, ls in plat:
        d.box(x, 640, ww, 92, t, ls, "atl")
    d.arrow([(215, 532), (215, 638)], both=True); d.arrow([(600, 532), (600, 638)], both=True); d.arrow([(985, 638), (985, 534)])
    d.save()


def request_flow():
    d = D("request-flow", 1200, 520, "The life of one buyer request",
          "Eight steps from the buyer's question to the data sheet: create the request, one task per data owner, collect data, check and accept, calculate, act, hand over.")
    steps = [("Buyer asks", ["An EU buyer asks for the", "carbon number of an order."], "per"),
             ("Create a request", ["One Jira work item, created", "as the signed-in user."], "app"),
             ("One task per owner", ["Fuel, tonnes produced, and", "one task for each supplier."], "atl"),
             ("Collect the data", ["The team enters its own.", "Suppliers get a private link."], "app"),
             ("Check and accept", ["Proof sits on the Jira task.", "A person accepts or returns it."], "atl"),
             ("See the number", ["Three figures, each labelled", "estimate or declarable."], "app"),
             ("Act on it", ["Actions ranked by euro per", "tonne become Jira tasks."], "atl"),
             ("Hand over", ["PDF and CSV data sheet", "for the buyer, with proof."], "per")]
    xs = [40, 330, 620, 910]; w, h = 250, 118
    pos = [(xs[i], 70) for i in range(4)] + [(xs[3 - i], 320) for i in range(4)]
    for n, ((x, y), (t, ls, k)) in enumerate(zip(pos, steps), 1):
        d.box(x, y, w, h, "", ls and [], k)
        d.num(x + 28, y + 30, n)
        d.text(x + 50, y + 36, t, "t")
        for j, line in enumerate(ls):
            d.text(x + 16, y + 68 + j * 20, line, "s")
    for i in range(3):
        d.arrow([(xs[i] + w, 129), (xs[i + 1] - 2, 129)])
        d.arrow([(xs[3 - i], 379), (xs[2 - i] + w + 2, 379)])
    d.arrow([(xs[3] + w / 2, 188), (xs[3] + w / 2, 318)])
    d.text(xs[3] + w / 2 - 14, 258, "data comes in", "al", "end")
    d.text(40, 478, "A daily reminder comments on open tasks 7, 3, 1 and 0 days before the due date, and on supplier answers that wait for a check.", "s")
    d.save()


def supplier_form():
    d = D("supplier-form", 1200, 860, "How a supplier answers without a Jira account",
          "A sequence between the supplier, a team member, Carbon Desk and Jira: a private link is made, the supplier opens the form and sends a figure and proof, the server checks it and files it on the Jira task, and a person accepts it.")
    lanes = [(150, "Supplier", "phone, no account", "per"), (450, "Team member", "in Carbon Desk", "per"), (750, "Carbon Desk", "Forge functions", "app"), (1050, "Jira", "the supplier's task", "atl")]
    for x, t, s, k in lanes:
        d.add(f'<rect x="{x - 110}" y="24" width="220" height="62" rx="12" class="box {k}"/>')
        d.text(x, 50, t, "t", "middle"); d.text(x, 70, s, "s", "middle")
        d.add(f'<line x1="{x}" y1="86" x2="{x}" y2="836" class="life"/>')
    S, T, C, J = 150, 450, 750, 1050
    y = 130
    def msg(a, b, n, label, dashed=False):
        nonlocal y
        d.arrow([(a, y), (b, y)], dashed=dashed)
        d.num(min(a, b) + 22, y - 20, n)
        d.text(min(a, b) + 44, y - 15, label, "al")
        y += 74
    def self_note(x, n, lines):
        nonlocal y
        d.add(f'<rect x="{x - 200}" y="{y - 30}" width="400" height="{22 + 19 * len(lines)}" rx="10" class="box sto"/>')
        d.num(x - 178, y - 8, n)
        for k, line in enumerate(lines):
            d.text(x - 156, y - 8 + k * 19, line, "s")
        y += 30 + 19 * len(lines) + 16
    msg(T, C, 1, "Ask the supplier: make a private link")
    self_note(C, 2, ["A random 256-bit token. Only its SHA-256 hash", "is stored. The link expires after 21 days."])
    msg(T, S, 3, "Sends the link by email or chat (outside the app)", dashed=True)
    msg(S, C, 4, "Opens the link. Token hash and expiry are checked")
    msg(C, S, 5, "The form: strict content policy, nothing about other suppliers")
    msg(S, C, 6, "Figure, production route, verified or not, proof file")
    self_note(C, 7, ["Checked again on the server: ranges, official", "country and route lists, file type and size."])
    msg(C, J, 8, "Comment and proof file, as the app")
    msg(T, C, 9, "Accept this figure (or return it)")
    msg(C, J, 10, "Task done. The number is recalculated")
    d.save()


def numbers():
    d = D("three-figures", 1200, 600, "Three figures for one order",
          "For the sample order of 100 tonnes of bolts: EUR 40,848 with no data, EUR 29,781 with the factory's own data, EUR 14,067 if supplier figures are verified.")
    d.text(40, 50, "certificates per tonne  =  embedded emissions (SEE)  −  free allocation (SEFA)", "h")
    d.text(40, 80, "cost  =  certificates per tonne  ×  tonnes  ×  certificate price (EUR 82.32, Q3 2026)", "s")
    rows = [("With no data (EU default)", 40848, "ext", ["Nothing from the factory. The EU default value for the", "good and the country, plus the 10% mark-up for 2026."], "What the buyer pays today"),
            ("With your data (estimate)", 29781, "atl", ["The factory's own fuel and tonnes. Supplier figures only if", "verified and accepted. The EU default for every other input."], "Counts once your own data is verified"),
            ("If supplier figures are verified", 14067, "app", ["As above, plus the suppliers' figures as if they", "had been verified. Shown as a what-if only."], "Never presented as declarable")]
    y = 130; full = 620
    for name, eur, kind, ls, tag in rows:
        wbar = round(full * eur / 40848)
        d.text(40, y + 4, name, "t")
        d.add(f'<rect x="40" y="{y + 16}" width="{wbar}" height="44" rx="8" class="box {kind}"/>')
        d.text(40 + wbar + 16, y + 47, f"EUR {eur:,}", "big")
        for k, line in enumerate(ls):
            d.text(40, y + 84 + k * 19, line, "s")
        d.text(900, y + 45, tag, "al")
        y += 142
    d.text(40, 572, "Sample order: 100 t of hex bolts (CN 7318 15 88), made in India, 2026. EU values are official; the factory and supplier figures are illustrative.", "s")
    d.save()


def agent():
    d = D("agent-mcp", 1200, 600, "The Rovo agent and the MCP tools",
          "A person in Rovo chat and an outside MCP client both reach the same six tools, which call the same services and engine as the screens.")
    d.box(40, 50, 270, 92, "Person in Rovo chat", ["asks in plain words, inside", "the Jira site"], "per")
    d.box(40, 330, 270, 92, "Outside MCP client", ["another agent or assistant,", "signed in with OAuth"], "per")
    d.box(380, 50, 270, 92, "Rovo agent: Carbon Desk", ["instructions and a skill; it must", "use the tools for every figure"], "atl", ["rovo:agent, rovo:skill"])
    d.box(380, 330, 270, 110, "Atlassian MCP server", ["off until a site administrator", "turns the tools on"], "atl", ["rovo:mcp"])
    d.arrow([(310, 96), (378, 96)]); d.arrow([(310, 376), (378, 376)])
    d.frame(710, 30, 450, 430, "Six tools (Forge actions)")
    tools = [("list-carbon-requests", "what is open, due and missing", "app"), ("explain-carbon-request", "one request: figures, tasks, actions", "app"),
             ("eu-default-lookup", "what the EU assumes for a code", "app"), ("what-if-supplier-figure", "a calculation; saves nothing", "app"),
             ("create-carbon-task", "writes: only after a clear yes", "ext"),
             ("add-supplier", "writes: only after a clear yes", "ext")]
    for k, (name, what, kind) in enumerate(tools):
        yy = 70 + k * 64
        d.add(f'<rect x="730" y="{yy}" width="410" height="54" rx="10" class="box {kind}"/>')
        d.text(746, yy + 23, name, "m"); d.text(746, yy + 43, what, "s")
    d.arrow([(650, 96), (708, 96)]); d.arrow([(650, 376), (708, 376)])
    d.box(380, 490, 780, 84, "The same services and engine as the screens", ["Jira permissions of the asking person apply. Every figure comes from the calculation, never from the model."], "app")
    d.arrow([(935, 460), (935, 488)])
    d.save()


def pipeline():
    d = D("pipeline", 1200, 420, "From an issue to the judges' install",
          "Issue, branch and pull request; CI runs lint and 190+ tests; merging deploys the development environment; production is deployed only by an explicit command.")
    steps = [("Issue", ["every change starts", "as a GitHub issue"], "per"), ("Branch and PR", ["never a commit", "straight to main"], "per"),
             ("CI", ["ESLint and 190+ tests,", "screens included"], "atl"), ("Merge to main", ["squash merge when", "the checks are green"], "per")]
    xs = [40, 330, 620, 910]
    for x, (t, ls, k) in zip(xs, steps):
        d.box(x, 40, 250, 96, t, ls, k)
    for i in range(3):
        d.arrow([(xs[i] + 250, 88), (xs[i + 1] - 2, 88)])
    steps2 = [("Deploy development", ["build the screens, forge lint,", "forge deploy, upgrade the install"], "app"),
              ("Smoke check", ["a self-test inside Forge on a", "real Jira site, form upload included"], "app"),
              ("Deploy production", ["only by an explicit command;", "never automatic"], "ext"),
              ("Sharing link", ["the installation link the", "judges use"], "atl")]
    for x, (t, ls, k) in zip(reversed(xs), steps2):
        d.box(x, 230, 250, 96, t, ls, k)
    d.arrow([(1035, 136), (1035, 228)])
    d.text(1021, 188, "GitHub Actions", "al", "end")
    for i in range(3):
        d.arrow([(xs[3 - i], 278), (xs[2 - i] + 252, 278)])
    d.text(40, 380, "The Atlassian token lives only in GitHub's secret store. Each pipeline run posts its result to a log issue with secrets scrubbed.", "s")
    d.save()


if __name__ == "__main__":
    for f in (problem, overview, request_flow, supplier_form, numbers, agent, pipeline):
        f()
