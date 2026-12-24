"""Records the audio guide with the open-source voice Kokoro (Apache 2.0).

Run again after changing titles or texts in data.js. Texts without a matching recording
are read by the browser's own voice instead.

  pip install kokoro-onnx soundfile      (Python 3.10-3.13; also needs node and ffmpeg)
  Download kokoro-v1.0.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  python tools/make-audio.py MODEL.onnx VOICES.bin [part/parts]
  node tools/make-audio-index.js
"""
import json, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VOICE, SPEED = "af_heart", 0.95

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
ORD = {30: "thirtieth"}

def two(n):
    return ONES[n] if n < 20 else TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")

def year(m):
    n = int(m[1]); hi, lo = divmod(n, 100)
    if m[2]:  # 1970s
        return two(hi) + " " + (TENS[lo // 10][:-1] + "ies" if lo else "hundreds")
    if 2000 <= n < 2010:
        return "two thousand" + (" " + ONES[lo] if lo else "")
    return two(hi) + " " + ("hundred" if not lo else "oh " + ONES[lo] if lo < 10 else two(lo))

SPOKEN = [  # order matters
    (r"49\.95 dollars", "forty-nine dollars and ninety-five cents"),
    (r"\b(\d+) (January|February|March|April|May|June|July|August|September|October|November|December)\b", lambda m: f"the {ORD[int(m[1])]} of {m[2]}"),
    (r"MDSD / MDA", "MDSD, and MDA"), (r" \(MDA\)| \(MDSD\)| \(SDD\)", ""),
    (r"UML2EJB", "U M L to E J B"), (r"KissMDA", "Kiss MDA"), (r"AndroMDA", "Andromeda"),
    (r"\bS3 and EC2\b", "S three and E C two"), (r"Smalltalk-80", "Smalltalk eighty"), (r"80-column", "eighty-column"),
    (r"Spring 1\.0", "Spring one point oh"), (r"Windows 1\.0", "Windows one point oh"),
    (r"Vue 2 to Vue 3", "View two to View three"), (r"\bVue (\d)", lambda m: "View " + ONES[int(m[1])]),
    (r"\b(1[89]\d\d|20\d\d)(s?)\b", year), (r"\b17\b", "seventeen"), (r"becomes 0 and 1", "becomes zero and one"),
    (r"C\+\+", "C plus plus"), (r"DevOpsDays", "Dev Ops Days"), (r"DevOps", "Dev Ops"),
    (r"Node\.js", "Node J S"), (r"AI-[Dd]riven", "AI driven"), (r"\bEJB\b", "E J B"),
    (r"\bUML\b", "U M L"),
    (r"\bPARC\b", "Park"), (r"\bUNIX\b", "Unix"), (r"MS-DOS", "M S DOS"), (r"FLOW-MATIC", "Flow-Matic"), (r"\bENIAC\b", "Eniac"),
    (r"\bFORTRAN\b", "Fortran"), (r"\bCOBOL\b", "Cobol"), (r"\bCERN\b", "Sern"), (r"macOS", "mac O S"),
    (r"\bUS census\b", "U S census"), (r"mid-19th", "mid nineteenth"), (r"Hejlsberg", "Hilesberg"), (r"Völter", "Felter"), (r"&", "and"), (r'"', ""), (r"\s+", " "),
]

# Names the phonemizer gets wrong (IPA)
PHONEMES = {"duːˈæntoʊ": "deɪwˈɑːntoʊ", "mˈɑːdɚn,": "moʊdˈɜːɹn,", "ɡwˈiːdoʊ": "ɡˈiːdoʊ"}

def spoken(s):
    for a, b in SPOKEN:
        s = re.sub(a, b, s)
    return s.strip()

def load():
    js = "const fs=require('fs');console.log(JSON.stringify(new Function(fs.readFileSync(process.argv[1],'utf8')+';return {MILESTONES,ERAS}')()))"
    d = json.loads(subprocess.check_output(["node", "-e", js, os.path.join(ROOT, "data.js")]))
    out = [(m["id"], m["title"], m["text"], "The impact.", m["impact"]) for m in d["MILESTONES"]]
    out += [("era-" + k, e["name"], e["text"], "The lesson." if e.get("age") else "The impact.", e["impact"]) for k, e in d["ERAS"].items()]
    return out

def main():
    import numpy as np, onnxruntime as ort, soundfile as sf
    from kokoro_onnx import Kokoro
    part, parts = map(int, (sys.argv[3] if len(sys.argv) > 3 else "0/1").split("/"))
    opt = ort.SessionOptions(); opt.intra_op_num_threads = 3
    kokoro = Kokoro.from_session(ort.InferenceSession(sys.argv[1], opt, providers=["CPUExecutionProvider"]), sys.argv[2])
    for ident, title, text, lead, impact in load()[part::parts]:
        chunks = []
        for s, pause in ((title + ".", 0.55), (text, 0.5), (lead, 0.25), (impact, 0.3)):
            ipa = kokoro.tokenizer.phonemize(spoken(s), "en-us")
            for a, b in PHONEMES.items():
                ipa = ipa.replace(a, b)
            audio, rate = kokoro.create(ipa, voice=VOICE, speed=SPEED, is_phonemes=True)
            chunks += [audio, np.zeros(int(rate * pause), dtype=audio.dtype)]
        with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
            sf.write(tmp.name, np.concatenate(chunks), rate)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-af", "highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=9",
                            "-ar", "44100", "-ac", "1", "-b:a", "64k", os.path.join(ROOT, "audio", ident + ".mp3")], check=True)

if __name__ == "__main__":
    main()
