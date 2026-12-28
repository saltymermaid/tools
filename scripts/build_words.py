"""Build words/words.js from open word lists.

SCOWL (how common a word is) x WordNet (part of speech), minus crude words and slurs.
Get the sources into an empty folder, then run this with that folder's path:

    npm pack wordnet-db@3.1.14 wordlist-english@1.2.1 naughty-words@1.2.0
    mkdir wn en nw
    tar xzf wordnet-db-*.tgz -C wn; tar xzf wordlist-english-*.tgz -C en; tar xzf naughty-words-*.tgz -C nw
    python3 -I scripts/build_words.py <folder>
"""
import collections, json, pathlib, re, sys

src = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / "words" / "words.js"
dic = src / "wn/package/dict"

# 1 = everyday, 2 = familiar, 3 = unusual (SCOWL size bands)
TIERS = {10: 1, 20: 1, 35: 1, 40: 2, 50: 2, 55: 3, 60: 3, 70: 3}
tier = {}
for band, t in TIERS.items():
    for kind in ("english", "american"):
        for w in json.loads((src / f"en/package/{kind}-words-{band}.json").read_text()):
            if re.fullmatch(r"[a-z]{3,14}", w):
                tier.setdefault(w, t)

# How often each word is used as each part of speech, from WordNet's tagged texts.
POS = {"1": "n", "2": "v", "3": "a", "4": "r", "5": "a"}
uses = collections.defaultdict(collections.Counter)
senses = collections.defaultdict(collections.Counter)
for line in (dic / "index.sense").read_text().splitlines():
    key, _, _, count = line.split()
    lemma, rest = key.split("%")
    uses[lemma][POS[rest[0]]] += int(count)
    senses[lemma][POS[rest[0]]] += 1

blocked = {w.lower() for w in json.loads((src / "nw/package/en.json").read_text())}
flag = re.compile(r"slur|obscene|(offensive|derogatory|disparaging|insulting|vulgar)\W+(\w+ )?(term|name|word)", re.I)
for f in ("noun", "verb", "adj", "adv"):
    for line in (dic / f"data.{f}").read_text().splitlines():
        if line.startswith("  "):
            continue
        head, gloss = line.split(" | ", 1)
        if flag.search(gloss):
            parts = head.split()
            n = int(parts[3], 16)
            blocked |= {re.sub(r"\(.*", "", parts[4 + 2 * i]).lower() for i in range(n)}
# Nobody wants to type these every morning.
blocked |= set("""rape rapist raper molest molester incest incestuous suicide suicidal genocide nazi nazism
holocaust lynch lynching pedophile pedophilia paedophile paedophilia necrophilia bestiality slave slavery enema
feces faeces fecal faecal excrement diarrhea diarrhoea pus vomit penis penile vagina vaginal vulva
scrotum testicle testis genitals genital genitalia rectum rectal foreskin semen sperm turd shitty piss pissed
pisser fart retard retarded retardate cripple spastic mulatto harlot whore strumpet prostitute coitus copulate
copulation fornicate fornication masturbate masturbation orgasm sodomy sodomize sodomite erection condom
syphilis gonorrhea herpes tumor tumour cancer cancerous corpse cadaver torture torturer behead decapitate""".split())
stem = re.compile(r"fuck|shit|cunt|nigg|fagg|whor|rapis|masturb|fornicat|pedophil|incest")

groups = collections.defaultdict(list)
for w, t in tier.items():
    if w not in uses or w in blocked or stem.search(w):
        continue
    if w.endswith("s") and w[:-1] in blocked:
        continue
    c = uses[w] if sum(uses[w].values()) else senses[w]
    top = max(c.values())
    kinds = "".join(p for p in "nvar" if c[p] and c[p] >= top * 0.25)
    groups[f"{t}{kinds}"].append(w)

data = {k: " ".join(sorted(v)) for k, v in sorted(groups.items())}
out.write_text(
    "// Made by scripts/build_words.py. Key = how common (1 everyday, 2 familiar, 3 unusual)\n"
    "// + parts of speech (n noun, v verb, a adjective, r adverb).\n"
    f"window.WORDS = {json.dumps(data, indent=0)};\n")
by = collections.Counter()
for k, v in groups.items():
    by[k[0]] += len(v)
    for p in k[1:]:
        by[p] += len(v)
print(sum(map(len, groups.values())), dict(by), out.stat().st_size, "bytes")
