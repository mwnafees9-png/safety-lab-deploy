import re, sys, warnings, hashlib, collections
warnings.filterwarnings("ignore")
from pypdf import PdfReader
SDD = "PET-SDD-0001_Petrel_BW-250_Architecture_and_SDD.pdf"
NEG = re.compile(r"(does not|do not|not state|never state|no .{0,30}appears|omission is deliberate|"
                 r"is not this document|stops where|deliberately|not contain|not tell you|"
                 r"what it therefore does not)", re.I)
def text(p): return "".join((pg.extract_text() or "") + "\n" for pg in PdfReader(p).pages)
def scan(t, pat):
    hits = list(re.finditer(pat, t, re.I)); real = [m for m in hits if not NEG.search(t[max(0,m.start()-320):m.start()+60])]
    return real, len(hits) - len(real)
checks = [
    ("severity words (scale naming only)", r"\b(catastrophic|hazardous|major|minor|no safety effect)\b", 6),
    ("probability targets", r"\b\d(\.\d+)?\s*[eE]\s*-\s*\d+\b|\bper flight hour\b|\bextremely (remote|improbable)\b|\bimprobable\b", 0),
    ("DAL assignments", r"\bDAL\b|\bdevelopment assurance level\b|\blevel [ABCDE]\b", 1),
    ("shall statements", r"\bshall\b", 0),
    ("failure condition ids", r"\bFC[-_ ]?\d+\b|\bFHA[-_ ]?\d+\b", 0),
    ("requirement ids", r"\bREQ[-_ ]?\d+\b|\bSR[-_ ]?\d+\b", 0),
    ("time commitments", r"\bwithin \d+\s*(second|minute)|\bfor \d+\s*(second|minute)s?\b|\b\d+\s*seconds?\b", 0),
    ("tolerance claims", r"\bfail[- ]safe\b|\bsingle point of failure\b|\btolerant to\b|\bno single failure\b|\bfailure condition\b", 2),
    ("company or programme names", r"\b(JetZero|Jet Zero|Boeing|Airbus|Radia|Electra|Sarla)\b", 0),
]
t = text(SDD); n = len(PdfReader(SDD).pages)
print("pages/chars/md5: %d / %d / %s" % (n, len(t), hashlib.md5(open(SDD,'rb').read()).hexdigest()))
bad = 0
for label, pat, allow in checks:
    real, dec = scan(t, pat); ok = len(real) <= allow; bad += 0 if ok else 1
    print("  %-36s %3d  %s%s" % (label, len(real), "OK" if ok else "FAIL", ("  [%d declared]" % dec) if dec else ""))
    if not ok or (allow and real):
        for m in real: print("      ...%s..." % t[max(0,m.start()-80):m.start()+60].replace("\n"," "))
for ch in ("\u2014", "\u2013"):
    if ch in t: print("  em/en dash present"); bad += 1
# parser: replicate _decompSectionChecklist
re1 = re.compile(r"(?:^|[^0-9.])(\d{1,2}\.\d{1,2})(?!\.\d|\d)\s+([A-Z][A-Za-z][\w\-&/() ,\u2013\u2014'\u2019]{3,60}?)(?=\s{2,}|[.:;\n]|$)", re.M)
NF = re.compile(r"purpose|introduction|scope|reference|acronym|abbreviation|definition|glossar|revision|document|overview|inventory|matrix|certification|mission|configuration|characteristic|concept|basis|appendix|assumption", re.I)
by = collections.OrderedDict()
for m in re1.finditer(t):
    sec, title = m.group(1), re.sub(r"\s+", " ", m.group(2).strip())
    c = re.match(r"^(.*?\([A-Z][A-Z0-9]{1,5}\))", title)
    if c: title = c.group(1)
    if NF.search(title): continue
    code = re.search(r"\(([A-Z][A-Z0-9]{1,5})\)\s*$", title)
    key = code.group(1) if code else title.lower()
    g = by.setdefault(key, {"title": title, "secs": [], "coded": bool(code)})
    if sec not in g["secs"]: g["secs"].append(sec)
groups = list(by.values())
if sum(g["coded"] for g in groups) >= 3: groups = [g for g in groups if g["coded"] or len(g["secs"]) > 1]
coded = [g for g in groups if g["coded"]]
print("parser groups: %d (coded %d)" % (len(groups), len(coded)))
for g in groups:
    if not g["coded"] or len(g["secs"]) != 2: print("   check:", g["title"], g["secs"])
sys.exit(1 if bad else 0)
