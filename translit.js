/* Roman → Indic typing helper for the Census 2027 sheet.
   No network and no library: the letters of each script are in a table, and a
   small parser turns Latin keystrokes into that script as the word is finished.
   It is a convenience, not a translation — the converted text stays editable. */
window.CENSUS_TRANSLIT = (function () {
  "use strict";

  /* Order of the 11 vowels and 10 matras every table below uses:
     a, aa, i, ii, u, uu, ri, e, ai, o, au. */
  const SCRIPTS = {
    deva: {
      label: "हिन्दी",
      vowels: ["अ", "आ", "इ", "ई", "उ", "ऊ", "ऋ", "ए", "ऐ", "ओ", "औ"],
      matras: ["ा", "ि", "ी", "ु", "ू", "ृ", "े", "ै", "ो", "ौ"],
      cons: ["क", "ख", "ग", "घ", "ङ", "च", "छ", "ज", "झ", "ञ", "ट", "ठ", "ड", "ढ", "ण",
        "त", "थ", "द", "ध", "न", "प", "फ", "ब", "भ", "म", "य", "र", "ल", "व", "श", "ष", "स", "ह"],
      virama: "्",
      anusvara: "ं"
    },
    beng: {
      label: "বাংলা",
      vowels: ["অ", "আ", "ই", "ঈ", "উ", "ঊ", "ঋ", "এ", "ঐ", "ও", "ঔ"],
      matras: ["া", "ি", "ী", "ু", "ূ", "ৃ", "ে", "ৈ", "ো", "ৌ"],
      cons: ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ", "ঝ", "ঞ", "ট", "ঠ", "ড", "ঢ", "ণ",
        "ত", "থ", "দ", "ধ", "ন", "প", "ফ", "ব", "ভ", "ম", "য", "র", "ল", "ব", "শ", "ষ", "স", "হ"],
      virama: "্",
      anusvara: "ং"
    },
    gujr: {
      label: "ગુજરાતી",
      vowels: ["અ", "આ", "ઇ", "ઈ", "ઉ", "ઊ", "ઋ", "એ", "ઐ", "ઓ", "ઔ"],
      matras: ["ા", "િ", "ી", "ુ", "ૂ", "ૃ", "ે", "ૈ", "ો", "ૌ"],
      cons: ["ક", "ખ", "ગ", "ઘ", "ઙ", "ચ", "છ", "જ", "ઝ", "ઞ", "ટ", "ઠ", "ડ", "ઢ", "ણ",
        "ત", "થ", "દ", "ધ", "ન", "પ", "ફ", "બ", "ભ", "મ", "ય", "ર", "લ", "વ", "શ", "ષ", "સ", "હ"],
      virama: "્",
      anusvara: "ં"
    },
    guru: {
      label: "ਪੰਜਾਬੀ",
      vowels: ["ਅ", "ਆ", "ਇ", "ਈ", "ਉ", "ਊ", "ਰਿ", "ਏ", "ਐ", "ਓ", "ਔ"],
      matras: ["ਾ", "ਿ", "ੀ", "ੁ", "ੂ", "੍ਰ", "ੇ", "ੈ", "ੋ", "ੌ"],
      cons: ["ਕ", "ਖ", "ਗ", "ਘ", "ਙ", "ਚ", "ਛ", "ਜ", "ਝ", "ਞ", "ਟ", "ਠ", "ਡ", "ਢ", "ਣ",
        "ਤ", "ਥ", "ਦ", "ਧ", "ਨ", "ਪ", "ਫ", "ਬ", "ਭ", "ਮ", "ਯ", "ਰ", "ਲ", "ਵ", "ਸ਼", "ਸ਼", "ਸ", "ਹ"],
      virama: "੍",
      anusvara: "ੰ"
    },
    tamil: {
      label: "தமிழ்",
      vowels: ["அ", "ஆ", "இ", "ஈ", "உ", "ஊ", "ரி", "எ", "ஐ", "ஒ", "ஔ"],
      matras: ["ா", "ி", "ீ", "ு", "ூ", "்ரி", "ெ", "ை", "ொ", "ௌ"],
      cons: ["க", "க", "க", "க", "ங", "ச", "ச", "ஜ", "ஜ", "ஞ", "ட", "ட", "ட", "ட", "ண",
        "த", "த", "த", "த", "ந", "ப", "ப", "ப", "ப", "ம", "ய", "ர", "ல", "வ", "ஷ", "ஷ", "ஸ", "ஹ"],
      virama: "்",
      anusvara: "ஂ"
    },
    telu: {
      label: "తెలుగు",
      vowels: ["అ", "ఆ", "ఇ", "ఈ", "ఉ", "ఊ", "ఋ", "ఏ", "ఐ", "ఓ", "ఔ"],
      matras: ["ా", "ి", "ీ", "ు", "ూ", "ృ", "ే", "ై", "ో", "ౌ"],
      cons: ["క", "ఖ", "గ", "ఘ", "ఙ", "చ", "ఛ", "జ", "ఝ", "ఞ", "ట", "ఠ", "డ", "ఢ", "ణ",
        "త", "థ", "ద", "ధ", "న", "ప", "ఫ", "బ", "భ", "మ", "య", "ర", "ల", "వ", "శ", "ష", "స", "హ"],
      virama: "్",
      anusvara: "ం"
    },
    knda: {
      label: "ಕನ್ನಡ",
      vowels: ["ಅ", "ಆ", "ಇ", "ಈ", "ಉ", "ಊ", "ಋ", "ಏ", "ಐ", "ಓ", "ಔ"],
      matras: ["ಾ", "ಿ", "ೀ", "ು", "ೂ", "ೃ", "ೇ", "ೈ", "ೋ", "ೌ"],
      cons: ["ಕ", "ಖ", "ಗ", "ಘ", "ಙ", "ಚ", "ಛ", "ಜ", "ಝ", "ಞ", "ಟ", "ಠ", "ಡ", "ಢ", "ಣ",
        "ತ", "ಥ", "ದ", "ಧ", "ನ", "ಪ", "ಫ", "ಬ", "ಭ", "ಮ", "ಯ", "ರ", "ಲ", "ವ", "ಶ", "ಷ", "ಸ", "ಹ"],
      virama: "್",
      anusvara: "ಂ"
    },
    mlym: {
      label: "മലയാളം",
      vowels: ["അ", "ആ", "ഇ", "ഈ", "ഉ", "ഊ", "ഋ", "ഏ", "ഐ", "ഓ", "ഔ"],
      matras: ["ാ", "ി", "ീ", "ു", "ൂ", "ൃ", "േ", "ൈ", "ോ", "ൌ"],
      cons: ["ക", "ഖ", "ഗ", "ഘ", "ങ", "ച", "ഛ", "ജ", "ഝ", "ഞ", "ട", "ഠ", "ഡ", "ഢ", "ണ",
        "ത", "ഥ", "ദ", "ധ", "ന", "പ", "ഫ", "ബ", "ഭ", "മ", "യ", "ര", "ല", "വ", "ശ", "ഷ", "സ", "ഹ"],
      virama: "്",
      anusvara: "ം"
    },
    orya: {
      label: "ଓଡ଼ିଆ",
      vowels: ["ଅ", "ଆ", "ଇ", "ଈ", "ଉ", "ଊ", "ଋ", "ଏ", "ଐ", "ଓ", "ଔ"],
      matras: ["ା", "ି", "ୀ", "ୁ", "ୂ", "ୃ", "େ", "ୈ", "ୋ", "ୌ"],
      cons: ["କ", "ଖ", "ଗ", "ଘ", "ଙ", "ଚ", "ଛ", "ଜ", "ଝ", "ଞ", "ଟ", "ଠ", "ଡ", "ଢ", "ଣ",
        "ତ", "ଥ", "ଦ", "ଧ", "ନ", "ପ", "ଫ", "ବ", "ଭ", "ମ", "ଯ", "ର", "ଲ", "ୱ", "ଶ", "ଷ", "ସ", "ହ"],
      virama: "୍",
      anusvara: "ଂ"
    }
  };

  /* Language choices. Marathi uses the same letters as Hindi. */
  const LANGUAGES = [
    { code: "en", label: "English", script: null },
    { code: "hi", label: "हिन्दी", script: "deva" },
    { code: "mr", label: "मराठी", script: "deva" },
    { code: "bn", label: "বাংলা", script: "beng" },
    { code: "gu", label: "ગુજરાતી", script: "gujr" },
    { code: "pa", label: "ਪੰਜਾਬੀ", script: "guru" },
    { code: "ta", label: "தமிழ்", script: "tamil" },
    { code: "te", label: "తెలుగు", script: "telu" },
    { code: "kn", label: "ಕನ್ನಡ", script: "knda" },
    { code: "ml", label: "മലയാളം", script: "mlym" },
    { code: "or", label: "ଓଡ଼ିଆ", script: "orya" }
  ];

  /* Consonant tokens, longest first so "kh" wins over "k" and "shh" over "sh". */
  const CONS = [
    ["chh", 6], ["shh", 30], ["kh", 1], ["gh", 3], ["ch", 5], ["jh", 8],
    ["th", 16], ["dh", 18], ["ph", 21], ["bh", 23], ["sh", 29],
    ["k", 0], ["g", 2], ["j", 7], ["t", 15], ["d", 17], ["n", 19],
    ["p", 20], ["b", 22], ["m", 24], ["y", 25], ["r", 26], ["l", 27], ["v", 28],
    ["w", 28], ["s", 31], ["h", 32], ["f", 21], ["z", 7], ["q", 0], ["x", 29]
  ];
  const VOWELS = [
    ["aa", 1], ["ai", 8], ["au", 10], ["ii", 3], ["ee", 3],
    ["uu", 5], ["oo", 5], ["ri", 6], ["a", 0], ["i", 2], ["u", 4],
    ["e", 7], ["o", 9]
  ];

  function matchCons(w, i) {
    for (let k = 0; k < CONS.length; k++) {
      const t = CONS[k][0];
      if (w.startsWith(t, i)) return { len: t.length, idx: CONS[k][1] };
    }
    return null;
  }
  function matchVowel(w, i) {
    for (let k = 0; k < VOWELS.length; k++) {
      const t = VOWELS[k][0];
      if (w.startsWith(t, i)) return { len: t.length, idx: VOWELS[k][1] };
    }
    return null;
  }

  /* "ramesh" → रमेश, "sunita" → सुनिता, "Singh" → सिंह. */
  function word(raw, script) {
    const sc = script && SCRIPTS[script];
    if (!sc) return raw;
    const w = String(raw).toLowerCase();
    if (FIX[script] && FIX[script][w]) return FIX[script][w];
    let out = "";
    let i = 0;
    while (i < w.length) {
      /* -ngh- is how "Singh", "Sangh" are typed. */
      if (w.startsWith("ngh", i)) {
        out += sc.anusvara + sc.cons[32];
        i += 3;
        continue;
      }
      const c = matchCons(w, i);
      if (c) {
        const next = i + c.len;
        /* A nasal before another consonant becomes the anusvara dot. */
        if ((c.idx === 19 || c.idx === 24) && matchCons(w, next)) {
          out += sc.anusvara;
          i = next;
          continue;
        }
        out += sc.cons[c.idx];
        i = next;
        const v = matchVowel(w, i);
        if (v) {
          const atEnd = i + v.len === w.length;
          /* Names ending in -a usually carry the long ा sound (Sunita, Priya). */
          if (v.idx === 0 && atEnd && w.length > 3) out += sc.matras[0];
          else if (v.idx > 0) out += sc.matras[v.idx - 1];
          i += v.len;
        } else if (matchCons(w, i)) {
          out += sc.virama;
        }
        continue;
      }
      const v = matchVowel(w, i);
      if (v) {
        out += sc.vowels[v.idx];
        i += v.len;
        continue;
      }
      out += w[i];
      i += 1;
    }
    return out;
  }

  /* A few words that the letters alone get wrong, mostly surnames and names
     people type every day. Exact match, before the parser runs. */
  const FIX = {
    deva: {
      kumar: "कुमार", kumari: "कुमारी", devi: "देवी", sharma: "शर्मा", verma: "वर्मा",
      gupta: "गुप्ता", yadav: "यादव", prasad: "प्रसाद", singh: "सिंह", kaur: "कौर",
      ram: "राम", shyam: "श्याम", krishna: "कृष्ण", radha: "राधा", ganesh: "गणेश",
      mahesh: "महेश", dinesh: "दिनेश", mukesh: "मुकेश", rani: "रानी", bai: "बाई",
      khan: "खान", begum: "बेगम", das: "दास", raj: "राज", bhai: "भाई"
    }
  };

  function scriptFor(code) {
    const lang = LANGUAGES.find((l) => l.code === code);
    return lang ? lang.script : null;
  }

  /* Convert the finished word just before the caret (a space or punctuation
     was typed). Keeps the caret where the person expects it. */
  function convertBeforeCaret(el, code) {
    const sc = scriptFor(code);
    if (!sc) return false;
    const val = el.value;
    const pos = el.selectionStart;
    if (pos == null || pos !== el.selectionEnd) return false;
    const m = /([A-Za-z]{1,24})([^A-Za-z]*)$/.exec(val.slice(0, pos));
    if (!m || !m[2]) return false;
    const wordStart = pos - m[2].length - m[1].length;
    const out = word(m[1], sc);
    if (out === m[1]) return false;
    el.value = val.slice(0, wordStart) + out + val.slice(wordStart + m[1].length);
    const caret = wordStart + out.length + m[2].length;
    el.setSelectionRange(caret, caret);
    return true;
  }

  /* On leaving the field, finish any word that has no space after it. */
  function convertAll(el, code) {
    const sc = scriptFor(code);
    if (!sc) return false;
    const next = el.value.replace(/[A-Za-z]{1,24}/g, (w) => word(w, sc));
    if (next === el.value) return false;
    el.value = next;
    return true;
  }

  return { LANGUAGES, SCRIPTS, word, scriptFor, convertBeforeCaret, convertAll };
})();
