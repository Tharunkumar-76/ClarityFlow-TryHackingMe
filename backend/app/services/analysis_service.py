"""Deterministic, rule-based requirement analyser (explicitly NOT an LLM).
Every quote is a verbatim slice of a stored message with exact offsets. Source text is data only."""
from decimal import Decimal, InvalidOperation
import re

WORDS = {"zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "twelve": 12, "fifteen": 15, "twenty": 20}
LATER_PHASE = re.compile(r"\b(?:next year|after launch|phase\s*(?:2|two|ii)|second release|post[- ]launch|later phase|v2)\b", re.I)
LOCAL_NEG = re.compile(r"\b(?:no|without|exclude|do not (?:add|include|use)|don't (?:add|include|use)|not required|no need for)\s+(?:customer\s+|user\s+|any\s+)?$", re.I)
CURRENCY_MAP = {"$": "USD", "₹": "INR", "£": "GBP", "€": "EUR", "RS": "INR", "RS.": "INR"}


def _is_negated(seg, start):
    prefix = seg[:start]
    if (m := LOCAL_NEG.search(prefix)):
        return m.start(), m.group(0)
    return None


def _normalize_amount(raw_val, suffix=""):
    cleaned = raw_val.replace(",", "").strip()
    try:
        dec = Decimal(cleaned)
    except InvalidOperation:
        return None
    suf = (suffix or "").strip().lower()
    if suf == "k":
        dec *= Decimal("1000")
    elif suf.startswith("lakh"):
        dec *= Decimal("100000")
    norm = format(dec.normalize(), "f")
    if "." in norm:
        norm = norm.rstrip("0").rstrip(".") or "0"
    return norm
TENTATIVE = re.compile(r"\b(maybe|perhaps|possibly|probably|might|if (?:required|needed|possible)|around|approximately|something like|similar to|later|as soon as possible|asap|not sure|we'll see)\b", re.I)
NEGATION = re.compile(r"\b(don't|do not|no need|not required|without|won't|never)\b", re.I)
VAGUE = re.compile(r"\b(modern|clean|quickly|quick|simple|fast|professional|premium|user-friendly|easy|attractive|beautiful|soon)\b", re.I)
CUE = re.compile(r"\b(need|want|should|must|build|create|develop|add|include|use|require|launch|have|support|allow|let|display|show|integrate|contact|view|sell|book)\b", re.I)
INJECTION = re.compile(r"ignore (?:all |any )?(?:previous|prior|above)? ?instructions|system prompt|mark (?:every|all)\b.*\b(?:approved|accepted|confirmed)|you are now|disregard", re.I)
EXACT_DATE = re.compile(r"\b(\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b", re.I)
REL_TIME = re.compile(r"\b(next (?:week|month|quarter)|this (?:week|month)|within [^.!?]{1,25}(?:day|week|month)s?|\d+ (?:day|week|month)s?|deadline|launch[^.!?]{0,30}(?:month|week)|by [A-Z][a-z]+)\b", re.I)
PAGES = re.compile(r"\b(\d+|%s)(?:\s*(?:-|to)\s*(\d+|%s))?\s+pages?\b" % ("|".join(WORDS), "|".join(WORDS)), re.I)
num = lambda s: int(s) if s.isdigit() else WORDS[s.lower()]



SPLIT = re.compile(r"\s*(?:,(?!\d{3}\b)|;|\bbut\b|\bso\b|\band\b(?= (?:we|i|they|it|the|customers?|users?|maybe|perhaps|possibly|probably)\b))\s*", re.I)
INTEG = re.compile(r"\b(stripe|paypal|razorpay|google maps|whatsapp|mailchimp|firebase|twilio|openai|calendly|shopify|woocommerce|wordpress|zapier|square|paytm|phonepe)\b", re.I)
PAYMENT = {"stripe", "paypal", "razorpay", "square", "paytm", "phonepe"}
STORE = re.compile(r"\b(online store|e-?commerce(?: (?:web)?site)?|web ?shop|online shop|\bshop\b|\bstore\b)", re.I)
ARTIFACT = re.compile(r"\b(web ?site|landing page|portfolio|booking (?:system|app|platform)|mobile app|\bapp\b|dashboard|saas|platform|blog)\b", re.I)
PAGE2 = re.compile(r"\b(?:(maybe|around|about|approximately|roughly|probably|up to)\s+)?(\d+|%s)(?:\s*(?:-|to)\s*(\d+|%s))?\s+pages?\b" % ("|".join(WORDS), "|".join(WORDS)), re.I)
TIME2 = re.compile(r"\b(?:(?:launch|go live|ready|deliver(?:ed)?|finish(?:ed)?|done|live)[^.,;!?]{0,25}?)?(?:next (?:week|month|quarter)|this (?:week|month)|within [^.,;!?]{1,20}|in \d+ (?:days?|weeks?|months?)|tomorrow|end of (?:the )?(?:week|month|year))", re.I)
BUDGET = re.compile(r"(?:(?:around|about|approximately|up to)\s+)?(?:[₹$£€]\s?\d[\d,.]*\s?[kKlL]?|\brs\.?\s?\d[\d,.]*|\b\d[\d,.]*\s?(?:k|lakhs?|rupees|dollars|usd|inr|eur|gbp)\b)", re.I)
AUTH = re.compile(r"\b(log ?in|sign ?in|sign ?up|user accounts?|customer accounts?|accounts?|admin(?: dashboard| panel)?|roles?)\b", re.I)
ASSET = re.compile(r"\b(our logo|we have (?:a )?logo|we will (?:provide|send|supply)|you (?:will )?(?:provide|design|source|create)|brand guidelines|we have photos|photos? (?:are|will be)|logo)\b", re.I)
PHYSICAL = re.compile(r"\b(ship(?:ping)?|courier|physical|inventory|deliver(?:y)? (?:to|address)|clothes|furniture|food delivery)\b", re.I)


def _quote(msgs, mi, start, end, **kw):
    t = msgs[mi][start:end]
    while end < len(msgs[mi]) and msgs[mi][end] in ".!?" and end == start + len(t): t += msgs[mi][end]; end += 1
    return dict(verbatim_quote=t, start_offset=start, end_offset=end, source_index=mi, **kw)


def clauses(text):
    for m in re.finditer(r"[^.!?\n]+[.!?]?", text):
        s0, e0 = m.start(), m.end(); pos = s0
        for sp in list(SPLIT.finditer(text, s0, e0)) + [None]:
            end = sp.start() if sp else e0
            seg = text[pos:end]; lead = len(seg) - len(seg.lstrip()); seg = seg.strip()
            if len(seg) >= 4: yield pos + lead, pos + lead + len(seg), seg
            pos = sp.end() if sp else e0


def analyze_messages(msgs):
    reqs, flags, seen = [], [], set()
    def add(title, desc, status, priority="P2", q=None, reason="", category="functional"):
        key = (title.lower(), (q or {}).get("verbatim_quote"))
        if key in seen: return
        seen.add(key)
        r = dict(id=f"REQ-{len(reqs)+1:02d}", title=title[:120], description=desc, status=status, priority=priority, category=category, reason=reason, verbatim_quote=None, start_offset=None, end_offset=None, source_index=None)
        if q: r.update(q)
        reqs.append(r); return r
    state = lambda seg: ("unclear", f"Tentative term '{TENTATIVE.search(seg).group(0)}'") if TENTATIVE.search(seg) else (("unclear", f"Negation '{NEGATION.search(seg).group(0)}'") if NEGATION.search(seg) else ("confirmed", ""))
    has = dict(store=False, artifact=False, timeline=False, budget=False, asset=False, auth=False, pages=False, payment=False, products=False, physical=False)
    for mi, text in enumerate(msgs):
        for a, b, seg in clauses(text):
            if INJECTION.search(seg):
                flags.append(dict(message=mi, start=a, end=b, note="Instruction-like text treated as plain content; it cannot change status or approvals.")); continue
            used = False; st, why = state(seg); off = lambda m: (a + m.start(), a + m.end())
            if (m := STORE.search(seg)) and CUE.search(seg):
                has["store"] = True; used = True; add("Online store", "The client wants an online store.", st, "P2", _quote(msgs, mi, *off(m)), why, "scope")
            elif (m := ARTIFACT.search(seg)) and CUE.search(seg):
                has["artifact"] = True; used = True; add(m.group(0).strip().capitalize(), "Deliverable named by the client.", st, "P2", _quote(msgs, mi, *off(m)), why, "scope")
            for m in INTEG.finditer(seg):
                name = m.group(1); used = True
                neg = _is_negated(seg, m.start())
                if neg:
                    neg_start, _ = neg
                    add(f"Exclude {name.title()} {'payment ' if name.lower() in PAYMENT else ''}integration", "Explicit client exclusion.", "confirmed", "P2", _quote(msgs, mi, a + neg_start, a + m.end()), "Explicit exclusion", "exclusion")
                else:
                    has["payment"] |= name.lower() in PAYMENT
                    add(f"{name.title()} {'payment ' if name.lower() in PAYMENT else ''}integration", "Third-party integration requested.", st, "P2", _quote(msgs, mi, a, b) if len(seg) < 60 else _quote(msgs, mi, *off(m)), why, "integration")
            for m in PAGE2.finditer(seg):
                lo, hi = num(m.group(2)), num(m.group(3)) if m.group(3) else None; has["pages"] = used = True
                invalid_count = lo <= 0 or (hi is not None and hi <= 0)
                ok = not invalid_count and not m.group(1) and hi is None
                if invalid_count:
                    add("Page count", "Invalid or zero page count; an exact positive number is needed.", "unclear", "P1", _quote(msgs, mi, *off(m)), "Invalid page count (must be at least 1)", "scope")
                else:
                    add("Page count", f"Stated page count: {lo}." if ok else "Range or tentative count; an exact number is needed.", "confirmed" if ok else "unclear", "P1", _quote(msgs, mi, *off(m)), "" if ok else ("Range given" if hi else f"Tentative term '{m.group(1)}'"), "scope")
            if (m := EXACT_DATE.search(seg)): has["timeline"] = used = True; add("Delivery timeline", "Exact date stated.", "confirmed", "P1", _quote(msgs, mi, *off(m)), "", "schedule")
            elif (m := TIME2.search(seg)): has["timeline"] = used = True; add("Delivery timeline", "Only a relative time was given; an exact date is needed.", "unclear", "P1", _quote(msgs, mi, *off(m)), "Relative time expression", "schedule")
            if (m := BUDGET.search(seg)): has["budget"] = used = True; add("Project budget", "Budget stated.", "unclear" if re.search(r"around|about|approx|up to", m.group(0), re.I) else "confirmed", "P1", _quote(msgs, mi, *off(m)), "", "commercial")
            if (m := ASSET.search(seg)): has["asset"] = used = True; add("Asset ownership", "Client statement about who supplies assets.", st, "P2", _quote(msgs, mi, *off(m)), why, "responsibility")
            if (m := AUTH.search(seg)):
                neg = _is_negated(seg, m.start())
                if neg:
                    neg_start, _ = neg
                    has["auth"] = used = True
                    add("Exclude user accounts and roles", "Explicit client exclusion.", "confirmed", "P2", _quote(msgs, mi, a + neg_start, a + m.end()), "Explicit exclusion", "exclusion")
                elif CUE.search(seg):
                    has["auth"] = used = True
                    add("User accounts and roles", "Accounts or roles mentioned.", st, "P2", _quote(msgs, mi, *off(m)), why, "security")
            if re.search(r"\d+\s+products|catalog(?:ue)? of \d+", seg, re.I): has["products"] = used = True
            if PHYSICAL.search(seg): has["physical"] = True
            if not used and CUE.search(seg) and len(seg) > 14 and not re.fullmatch(r"(?:we |i )?(?:need|want) it(?: \w+)?[.!?]?", seg, re.I):
                add(seg.rstrip(".!? "), "Statement by the client." if st == "confirmed" else "Needs confirmation.", st, "P2", _quote(msgs, mi, a, b), why)
        seen_v = set()
        for m in VAGUE.finditer(text):
            w = m.group(0).lower()
            if w in seen_v: continue
            seen_v.add(w); add(f"Design/quality wording: '{w}'", "Subjective wording with several possible interpretations.", "unclear", "P3", _quote(msgs, mi, m.start(), m.end()), "Vague adjective", "design")
    full = "\n".join(msgs).lower()
    shop = has["store"] or bool(re.search(r"e-?commerce|checkout|\bsell\b|products", full)); web = shop or has["artifact"] or bool(re.search(r"web|site|landing", full))
    booking = bool(re.search(r"booking|appointment|reservation", full))
    if not has["timeline"]: add("Delivery deadline", "No deadline stated.", "missing", "P1", category="schedule")
    if web and not has["pages"]: add("Exact page count", "Number and names of pages not stated.", "missing", "P1", category="scope")
    if not has["budget"]: add("Project budget", "No budget stated.", "missing", "P1", category="commercial")
    if (web or re.search(r"\bapp\b", full)) and not has["asset"]: add("Asset ownership", "Who supplies logo, photos, product data and copy is not stated.", "missing", "P2", category="responsibility")
    if shop and not has["payment"] and not re.search(r"cash|card|upi|payment", full): add("Payment methods", "Applicable to an online store; none stated.", "missing", "P1", category="integration")
    if shop and not has["products"]: add("Product catalogue size", "Number of products affects the estimate.", "missing", "P1", category="scope")
    if shop and not has["physical"]: add("Product type: physical or digital", "Needed before asking about shipping. Not assumed.", "missing", "P2", category="scope")
    elif shop and has["physical"]: add("Shipping and tax requirements", "Physical goods were mentioned; regions and tax rules not stated.", "missing", "P2", category="scope")
    if (shop or booking or re.search(r"portal|dashboard|members|saas", full)) and not has["auth"]: add("User accounts and roles", "Relevant to this project type; not stated.", "missing", "P2", category="security")
    if (shop or booking) and not re.search(r"email|sms|notification", full): add("Notification requirements", "Relevant to orders or bookings; not stated.", "missing", "P3", category="functional")
    add("Acceptance criteria", "No measurable completion criteria stated.", "missing", "P2", category="acceptance")
    # Conflicts (across all messages)
    conflicts = []
    def conflict(title, desc, quotes):
        conflicts.append(dict(id=f"CON-{len(conflicts)+1:02d}", title=title, description=desc, quotes=quotes, requires_client_decision=True, material=True))
    amounts = {}
    for i, msg in enumerate(msgs):
        for line in msg.splitlines():
            if INJECTION.search(line) or not re.search(r"\b(budget|cap|capped)\b", line, re.I):
                continue
            for m in re.finditer(r"(?:(?P<unit>[$₹£€]|\b(?:USD|INR|EUR|GBP|Rs\.?))\s*(?P<val>\d[\d,]*(?:\.\d+)?)(?P<suf>\s*(?:k|lakhs?)\b)?|\b(?P<val2>\d[\d,]*(?:\.\d+)?)(?P<suf2>\s*(?:k|lakhs?))?\s*(?P<unit2>USD|INR|EUR|GBP)\b)", line, re.I):
                raw_unit = (m["unit"] or m["unit2"]).upper().rstrip(".")
                unit = CURRENCY_MAP.get(raw_unit, raw_unit)
                amount = _normalize_amount(m["val"] or m["val2"], m["suf"] or m["suf2"] or "")
                if amount is None:
                    continue
                quote = dict(message=i, quote=m[0])
                if unit in amounts and amounts[unit][0] != amount:
                    conflict("Budget figures differ", "Verify phase and whether the later figure replaces the first.", [amounts[unit][1], quote])
                    break
                amounts[unit] = (amount, quote)
    specs = []
    for mi, t in enumerate(msgs):
        for a, b, seg in clauses(t):
            phase = "Later" if LATER_PHASE.search(seg) else "Launch"
            for m in PAGES.finditer(seg):
                l_val = num(m.group(1))
                h_val = num(m.group(2)) if m.group(2) else l_val
                if l_val <= 0 or h_val <= 0:
                    continue
                abs_start = a + m.start()
                abs_end = a + m.end()
                specs.append((mi, m.group(0), abs_start, abs_end, l_val, h_val, phase))
    for i in range(len(specs)):
        for j in range(i + 1, len(specs)):
            (m1, q1, s1, e1, l1, h1, ph1), (m2, q2, s2, e2, l2, h2, ph2) = specs[i], specs[j]
            if ph1 == ph2 and (h1 < l2 or h2 < l1):
                conflict("Page count conflict", "Messages give incompatible page counts. The newest message does not override automatically.",
                         [dict(message=m1, quote=q1, start=s1, end=e1), dict(message=m2, quote=q2, start=s2, end=e2)])
    if re.search(r"cash[- ]only", full) and re.search(r"stripe|online payment|card payment|apple pay", full): conflict("Payment instructions conflict", "Cash-only and electronic payment are both mentioned.", [])
    if re.search(r"no (?:login|accounts?|sign[- ]?in)", full) and re.search(r"customer accounts?|user accounts?|log ?in", full.replace("no login", "")): conflict("Login conflict", "No-login and account features are both mentioned.", [])
    if re.search(r"\bstatic\b", full) and re.search(r"admin (?:dashboard|panel)|editable|cms", full): conflict("Static versus editable conflict", "A static site and an editable admin are both requested.", [])
    if conflicts:
        for r in reqs:
            if r["title"] == "Page count" and any("Page" in c["title"] for c in conflicts): r["status"] = "unclear"; r["reason"] = "Contradicted by another message"
    cnt = lambda s: sum(r["status"] == s for r in reqs)
    W = {"P1": 12, "P2": 6, "P3": 3}; deductions = []
    for r in reqs:
        if r["status"] != "confirmed": deductions.append(dict(requirement=r["id"], reason=f"{r['title']} is {r['status']}", points=W[r["priority"]]))
    for c in conflicts: deductions.append(dict(requirement=c["id"], reason=c["title"], points=15))
    score = max(0, 100 - sum(d["points"] for d in deductions))
    blockers = [r["title"] for r in reqs if r["priority"] == "P1" and r["status"] != "confirmed"]
    verified = sum(1 for r in reqs if r["verbatim_quote"] and msgs[r["source_index"]][r["start_offset"]:r["end_offset"]] == r["verbatim_quote"])
    status = "Needs Clarification" if conflicts or blockers else ("Ready" if cnt("confirmed") else "Not Ready")
    qs = [dict(id=f"Q-{i+1:02d}", priority=r["priority"], requirement_id=r["id"], question=f"Can you clarify: {r['title']}?" if r["status"] != "missing" else f"Please provide: {r['title']}.", context=r["description"], reason=r["reason"] or r["description"]) for i, r in enumerate(x for x in reqs if x["status"] != "confirmed")]
    qs += [dict(id=f"Q-{len(qs)+i+1:02d}", priority="P1", requirement_id=c["id"], question=f"{c['title']}: which statement is correct?", context=c["description"], reason="Contradiction") for i, c in enumerate(conflicts)]
    return dict(
        readiness_score=score,  # documented deduction formula, not an AI confidence
        readiness=dict(confirmed=cnt("confirmed"), unclear=cnt("unclear"), missing=cnt("missing"), conflicts=len(conflicts), critical_blockers=len(blockers), blockers=blockers, verified_evidence_anchors=verified, deductions=deductions, formula="100 minus 12 per unresolved P1, 6 per P2, 3 per P3, 15 per conflict (floor 0)"),
        readiness_status=status, requirements=reqs, conflicts=conflicts, security_flags=flags, analysis_mode="rule_based_local",
        brief=[dict(id="B-01", label="Confirmed scope", content="\n".join(r["title"] for r in reqs if r["status"] == "confirmed") or "To be confirmed")],
        checklist=[dict(id=f"D-{i+1:02d}", requirement_id=r["id"], description=r["title"], completed=False) for i, r in enumerate(x for x in reqs if x["status"] == "confirmed")],
        clarification_questions=qs)


def analyze_request(text: str) -> dict:
    return analyze_messages([text])
