"""What a brief really says, worked out without a model.

Small language models follow a story well and follow rules badly: they paraphrase the
words beside a number, stop in the middle of a sentence, copy an instruction into the
film, or invent a subject for a brief that has none. These helpers let code settle or
catch such things. They compare words, not meaning: they find a line that has nothing to
do with the brief, not a line that is wrong about it. The word lists and endings are
English: callers ask ``english`` first and leave copy in other languages alone, because a
wrong objection costs a good line.
"""
from __future__ import annotations

import re

FUNCTION_WORDS = frozenset("""a an the and or but nor so yet if then than that this these those there here it its i me my
we us our you your he him his she her they them their who whom whose which what when where why how is am are was were be
been being do does did done has have had having will would shall should can could may might must not no yes of to in on
at by for from with without into onto over under after before between through during about against up down out off as
because while until since also just only very really too more most much many some any each every all both few other such
own same again once per via etc""".split())
# Words about making a video or praising it: a brief made only of these has no subject.
PRODUCTION_WORDS = frozenset("""video videos film films movie clip clips reel reels short shorts animation animated motion
graphic graphics promo promos promotion advert advertisement ad ads commercial teaser tease trailer explainer spot intro
content post story script brief attached attachment document file link below above version format vertical horizontal
square landscape portrait widescreen second seconds sec minute minutes length long caption captions subtitle subtitles
voice voiceover narration tone music soundtrack sound song beat colour colours color colors font fonts text logo style
styles look looks feel vibe mood energy energetic instagram tiktok youtube linkedin facebook social media scroll follower
followers like likes view views viewer viewers audience engagement engaging make makes making made create creates creating
produce turn give gives get gets need needs want wants keep please help thing things something anything everything stuff
somebody someone everybody everyone people amazing awesome cool epic viral cinematic beautiful gorgeous stunning great
good better best nice perfect premium luxury professional quality modern trendy fresh bold clean slick sleek dynamic
exciting fun funny powerful catchy unique special incredible fantastic wow pop love loves new next month week year day
today tomorrow later soon now brand brands branded product products service services company business client clients
customer customers market team launch launching launches tell show say know high low big small loads lots stops stop use
using one two three really kind sort idea ideas""".split())
CLAUSE = re.compile(r"[.;:!?,\n()\u2013\u2014\"\u201c\u201d]")
BREAKS = {"and", "because", "so", "but", "which", "when", "while", "although", "if", "since", "until"}
# A line never ends on these; on the wider set it does so rarely that only a line cut at its limit is suspect.
OPEN_ENDS = frozenset("a an the and or but because which whose your our my their every into than if".split())
WORD = re.compile(r"[^\W\d_]+(?:['\u2019][^\W\d_]+)?", re.UNICODE)


def _stem(word: str) -> str:
    word = re.sub(r"['\u2019]s?$", "", word.lower())
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        word = word[:-1]
    return word[:4]


def _base(word: str) -> str:
    """A word without its inflection: stricter than ``_stem``, so a made-up name does not pass as its root."""
    word = re.sub(r"['\u2019]s?$", "", word.lower())
    word = re.sub(r"ies$", "y", word)
    root = re.sub(r"(?:ings?|ed|ers?|es|s|ly)$", "", word)
    root = root if len(root) >= 3 else word
    return re.sub(r"(.)\1$", r"\1", root.removesuffix("e")) if len(root) > 3 else root


def subject_words(text: str) -> set[str]:
    """Stems of the words that carry a subject: no function words, no talk about the video itself."""
    return {_stem(w) for w in WORD.findall(text)
            if (len(w) > 2 or w.isupper() and len(w) == 2) and w.lower() not in FUNCTION_WORDS
            and w.lower() not in PRODUCTION_WORDS}


def english(text: str) -> bool:
    """Whether enough of a text is English function words for these checks to judge it."""
    words = [w.lower() for w in WORD.findall(text)]
    return bool(words) and sum(w in FUNCTION_WORDS for w in words) >= 0.2 * len(words)


def shares_subject(text: str, brief: str) -> bool:
    return bool(subject_words(text) & subject_words(brief))


def foreign_words(text: str, brief: str) -> list[str]:
    """Words of a line that the brief does not use in any form."""
    known = {_base(w) for w in WORD.findall(brief)}
    return [w for w in WORD.findall(text) if len(w) > 2 and w.lower() not in FUNCTION_WORDS and _base(w) not in known]


def _trimmed(words: list[str]) -> list[str]:
    while words and words[-1].lower().strip("'\u2019") in FUNCTION_WORDS:
        words = words[:-1]
    return words


def clip(text: str, limit: int) -> str:
    """The longest start of ``text`` within ``limit`` that does not end on a function word."""
    words, kept = text.split(), []
    for word in words:
        if len(" ".join([*kept, word])) > limit:
            break
        kept.append(word)
    return " ".join(kept if len(kept) == len(words) else _trimmed(kept)).rstrip(",;:")


def stops_short(text: str, limit: int | None = None) -> bool:
    """Whether a line breaks off in the middle of a sentence."""
    if text.rstrip()[-1:] in ".!?\u2026\"\u201d":
        return False
    words = WORD.findall(text)
    if len(words) < 2:
        return False
    last = words[-1].lower()
    return last in OPEN_ENDS or bool(limit and len(text) >= limit - 2 and last in FUNCTION_WORDS)


def cut_word(text: str, brief: str) -> str | None:
    """The brief's word that a line's last word is missing the end of: "Northbay Counci" for "Council"."""
    words = WORD.findall(text)
    if not words or len(words[-1]) < 4:
        return None
    last, known = words[-1], set(WORD.findall(brief))
    if last.lower() in {w.lower() for w in known}:
        return None
    return next((w for w in sorted(known) if w[0].isupper() and w.lower().startswith(last.lower())
                 and len(w) - len(last) <= 2 and _base(w) != _base(last)), None)


def stated(brief: str, *labels: str, limit: int = 60) -> str | None:
    """What the brief gives after an explicit label, exactly as written: "Button: Borrow a packet."."""
    names = "|".join(re.escape(label) for label in labels)
    match = re.search(rf"(?:^|[.!?;\n]\s*)(?:the\s+)?(?:{names})\s*:\s*([^\n]+?)(?=[.!?;]?\s*(?:$|\n)|[.!?;]\s)", brief, re.I)
    value = match and match.group(1).strip().strip("\"\u201c\u201d'").strip()
    return value if value and len(value) <= limit else None


def countable(brief: str, limit: int = 48) -> list[dict]:
    """Numbers worth a shot of their own: ``value``, ``unit`` and the words right after it, exactly as written.

    Times, ages in compounds (12-year-old), ordinals and numbers with nothing after them are left out.
    """
    from videogenome.fill import NUMBER_WORDS, NUMERAL
    found: list[dict] = []
    spelled = re.compile(r"\b(" + "|".join(w for w, n in NUMBER_WORDS.items() if 3 <= n <= 90) + r")\b", re.I)
    places = [(m.start(), m.end(), float(re.sub(r"[,\u202f\u00a0 ]", "", m.group(0))), 0) for m in NUMERAL.finditer(brief)]
    places += [(m.start(), m.end(), float(NUMBER_WORDS[m.group(0).lower()]), 1) for m in spelled.finditer(brief)]
    for start, end, value, order in sorted(places, key=lambda p: (p[3], p[0])):
        rest = brief[end:]
        if re.match(r"[-:/]\w|(?:st|nd|rd|th)\b|\s?(?:am|pm|a\.m|p\.m|o['\u2019]clock)\b", rest, re.I) \
                or re.search(r"[:/#]$|[\w]-$", brief[:start]):
            continue
        unit = re.match(r"\s?(%|\u00b0C|\u00b0F|km/h|km|kg|cm|mm|GB|MB|TB|million|billion|thousand|bn|k|m)(?!\w)", rest)
        after = rest[unit.end():] if unit else rest
        clause = CLAUSE.split(after, maxsplit=1)[0].split()
        for index, word in enumerate(clause):
            if index and word.lower() in BREAKS:
                clause = clause[:index]
                break
        label = clip(" ".join(clause), limit)
        if label and WORD.search(label) and " ".join(label.split()) in " ".join(brief.split()) \
                and all(f["value"] != value for f in found):
            found.append({"value": int(value) if value == int(value) else value,
                          "unit": unit.group(1) if unit else "", "label": label})
    return found
