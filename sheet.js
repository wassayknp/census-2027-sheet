/* A4 landscape sheet renderer for the Census 2027 family answer sheet.
   One column per person, one row per question. Canvas-based so Hindi uses the
   phone's own fonts and the same page can be printed, saved as PDF or shared.
   Red answers = correction needed by the officer. */
window.CENSUS_SHEET = (function () {
  "use strict";
  const C = window.CENSUS;
  const MM = 96 / 25.4;
  const PAGE = { w: 297, h: 210 };
  const MARGIN = 6;
  const SCALE = 2;
  const INK = "#16202f";
  const MUTED = "#5b6475";
  const NAVY = "#12224a";
  const RED = "#b3261e";
  const RED_BG = "#fdecea";
  const GREEN = "#0f6b45";
  const LINE = "#c8cfdb";
  const HEAD_BG = "#e8edf6";
  const ALT_BG = "#fafbfd";
  const FONT = "'Noto Sans','Nirmala UI',system-ui,Arial,sans-serif";
  /* At most this many people per column group. Extra people go to their own
     numbered group, so pages read 1a, 1b … 2a, 2b … instead of squeezing. */
  const MAX_PERSONS = 6;
  const ENUM_BOX_FULL_H = 22.5;
  const ENUM_BOX_SHORT_H = 11.5;
  /* When the house-listing is already done in the portal (the default), only
     these four reference numbers are left on the sheet. */
  const LEFT_TO_WRITE = ["hloSerial", "buildingNo", "censusHouseNo", "householdNo"];

  /* Larger type than the first version, with less padding inside a row. The
     renderer shrinks this by up to 20% only when a 4-person block would spill
     past two pages. */
  const T = {
    qSize: 2.6, qLine: 2.95,
    hiSize: 2.1, hiLine: 2.35,
    pSize: 2.6, pLine: 2.95,
    nameSize: 2.75, subSize: 2.15, qHead: 2.6,
    secH: 4.4, secSize: 2.25,
    padY: 0.6, rowPad: 0.55,
    headH: 36.5, tableHeadH: 7.6, footerH: 13.5
  };

  /* Compact: the same 40 questions for six people, all English, on one A4
     landscape page. Narrow question column, larger answer type and almost no
     padding inside a row. */
  const T_COMPACT = {
    qSize: 2.15, qLine: 2.45,
    hiSize: 0, hiLine: 0,
    pSize: 2.15, pLine: 2.45,
    nameSize: 2.25, subSize: 1.85, qHead: 2.1,
    secH: 3.4, secSize: 2.0,
    padY: 0.18, rowPad: 0.18,
    headH: 36.5, tableHeadH: 5.4, footerH: 13.5
  };

  /* Compact blank sheet: 40 empty rows still have to be big enough to write
     answers by hand. A tighter header and footer plus inline section names
     (no separate band) buys each row ~1.5 mm more height on the same page. */
  const CB = { rowH: 4.0, headH: 27.5, tableHeadH: 4.6, footerH: 12.0, enumBox: 6.6 };

  function scaleT(s, base) {
    const b = base || T;
    return {
      qSize: b.qSize * s, qLine: b.qLine * s,
      hiSize: b.hiSize * s, hiLine: b.hiLine * s,
      pSize: b.pSize * s, pLine: b.pLine * s,
      nameSize: b.nameSize * s, subSize: b.subSize * s, qHead: b.qHead * s,
      secH: b.secH * s, secSize: b.secSize * s,
      padY: b.padY * s, rowPad: b.rowPad * s,
      headH: b.headH, tableHeadH: b.tableHeadH, footerH: b.footerH
    };
  }

  const mm = (v) => v * MM;
  const font = (size, weight, style) =>
    ((style ? style + " " : "") + (weight || 400) + " " + mm(size).toFixed(2) + "px " + FONT).trim();

  function wrapLines(ctx, text, maxW) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    if (!words.length) return [""];
    const lines = [];
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = cur + " " + words[i];
      if (ctx.measureText(next).width <= maxW) cur = next;
      else { lines.push(cur); cur = words[i]; }
    }
    lines.push(cur);
    return lines;
  }

  function truncate(ctx, text, maxW) {
    let t = String(text || "");
    if (ctx.measureText(t).width <= maxW) return t;
    while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    return t + "…";
  }

  const fmtDate = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
    const parts = iso.split("-");
    return parts[2] + "-" + parts[1] + "-" + parts[0];
  };
  /* A date of birth may be only a year, or a month and year. */
  const fmtDob = (v) => {
    if (!v) return "";
    const p = String(v).split("-").filter(Boolean);
    if (p.length === 3) return p[2] + "-" + p[1] + "-" + p[0];
    if (p.length === 2) return p[1] + "-" + p[0];
    return p[0] || "";
  };
  const maskId = (v) => {
    const t = String(v || "").trim();
    if (!t) return "";
    return t.length <= 4 ? t : "XXXX " + t.slice(-4);
  };

  /* One light tint per question section, in the form and on the sheet. */
  const SECTION_BANDS = {
    "Who they are": "#dbe7fb",
    "Identity and background": "#daefdf",
    "Disability and languages": "#fbeccf",
    "Education": "#e7ddfa",
    "Work": "#d6eef4",
    "Migration and address": "#f8dbea",
    "Children": "#e7edd2",
    "Other particulars": "#dfe5f1"
  };
  const SECTION_TINTS = {
    "Who they are": "#f2f7ff",
    "Identity and background": "#f1faf3",
    "Disability and languages": "#fff9ee",
    "Education": "#f7f3ff",
    "Work": "#eef9fb",
    "Migration and address": "#fdf3f8",
    "Children": "#f5f7ed",
    "Other particulars": "#f2f5fa"
  };

  /* Hindi wording lives in hindi.js: section names, field labels, notes and
     the Hindi of every fixed answer value. Without that file the sheet simply
     stays English. */
  const HI = window.CENSUS_HI || null;
  const LBL = {
    en: {
      state: "State / UT", district: "District", village: "Village / Town",
      house: "Ward / House no.", head: "Head of household", mobile: "Mobile number",
      seId: "SE ID", day: "Census day", extra: "Other household details",
      q: "Question", person: "Person", family: "Family sheet",
      blank: "Blank sheet · fill by hand", persons: "Persons"
    },
    hi: (HI && HI.labels) || null
  };
  const htxt = (key, fallback) => (HI && HI.text && HI.text[key]) || fallback;

  /* ---------- answers, one string per question ---------- */
  function parentAnswer(p, k) {
    const bits = [
      p[k + "Name"],
      p[k + "Dob"] ? "b. " + p[k + "Dob"] : "",
      [p[k + "BirthState"], p[k + "BirthDistrict"], p[k + "BirthTown"]].filter(Boolean).join(", ")
    ].filter(Boolean).join(" · ");
    if (!bits) return "";
    return bits + (p[k + "FromFamily"] ? " (from this family)" : "");
  }

  /* Q31–33 print the total, then the male and female count. */
  function kidAnswer(total, male, female) {
    const bits = [];
    const has = (v) => v !== "" && v != null;
    if (has(total)) bits.push(total + " total");
    if (has(male)) bits.push(male + " male");
    if (has(female)) bits.push(female + " female");
    return bits.join(" · ");
  }

  function answer(n, p, o) {
    const idv = (v) => (o.fullIds ? String(v || "") : maskId(v));
    const join = (arr, sep) => (Array.isArray(arr) ? arr.filter(Boolean).join(sep || "; ") : "");
    switch (n) {
      case 1: return p.name || "";
      case 2: return p.relation || "";
      case 3: return p.sex || "";
      case 4: {
        const d = fmtDob(p.dob);
        const a = p.age ? p.age + " yrs" : "";
        return [d, a].filter(Boolean).join(" · ");
      }
      case 5: return p.marital || "";
      case 6: return p.ageAtMarriage ? p.ageAtMarriage + " yrs" : "";
      case 7: return p.spouseName || "";
      case 8: return p.nationality === "Other country" ? "Other: " + (p.nationalityOther || "") : (p.nationality || "");
      case 9: return p.religion === "Other religions and persuasions"
        ? (p.religionOther ? "Other: " + p.religionOther : p.religion) : (p.religion || "");
      case 10: return [p.casteCategory, p.caste].filter(Boolean).join(" · ");
      case 11: return parentAnswer(p, "father");
      case 12: return parentAnswer(p, "mother");
      case 13:
        if (p.hasDisability === "No") return "No disability";
        return [join(p.disabilities), p.disabilityOther].filter(Boolean).join("; ");
      case 14: {
        const mt = p.motherTongue === "Other language" ? (p.motherTongueOther || "Other") : (p.motherTongue || "");
        const others = join(p.otherLanguages, ", ");
        return [mt, others ? "also " + others : ""].filter(Boolean).join(" · ");
      }
      case 15: return [p.literate, p.digitalLiteracy].filter(Boolean).join(" · ");
      case 16: return p.attending || "";
      case 17:
        if (p.attending === "Never attended") return "";
        return [p.education, p.stream].filter(Boolean).join(" · ");
      case 18: return p.worked || "";
      case 19: return p.activity || "";
      case 20: return p.occupation || "";
      case 21: return p.industry || "";
      case 22: return p.workerClass || "";
      case 23: return p.nonEconomic || "";
      case 24: return p.seeking || "";
      case 25: return p.travel || "";
      case 26: {
        if (!p.birthPlaceType) return "";
        if (p.birthPlaceType === "This village / town") return p.birthPlaceType;
        return [p.birthPlaceType, p.birthPlaceVillage, p.birthDistrict, p.birthState]
          .filter(Boolean).join(", ");
      }
      case 27: {
        if (!p.lastResidence) return "";
        if (p.lastResidence === "Same as birth place" || p.lastResidence === "Same village / town") return p.lastResidence;
        return [p.lastResidence, p.lastResidencePlace, p.lastResidenceState].filter(Boolean).join(", ");
      }
      case 28: return p.migrationReason || "";
      case 29: return p.stayYears !== "" && p.stayYears != null ? p.stayYears + " yrs" : "";
      case 30: return [p.permanentAddress, p.permanentCity, p.permanentDistrict, p.permanentState, p.permanentCountry]
        .filter(Boolean).join(", ");
      case 31: return kidAnswer(p.childrenSurviving, p.childrenSurvivingMale, p.childrenSurvivingFemale);
      case 32: return kidAnswer(p.childrenEverBorn, p.childrenEverBornMale, p.childrenEverBornFemale);
      case 33: return kidAnswer(p.childrenLastYear, p.childrenLastYearMale, p.childrenLastYearFemale);
      case 34: {
        if (p.covidVaccinated === "No") return "No";
        if (!p.covidLocation) return p.covidVaccinated || "";
        if (p.covidLocation !== "Within India") return p.covidLocation;
        return ["Within India", p.covidState, p.covidDistrict].filter(Boolean).join(", ");
      }
      case 35: return p.bankAccounts !== "" && p.bankAccounts != null ? String(p.bankAccounts) : "";
      case 36: return idv(p.mobileNo);
      case 37: return p.hasAadhaar === "No" ? "No" : idv(p.aadhaarNo);
      case 38: return p.hasVoterId === "No" ? "No" : idv(p.voterIdNo);
      case 39: return p.hasPassport === "No" ? "No" : idv(p.passportNo);
      case 40: return p.drivingLicence || "";
      default: return "";
    }
  }

  const isFlagged = (flags, keys) =>
    !!flags && keys.some((k) => flags[k]);

  /* A Hindi sheet prints the fixed option values in Hindi too. The answer is
     already one string, so translate it value by value: anything that is not a
     fixed option (a name, an address) stays exactly as typed. */
  function hindiAnswer(text) {
    if (!text || !HI) return text;
    const s = String(text)
      .replace(/(\d+)\s+yrs\b/g, "$1 वर्ष")
      .replace(/^also /, "तथा ")
      .replace(/(\d+)\s+total\b/g, "$1 कुल")
      .replace(/(\d+)\s+male\b/g, "$1 पुरुष")
      .replace(/(\d+)\s+female\b/g, "$1 महिला")
      .replace(/\bOther: /g, "अन्य: ")
      .replace(/No disability/g, "कोई निःशक्तता नहीं")
      .replace(/\(from this family\)/g, "(इस परिवार से)");
    return s.split(/( · |; |, )/).map((part) => {
      const key = part.trim();
      return HI.values[key] ? part.replace(key, HI.values[key]) : part;
    }).join("");
  }

  function enumValue(hlo, key, hi) {
    const v = (hlo || {})[key];
    const tv = (x) => (hi && HI && HI.values[x] ? HI.values[x] : x);
    if (Array.isArray(v)) return v.filter(Boolean).map(tv).join(", ");
    if (v == null) return "";
    return hi ? tv(String(v)) : String(v);
  }

  /* ---------- measuring ---------- */
  function measureRow(ctx, row, colW, showHindi, qW, t) {
    const bandH = row.secStart && !row.inlineSec ? mm(t.secH) : 0;
    const qMax = qW - mm(2.8);
    /* Only the first question of a section carries the inline section name,
       exactly like the section band on the filled sheet. */
    const lead = row.inlineSec && row.secStart ? String(row.secLabel || row.sec || "").toUpperCase() + " · " : "";
    ctx.font = font(t.qSize, 600);
    const en = wrapLines(ctx, lead + row.n + ". " + row.q, qMax);
    let hi = [];
    if (showHindi && row.hi) {
      ctx.font = font(t.hiSize, 400);
      hi = wrapLines(ctx, row.hi, qMax);
    }
    const qH = en.length * mm(t.qLine) + (hi.length ? hi.length * mm(t.hiLine) : 0);

    const cells = row.values.map((v) => {
      ctx.font = font(t.pSize, 500);
      return wrapLines(ctx, v || "", colW - mm(2.8));
    });
    let pH = 0;
    cells.forEach((lines) => { pH = Math.max(pH, lines.length * mm(t.pLine)); });

    return { en, hi, cells, h: Math.max(qH, pH) + mm(t.rowPad + t.padY) + bandH };
  }

  function paginate(rows, availH) {
    const pages = [];
    let cur = [];
    let used = 0;
    rows.forEach((r) => {
      if (cur.length && used + r.h > availH) {
        pages.push(cur);
        cur = [];
        used = 0;
      }
      cur.push(r);
      used += r.h;
    });
    if (cur.length) pages.push(cur);
    return pages.length ? pages : [[]];
  }

  /* ---------- drawing ---------- */
  function drawPair(ctx, x, y, w, label, value, flagged, blank) {
    ctx.font = font(2.1, 600);
    ctx.fillStyle = MUTED;
    const l = truncate(ctx, label, w * 0.55);
    ctx.fillText(l, x, y);
    const lw = Math.min(ctx.measureText(l).width, w * 0.55);
    if (blank) {
      ctx.strokeStyle = "#9aa5b8";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + lw + mm(1.4), y + mm(2.1));
      ctx.lineTo(x + w, y + mm(2.1));
      ctx.stroke();
      return;
    }
    ctx.fillStyle = flagged ? RED : INK;
    ctx.font = font(2.35, 700);
    ctx.fillText(truncate(ctx, (flagged ? "✗ " : "") + (value || "—"), w - lw - mm(1.4)), x + lw + mm(1.4), y - mm(0.1));
  }

  function drawHeader(ctx, household, refIso, label, blank, compactBlank, hi) {
    const L = hi && LBL.hi ? LBL.hi : LBL.en;
    const h = blank ? {} : (household || {});
    const flags = h.flags || {};
    const x = mm(MARGIN);
    const w = mm(PAGE.w - MARGIN * 2);
    let y = mm(MARGIN);

    ctx.fillStyle = NAVY;
    ctx.font = font(compactBlank ? 3.6 : 4.1, 800);
    const title = hi
      ? htxt("title", "Census of India 2027 · Population Enumeration (Phase 2)")
      : "Census of India 2027 · Population Enumeration (Phase 2)";
    ctx.fillText(truncate(ctx, title, w - mm(compactBlank ? 50 : 56)), x, y);
    ctx.textAlign = "right";
    ctx.font = font(compactBlank ? 2.2 : 2.6, 700);
    ctx.fillStyle = MUTED;
    ctx.fillText(truncate(ctx, label, mm(compactBlank ? 46 : 52)), x + w, y + mm(1));
    ctx.textAlign = "left";
    y += mm(compactBlank ? 4.2 : 6.2);

    ctx.font = font(compactBlank ? 1.75 : 2.3, 400);
    ctx.fillStyle = MUTED;
    const sub = hi
      ? htxt("subLead", "") + (fmtDate(refIso) || "जनगणना दिवस") + htxt("subTail", "")
      : "Prepared answer sheet for the 40 questions · not an official Census form · ages as on 00:00 " +
        (fmtDate(refIso) || "your census day");
    ctx.fillText(truncate(ctx, sub, w), x, y);
    y += mm(compactBlank ? 2.4 : 3.2);

    if (!blank && h.seDone && h.seId) {
      ctx.fillStyle = GREEN;
      ctx.font = font(2.45, 800);
      const seLine = hi
        ? htxt("seLead", "") + h.seId + htxt("seTail", "")
        : "Self-enumeration completed · SE ID " + h.seId + " · give this ID to the enumerator";
      ctx.fillText(truncate(ctx, seLine, w), x, y);
      ctx.fillStyle = MUTED;
      y += mm(3.6);
    }

    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + mm(0.9));
    ctx.lineTo(x + w, y + mm(0.9));
    ctx.stroke();
    y += mm(compactBlank ? 1.4 : 2.4);

    const rows = [
      [
        [L.state, h.state || "", "state"],
        [L.district, h.district || "", "district"],
        [L.village, h.village || "", "village"]
      ],
      [
        [L.house, h.house || "", "house"],
        [L.head, h.head || "", "head"],
        [L.mobile, h.mobile || "", "mobile"]
      ],
      [
        [L.seId, h.seId || "", "seId"],
        [L.day, fmtDate(refIso) || "", ""]
      ]
    ];
    /* The blank compact header keeps the two household rows and drops the
       SE ID row: the census day is already in the line above. */
    const shownRows = compactBlank ? rows.slice(0, 2) : rows;
    shownRows.forEach((row) => {
      const colW = w / row.length;
      row.forEach((cell, i) => {
        drawPair(ctx, x + colW * i, y, colW - mm(4), cell[0], cell[1], cell[2] && flags[cell[2]], blank);
      });
      y += mm(compactBlank ? 3.0 : 3.6);
    });
    if (!compactBlank && (blank || h.extra)) {
      drawPair(ctx, x, y, w - mm(3), L.extra, h.extra || "", !!(h.flags || {}).extra, blank);
      y += mm(3.6);
    }
    y += mm(compactBlank ? 0.5 : 1.2);

    return drawEnumBox(ctx, h, x, y, w, blank, compactBlank, hi);
  }

  function drawWriteLine(ctx, x, y, w, label, value, size, lineGap) {
    const s = size || 2.1;
    const gap = lineGap || 2.1;
    ctx.font = font(s, 600);
    ctx.fillStyle = MUTED;
    const l = truncate(ctx, label, w * 0.62);
    ctx.fillText(l, x, y);
    const lw = Math.min(ctx.measureText(l).width, w * 0.62);
    const x0 = x + lw + mm(1.6);
    if (value) {
      ctx.fillStyle = INK;
      ctx.font = font(s + 0.25, 700);
      ctx.fillText(truncate(ctx, value, x + w - x0), x0, y - mm(0.1));
      return;
    }
    ctx.strokeStyle = "#9aa5b8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y + mm(gap));
    ctx.lineTo(x + w, y + mm(gap));
    ctx.stroke();
  }

  /* The enumerator's house-listing fields are always printed, read straight
     from the official schedule's enumerator items. Blank values become lines
     the enumerator can fill by hand. */
  function enumBoxMM(h, blank, compactBlank) {
    if (compactBlank) return CB.enumBox;
    return blank || (h && h.hloDone) ? ENUM_BOX_SHORT_H : ENUM_BOX_FULL_H;
  }

  function drawEnumBox(ctx, h, x, y, w, blank, compactBlank, hi) {
    const handOnly = blank || !!h.hloDone;
    const fields = handOnly
      ? C.HLO_FIELDS.filter((f) => LEFT_TO_WRITE.indexOf(f.key) !== -1)
      : C.HLO_FIELDS;
    const boxH = mm(enumBoxMM(h, blank, compactBlank) - 2);
    ctx.fillStyle = "#fbfcfe";
    ctx.fillRect(x, y, w, boxH);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, boxH);

    ctx.fillStyle = NAVY;
    ctx.font = font(compactBlank ? 1.7 : 2.3, 800);
    const boxTitle = hi
      ? (handOnly ? htxt("enumShort", "") : htxt("enumFull", ""))
      : (handOnly
        ? "House-listing already done — write these 4 numbers (the rest is in the portal)"
        : "Enumerator's house-listing particulars — filled by the enumerator, then entered in the app");
    ctx.fillText(truncate(ctx, boxTitle, w - mm(4)), x + mm(2), y + mm(compactBlank ? 0.55 : 1.3));

    const cols = 4;
    const rows = handOnly ? 1 : 5;
    const colW = (w - mm(4)) / cols;
    const startY = y + mm(compactBlank ? 2.1 : 4.7);
    const rowH = (boxH - mm(compactBlank ? 2.5 : 5.8)) / rows;
    const flags = h.flags || {};
    fields.forEach((f, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      if (r >= rows) return;
      const fx = x + mm(2) + colW * c;
      const fy = startY + rowH * r;
      const v = blank ? "" : enumValue(h.hlo, f.key, hi);
      const fname = hi && f.hi ? f.hi : (f.short || f.label);
      if (!v) {
        drawWriteLine(ctx, fx, fy, colW - mm(3), fname, "",
          compactBlank ? 1.8 : 2.1, compactBlank ? 1.7 : 2.1);
      } else {
        drawPair(ctx, fx, fy, colW - mm(3), fname, v, flags[f.key]);
      }
    });
    return y + boxH + mm(compactBlank ? 1.4 : 2.4);
  }

  function drawTableHead(ctx, persons, y, qW, colW, x, t, hi) {
    const L = hi && LBL.hi ? LBL.hi : LBL.en;
    const h = mm(t.tableHeadH);
    ctx.fillStyle = HEAD_BG;
    ctx.fillRect(x, y, qW + colW * persons.length, h);
    ctx.fillStyle = NAVY;
    ctx.font = font(t.qHead, 800);
    ctx.fillText(L.q, x + mm(1.4), y + h * 0.3);
    persons.forEach((p, i) => {
      const px = x + qW + colW * i + mm(1.4);
      ctx.font = font(t.nameSize, 800);
      ctx.fillText(truncate(ctx, p.name || L.person + " " + (i + 1), colW - mm(3)), px, y + h * 0.14);
      ctx.font = font(t.subSize, 400);
      ctx.fillStyle = MUTED;
      const bits = [p.relation, p.sex].filter(Boolean)
        .map((v) => (hi && HI && HI.values[v] ? HI.values[v] : v)).join(" · ");
      ctx.fillText(truncate(ctx, bits || " ", colW - mm(3)), px, y + h * 0.62);
      ctx.fillStyle = NAVY;
    });
    return y + h;
  }

  function drawRows(ctx, rows, persons, y, qW, colW, x, showHindi, blank, t) {
    rows.forEach((r, index) => {
      const bottom = y + r.h;
      const totalW = qW + colW * persons.length;
      const bandH = r.secStart && !r.inlineSec ? mm(t.secH) : 0;
      ctx.fillStyle = SECTION_TINTS[r.sec] || (index % 2 === 1 ? ALT_BG : "#ffffff");
      ctx.fillRect(x, y, totalW, r.h);
      /* The section name runs across the full table width. */
      if (r.secStart && !r.inlineSec) {
        ctx.fillStyle = SECTION_BANDS[r.sec] || "#e2e8f4";
        ctx.fillRect(x, y, totalW, bandH);
        ctx.fillStyle = NAVY;
        ctx.font = font(t.secSize, 800);
        ctx.fillText(r.secLabel || String(r.sec || "").toUpperCase(), x + mm(1.4), y + mm(t.secH * 0.26));
      } else if (r.secStart && r.inlineSec) {
        /* Section names sit inline with the first question of the section, so
           mark the section only with a slim colour edge and a divider. */
        ctx.fillStyle = SECTION_BANDS[r.sec] || "#e2e8f4";
        ctx.fillRect(x, y, mm(1.0), r.h);
        ctx.fillStyle = "#c9d4ea";
        ctx.fillRect(x, y, totalW, 0.9);
      } else if (index === 0 || rows[index - 1].sec !== r.sec) {
        ctx.fillStyle = "#c9d4ea";
        ctx.fillRect(x, y, totalW, 0.9);
      }
      let ty = y + bandH + mm(t.padY);
      ctx.fillStyle = INK;
      ctx.font = font(t.qSize, 600);
      r.en.forEach((line, i) => ctx.fillText(line, x + mm(1.4), ty + i * mm(t.qLine)));
      ty += r.en.length * mm(t.qLine);
      if (showHindi && r.hi.length) {
        ctx.fillStyle = MUTED;
        ctx.font = font(t.hiSize, 400);
        r.hi.forEach((line, i) => ctx.fillText(line, x + mm(1.4), ty + i * mm(t.hiLine)));
      }
      persons.forEach((p, i) => {
        const cx = x + qW + colW * i;
        const flagged = r.flags && r.flags[i];
        if (flagged) {
          ctx.fillStyle = RED_BG;
          ctx.fillRect(cx + 0.5, y + 0.5, colW - 1, r.h - 1);
        }
        ctx.fillStyle = flagged ? RED : INK;
        ctx.font = font(t.pSize, flagged ? 700 : 500);
        const lines = r.cells[i] || [];
        const maxLines = Math.max(1, Math.floor((r.h - bandH - mm(t.padY * 2)) / mm(t.pLine)));
        lines.slice(0, maxLines).forEach((line, li) => {
          ctx.fillText(line, cx + mm(1.4), y + bandH + mm(t.padY) + li * mm(t.pLine));
        });
        if (blank) {
          ctx.strokeStyle = "#e3e8f0";
          for (let ly = y + bandH + mm(t.padY) + mm(t.pLine) * 0.95; ly < bottom - mm(0.7); ly += mm(t.pLine)) {
            ctx.beginPath();
            ctx.moveTo(cx + mm(1.2), ly);
            ctx.lineTo(cx + colW - mm(1.2), ly);
            ctx.stroke();
          }
        }
        ctx.strokeStyle = LINE;
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, bottom);
        ctx.stroke();
      });
      ctx.strokeStyle = LINE;
      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x + totalW, bottom);
      ctx.stroke();
      y = bottom;
    });
    return y;
  }

  function drawFlag(ctx, x, y, w) {
    const h = w * 0.66;
    ctx.fillStyle = "#ff9933"; ctx.fillRect(x, y, w, h / 3);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y + h / 3, w, h / 3);
    ctx.fillStyle = "#138808"; ctx.fillRect(x, y + (2 * h) / 3, w, h / 3);
    const cx = x + w / 2, cy = y + h / 2, r = h / 5.4;
    ctx.strokeStyle = "#000080";
    ctx.lineWidth = Math.max(0.3, w * 0.012);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#000080";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(0.25, w * 0.01);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
  }

  function drawHeart(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 2, s / 2);
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.bezierCurveTo(-1.25, 0.2, -1, -1.1, 0, -0.35);
    ctx.bezierCurveTo(1, -1.1, 1.25, 0.2, 0, 1);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  /* Logo cache for the PDF. */
  let logoImg = null;
  let logoPromise = null;
  function loadLogo() {
    if (logoPromise) return logoPromise;
    logoPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { logoImg = img; resolve(img); };
      img.onerror = () => resolve(null);
      img.src = "icons/icon-192.png";
    });
    return logoPromise;
  }

  /* Side credit in the right margin: the logo with FORM below it. */
  function drawSideLogo(ctx) {
    /* Keep the logo and its FORM caption inside the right margin, never past
       the page edge. */
    const size = mm(7.2);
    const x = mm(PAGE.w - MARGIN + 0.4);
    const y = mm(PAGE.h / 2 - 14);
    if (logoImg) {
      ctx.drawImage(logoImg, x, y, size, size);
      ctx.fillStyle = NAVY;
      ctx.font = font(1.9, 800);
      ctx.textAlign = "center";
      ctx.fillText("FORM", x + size / 2, y + size + mm(2.4));
      ctx.textAlign = "left";
    } else {
      drawFlag(ctx, mm(PAGE.w - 5.8), mm(PAGE.h / 2 - 12), mm(4));
      ctx.save();
      ctx.translate(mm(PAGE.w - 3.4), mm(PAGE.h / 2 + 10));
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = MUTED;
      ctx.font = font(1.85, 700);
      ctx.fillText("wassayknp", 0, -mm(1));
      ctx.restore();
    }
  }

  function drawFooter(ctx, meta, compactBlank, hi) {
    const x = mm(MARGIN);
    const w = mm(PAGE.w - MARGIN * 2);
    const y1 = mm(PAGE.h - (compactBlank ? 10.9 : MARGIN + 6.1));
    const y2 = mm(PAGE.h - (compactBlank ? 7.0 : MARGIN + 2.4));
    ctx.strokeStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(x, y1 - mm(compactBlank ? 1.5 : 1.8));
    ctx.lineTo(x + w, y1 - mm(compactBlank ? 1.5 : 1.8));
    ctx.stroke();

    ctx.fillStyle = MUTED;
    ctx.font = font(compactBlank ? 1.5 : 1.75, 400);
    const disclaimer = hi
      ? htxt("disclaimer", "")
      : "Disclaimer: not an official Census form and not connected to the Government of India. This sheet only helps you prepare; your answers count only on se.census.gov.in or when you give them to the enumerator.";
    ctx.fillText(truncate(ctx, disclaimer, w - mm(compactBlank ? 50 : 62)), x, y1);

    ctx.textAlign = "right";
    ctx.font = font(compactBlank ? 1.7 : 1.9, 700);
    ctx.fillStyle = meta.hasRed ? RED : MUTED;
    const rightNote = meta.hasRed ? (hi ? htxt("red", "") : "✗ Red = correction needed (officer)") : meta.maskNote;
    ctx.fillText(truncate(ctx, rightNote, mm(compactBlank ? 48 : 60)), x + w, y1);
    ctx.textAlign = "left";

    ctx.fillStyle = NAVY;
    ctx.font = font(compactBlank ? 1.75 : 2.0, 700);
    const lead = hi ? htxt("creditLead", "") : "Made to help people in Census of India 2027";
    ctx.fillText(lead, x, y2);
    let cx = x + ctx.measureText(lead).width + mm(1.8);
    drawFlag(ctx, cx, y2 + mm(0.2), mm(compactBlank ? 3.0 : 3.3));
    cx += mm(compactBlank ? 4.8 : 5.1);
    ctx.fillStyle = MUTED;
    ctx.font = font(compactBlank ? 1.6 : 1.9, 400);
    const credit = hi ? htxt("creditTail", "") : "· Developed by wassayknp with";
    ctx.fillText(credit, cx, y2);
    cx += ctx.measureText(credit).width + mm(1.1);
    drawHeart(ctx, cx, y2 + mm(0.2), mm(2.6), "#b3261e");

    ctx.textAlign = "right";
    ctx.font = font(compactBlank ? 1.7 : 1.9, 700);
    ctx.fillStyle = MUTED;
    ctx.fillText(meta.pageLabel, x + w, y2);
    ctx.textAlign = "left";
  }

  function makeCanvas() {
    const c = document.createElement("canvas");
    c.width = Math.round(mm(PAGE.w) * SCALE);
    c.height = Math.round(mm(PAGE.h) * SCALE);
    const ctx = c.getContext("2d");
    ctx.scale(SCALE, SCALE);
    ctx.textBaseline = "top";
    return { canvas: c, ctx };
  }

  /* The height drawHeader() really uses, so the table can fill the page
     exactly instead of leaving a gap under the last row. */
  function headerHeight(household, blank, compactBlank) {
    if (compactBlank) return mm(CB.headH);
    let h = MARGIN + 6.2 + 3.2 + 2.4 + 3 * 3.6 + 1.2;
    if (!blank && household && household.seDone && household.seId) h += 3.6;
    if (blank || (household && household.extra)) h += 3.6;
    h += (enumBoxMM(household, blank) - 2) + 2.4;
    return mm(h);
  }

  /* ---------- public ---------- */
  function render(input) {
    /* Blank sheet: empty columns to write by hand — no saved answers, no IDs. */
    const blank = !!input.blank;
    const blankCols = Math.max(1, Math.min(MAX_PERSONS, Number(input.blankCols) || MAX_PERSONS));
    const persons = blank
      ? Array.from({ length: blankCols }, () => ({}))
      : (input.persons || []).slice(0, 24);
    const household = input.household || {};
    const opts = { fullIds: !!input.fullIds };
    const probe = makeCanvas();
    const contentW = mm(PAGE.w - MARGIN * 2);

    /* Compact: four people on one A4 page, English only. It works for a blank
       sheet too, where the rows still leave a line to write on. */
    /* Hindi sheet: questions, section names, labels and fixed answers all in
       Hindi. The English sheet can print Hindi under each question instead. */
    const hi = input.lang === "hi" && !!HI;
    const L = hi && LBL.hi ? LBL.hi : LBL.en;
    const compact = !!input.compact;
    const compactBlank = blank && compact;
    const showHindi = !!input.hindi && !compact && !hi;
    const baseT = compactBlank
      ? Object.assign({}, T_COMPACT, {
        tableHeadH: CB.tableHeadH, footerH: CB.footerH, subSize: 1.5
      })
      : compact ? T_COMPACT : T;
    const ratio = compact
      ? (hi ? 0.34 : 0.30)
      : persons.length <= 1 ? 0.44 : persons.length === 2 ? 0.33 : persons.length <= 4 ? 0.31 : 0.29;
    const qW = Math.min(mm(compact ? 104 : 120), Math.max(mm(54), contentW * ratio));

    const blocks = [];
    for (let i = 0; i < persons.length; i += MAX_PERSONS) blocks.push(persons.slice(i, i + MAX_PERSONS));
    if (!blocks.length) blocks.push([]);

    const headH = headerHeight(household, blank, compactBlank);
    const avail = mm(PAGE.h) - headH - mm(baseT.footerH) - mm(baseT.tableHeadH);
    const maxPages = compact ? 1 : 2;
    const minScale = compact ? 0.66 : 0.8;
    const ready = [];
    blocks.forEach((group, blockIndex) => {
      const shown = group.length ? group : [{}];
      const colW = (contentW - qW) / shown.length;
      const buildRows = (t, s) => C.QUESTIONS.map((q, qi) => {
        const keys = C.QUESTION_FIELDS[q.n] || [];
        const row = {
          n: q.n, q: hi ? q.hi : q.en, hi: q.hi, sec: q.section,
          secLabel: hi ? (HI.sections[q.section] || q.section) : String(q.section).toUpperCase(),
          secStart: qi === 0 || C.QUESTIONS[qi - 1].section !== q.section,
          inlineSec: compactBlank,
          values: shown.map((p) => {
            const a = answer(q.n, p, opts);
            return hi ? hindiAnswer(a) : a;
          }),
          flags: shown.map((p) => isFlagged(p.flags, keys))
        };
        const measured = Object.assign(row, measureRow(probe.ctx, row, colW, showHindi, qW, t));
        if (blank) measured.h = Math.max(measured.h, compactBlank ? mm(CB.rowH) : mm(compact ? 2.4 : 6.2) * s);
        return measured;
      });

      let scale = 1;
      if (compact) {
        /* Grow the type to the largest size that still keeps all 40 questions
           on one page, then spread the leftover height across the rows. */
        let lo = minScale, hi = 1.5, best = minScale;
        for (let i = 0; i < 12; i++) {
          const mid = (lo + hi) / 2;
          if (paginate(buildRows(scaleT(mid, baseT), mid), avail).length <= 1) { best = mid; lo = mid; }
          else hi = mid;
        }
        scale = best;
      } else {
        for (;;) {
          const pages = paginate(buildRows(scaleT(scale, baseT), scale), avail);
          if (pages.length <= maxPages || scale <= minScale) break;
          scale = Math.max(minScale, scale - 0.04);
        }
      }
      const t = scaleT(scale, baseT);
      const rows = buildRows(t, scale);
      if (compact) {
        const used = rows.reduce((sum, r) => sum + r.h, 0);
        const slack = avail - used - mm(0.25);
        if (slack > 0) rows.forEach((r) => { r.h += slack / rows.length; });
      }
      paginate(rows, avail).forEach((pageRows) => ready.push({ group, shown, rowsPage: pageRows, colW, qW, blockIndex, t }));
    });

    const total = ready.length;
    const blockCount = blocks.length;

    const anyRed = ready.some((page) => page.rowsPage.some((r) => r.flags && r.flags.some(Boolean)));
    const maskNote = blank
      ? (hi ? htxt("blankNote", "") : "Blank sheet — write the answers in the columns")
      : input.fullIds
        ? (hi ? htxt("fullIdsNote", "") : "Full numbers, as typed")
        : (hi ? htxt("maskedNote", "") : "IDs show the last 4 digits only");

    const labels = [];
    const pageNames = [];
    const canvases = ready.map((page, index) => {
      const { canvas, ctx } = makeCanvas();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, mm(PAGE.w), mm(PAGE.h));

      const pageInBlock = ready.slice(0, index).filter((p) => p.blockIndex === page.blockIndex).length + 1;
      const part = String.fromCharCode(96 + Math.min(pageInBlock, 26));
      const firstPerson = page.blockIndex * MAX_PERSONS + 1;
      const lastPerson = page.blockIndex * MAX_PERSONS + page.shown.length;
      const label = blank
        ? L.blank
        : blockCount > 1
          ? L.persons + " " + firstPerson + "–" + lastPerson
          : L.family;

      const x = mm(MARGIN);
      const w = contentW;
      let y = drawHeader(ctx, household, input.refIso, label, blank, compactBlank, hi);
      const tableTop = y;
      y = drawTableHead(ctx, page.shown, y, page.qW, page.colW, x, page.t, hi);
      const endY = drawRows(ctx, page.rowsPage, page.shown, y, page.qW, page.colW, x, showHindi, blank, page.t);

      ctx.strokeStyle = "#aab4c4";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, tableTop, w, endY - tableTop);

      const pageLabel = hi
        ? htxt("page", "पृष्ठ") + " " + (index + 1) + " / " + total + (pageInBlock > 1 ? htxt("continued", "") : "")
        : (blockCount > 1
          ? "Page " + (page.blockIndex + 1) + part
          : "Page " + (index + 1)) +
          " of " + total + (pageInBlock > 1 ? " · continued" : "");
      labels.push(pageLabel);
      pageNames.push((page.shown[0] || {}).name || "");
      drawFooter(ctx, { maskNote, hasRed: anyRed, pageLabel }, compactBlank, hi);
      drawSideLogo(ctx);
      return canvas;
    });

    /* Row pitch in mm, so the blank sheet can be checked for writing room. */
    const rowMM = ready.length ? ready[0].rowsPage.map((r) => Math.round((r.h / MM) * 100) / 100) : [];

    return { canvases, labels, pages: canvases.length, pageNames, rowMM };
  }

  /* ---------- PDF: one JPEG per A4 landscape page ---------- */
  function toPdf(canvases) {
    const enc = new TextEncoder();
    const chunks = [];
    let len = 0;
    const push = (data) => {
      const u8 = typeof data === "string" ? enc.encode(data) : data;
      chunks.push(u8);
      len += u8.length;
    };
    const offsets = {};
    const obj = (num, body, stream) => {
      offsets[num] = len;
      push(num + " 0 obj\n" + body + "\n");
      if (stream) { push("stream\n"); push(stream); push("\nendstream\n"); }
      push("endobj\n");
    };
    const pageW = 841.89;
    const pageH = 595.28;
    push("%PDF-1.4\n");

    const n = canvases.length;
    const kids = [];
    for (let i = 0; i < n; i++) kids.push((3 + i * 3) + " 0 R");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + n + " >>");

    canvases.forEach((canvas, i) => {
      const pageId = 3 + i * 3;
      const contentId = 4 + i * 3;
      const imageId = 5 + i * 3;
      const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
      const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);

      obj(pageId, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pageW + " " + pageH +
        "] /Resources << /XObject << /Im0 " + imageId + " 0 R >> >> /Contents " + contentId + " 0 R >>");
      const cbytes = enc.encode("q " + pageW + " 0 0 " + pageH + " 0 0 cm /Im0 Do Q");
      obj(contentId, "<< /Length " + cbytes.length + " >>", cbytes);
      obj(imageId, "<< /Type /XObject /Subtype /Image /Width " + canvas.width + " /Height " + canvas.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + bytes.length + " >>", bytes);
    });

    const maxId = 2 + n * 3;
    const xrefAt = len;
    let xref = "xref\n0 " + (maxId + 1) + "\n0000000000 65535 f \n";
    for (let id = 1; id <= maxId; id++) {
      xref += ("0000000000" + (offsets[id] || 0)).slice(-10) + " 00000 n \n";
    }
    push(xref);
    push("trailer\n<< /Size " + (maxId + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefAt + "\n%%EOF\n");

    return new Blob(chunks, { type: "application/pdf" });
  }

  return { render, toPdf, answer, loadLogo };
})();
