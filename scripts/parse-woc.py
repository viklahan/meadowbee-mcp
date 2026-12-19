"""Parse the 2027 Words of the Champions (words-only PDF) into JSON.

Usage: python parse_woc.py <in.pdf> <out.json>
Output: {"source":..., "tiers": {"one_bee": [...], ...}} where each entry is
{"word", "variants", "marks" (asterisks printed per form), "page", optional "sourceNote"}

The list is copyrighted (The E.W. Scripps Company) and this repo is public: keep the PDF and
the JSON in data/private/ (gitignored). Requires: pip install pymupdf
Nothing is inferred: only what is printed. Lines we cannot classify are reported.
"""
import json, re, sys
import pymupdf as fitz

TIER_RE = re.compile(r'Difficulty Level:\s*(One|Two|Three) Bee')
TIER_KEY = {'One': 'one_bee', 'Two': 'two_bee', 'Three': 'three_bee'}
LETTER_RE = re.compile(r'^[A-Z]$')
# Prose lines on each tier's intro page: long, sentence-like.
def is_prose(t):
    return len(t) > 40 or t.endswith('.') or t.endswith('!') or 'asterisk' in t

def lines_of(page):
    out = []
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            t = ''.join(s['text'] for s in l['spans']).strip()
            if t:
                x0, y0, x1, y1 = l['bbox']
                out.append({'t': t, 'x': x0, 'cx': (x0 + x1) / 2, 'y': y0})
    return out

def main(src, dst):
    doc = fitz.open(src)
    tiers = {'one_bee': [], 'two_bee': [], 'three_bee': []}
    tier = None
    unclassified, pending_or = [], False
    for pno, page in enumerate(doc, start=1):
        ls = lines_of(page)
        for l in ls:
            m = TIER_RE.search(l['t'])
            if m:
                tier = TIER_KEY[m.group(1)]
        words = [l for l in ls if not TIER_RE.search(l['t']) and not is_prose(l['t'])
                 and not re.fullmatch(r'\d+', l['t'])]
        # Column = which third of the page the line's centre falls in.
        w = page.rect.width
        for l in words:
            l['col'] = min(2, int(l['cx'] / (w / 3)))
        words.sort(key=lambda l: (l['col'], round(l['y'], 1)))
        for l in words:
            t = l['t']
            if LETTER_RE.match(t):
                continue
            if tier is None:
                unclassified.append((pno, t)); continue
            entries = tiers[tier]
            if t.upper() == 'OR':
                pending_or = True; continue
            starts_or = t[:3].upper() == 'OR '
            is_variant = pending_or or starts_or
            pending_or = False
            if is_variant:
                v = t[3:].strip() if starts_or else t
                if not entries:
                    unclassified.append((pno, t)); continue
                entries[-1]['variants'].append(v)
                continue
            note = None
            m = re.match(r'^(.*?)\s*\((.+)\)$', t)
            if m:  # editor's note printed in the source, e.g. "bolivar (need to add)"
                t, note = m.group(1), m.group(2)
            variants = []
            if '/' in t:  # slash-joined alternates, e.g. "fractur/fraktur"
                t, *variants = [x.strip() for x in t.split('/')]
            e = {'word': t, 'variants': variants, 'page': pno}
            if note:
                e['sourceNote'] = note
            entries.append(e)
    # Asterisk flags (printed markers), stripped from the spelling itself.
    for entries in tiers.values():
        for e in entries:
            forms = [e['word']] + e['variants']
            e['marks'] = {f.rstrip('*'): len(f) - len(f.rstrip('*')) for f in forms}
            e['word'] = e['word'].rstrip('*')
            e['variants'] = [v.rstrip('*') for v in e['variants']]
            same = [v for v in e['variants'] if v == e['word']]
            if same:  # e.g. printed "criticized OR criticized*": keep as printed, flag it
                e['variants'] = [v for v in e['variants'] if v != e['word']]
                e['sourceNote'] = f"source prints an identical variant: '{same[0]}*'"
    json.dump({'source': 'Scripps 2027 Words of the Champions (words-only PDF)',
               'tiers': tiers}, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    counts = {k: len(v) for k, v in tiers.items()}
    print('counts', counts, 'total', sum(counts.values()))
    print('unclassified', unclassified[:20], len(unclassified))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
