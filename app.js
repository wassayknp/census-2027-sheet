/* Census 2027 Family Answer Sheet — form logic.
   All answers stay in this browser (localStorage). Nothing is uploaded. */
(function () {
  "use strict";
  const C = window.CENSUS;
  const SHEET = window.CENSUS_SHEET;
  const LS_KEY = "census2027.sheet.v2";
  const $ = (sel, root) => (root || document).querySelector(sel);

  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));

  /* ---------- model ---------- */
  let uid = 0;
  function newPerson(relation) {
    return {
      id: "p" + Date.now().toString(36) + (++uid),
      name: "", relation: relation || "", sex: "",
      dob: "", dobY: "", dobM: "", dobD: "", age: "",
      marital: "", ageAtMarriage: "", spouseName: "", spouseMemberId: "",
      nationality: "", nationalityOther: "", religion: "", religionOther: "",
      casteCategory: "", caste: "",
      fatherMemberId: "", fatherFromFamily: false, fatherName: "", fatherDob: "",
      fatherBirthState: "", fatherBirthDistrict: "", fatherBirthTown: "",
      motherMemberId: "", motherFromFamily: false, motherName: "", motherDob: "",
      motherBirthState: "", motherBirthDistrict: "", motherBirthTown: "",
      hasDisability: "", disabilities: [], disabilityOther: "",
      motherTongue: "", motherTongueOther: "", otherLanguages: [],
      literate: "", digitalLiteracy: "",
      attending: "", education: "", stream: "",
      worked: "", activity: "", occupation: "", industry: "", workerClass: "",
      nonEconomic: "", seeking: "", travel: "",
      birthPlaceType: "", birthPlaceVillage: "", birthDistrict: "", birthState: "",
      lastResidence: "", lastResidencePlace: "", lastResidenceState: "",
      migrationReason: "", stayYears: "", sinceBirth: false, permanentAddress: "",
      permanentCity: "", permanentDistrict: "", permanentState: "", permanentCountry: "",
      childrenSurviving: "", childrenSurvivingMale: "", childrenSurvivingFemale: "",
      childrenEverBorn: "", childrenEverBornMale: "", childrenEverBornFemale: "",
      childrenLastYear: "", childrenLastYearMale: "", childrenLastYearFemale: "",
      covidVaccinated: "", covidLocation: "", covidState: "", covidDistrict: "", bankAccounts: "",
      hasAadhaar: "", hasVoterId: "", hasPassport: "",
      mobileNo: "", aadhaarNo: "", voterIdNo: "", passportNo: "",
      drivingLicence: "", flags: {}
    };
  }

  const EMPTY_HOUSEHOLD = {
    state: "", district: "", village: "", house: "",
    head: "", mobile: "", seId: "", seDone: false, refDate: "today", extra: "",
    hloDone: true, flags: {}, hlo: {}
  };

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && Array.isArray(s.persons) && s.persons.length) {
          s.household = Object.assign({}, EMPTY_HOUSEHOLD, s.household || {});
          s.household.flags = Object.assign({}, s.household.flags || {});
          s.household.hlo = Object.assign({}, s.household.hlo || {});
          s.persons = s.persons.map((p) => {
            const np = Object.assign(newPerson(), p);
            if (!np.dobY && np.dob) {
              const parts = String(np.dob).split("-");
              np.dobY = parts[0] || "";
              np.dobM = parts[1] || "";
              np.dobD = parts[2] || "";
            }
            if (np.dobD && np.dobD.length === 1) np.dobD = "0" + np.dobD;
            if (!np.dob && np.dobY) np.dob = composeDob(np);
            if (!np.hasDisability && Array.isArray(np.disabilities) && np.disabilities.length) {
              np.hasDisability = "Yes";
            }
            /* A saved male and female count sets the total for the sheet. */
            ["childrenSurviving", "childrenEverBorn", "childrenLastYear"].forEach((b) => {
              if (np[b + "Male"] !== "" || np[b + "Female"] !== "") np[b] = childTotal(np, b);
            });
            /* Answers saved before the yes / no gates existed count as a yes. */
            if (!np.covidVaccinated && np.covidLocation) np.covidVaccinated = "Yes";
            if (!np.hasAadhaar && np.aadhaarNo) np.hasAadhaar = "Yes";
            if (!np.hasVoterId && np.voterIdNo) np.hasVoterId = "Yes";
            if (!np.hasPassport && np.passportNo) np.hasPassport = "Yes";
            if (!np.digitalLiteracy) {
              if (np.digitalComputer === "Yes" || np.digitalMobile === "Yes" || np.digitalInternet === "Yes") {
                np.digitalLiteracy = "Yes (Digitally Literate)";
              } else if (np.digitalComputer || np.digitalMobile || np.digitalInternet) {
                np.digitalLiteracy = "No (Not Digitally Literate)";
              }
            }
            np.flags = np.flags || {};
            return np;
          });
          if (!s.persons.some((p) => p.id === s.activeId)) s.activeId = s.persons[0].id;
          clearInvalidParentLinks(s.persons);
          return s;
        }
      }
    } catch (e) { /* start fresh */ }
    const first = newPerson("Head of household");
    return {
      household: Object.assign({}, EMPTY_HOUSEHOLD, { flags: {}, hlo: {} }),
      persons: [first], activeId: first.id
    };
  }

  let saveTimer = null;
  function save() {
    const badge = $("#saveState");
    badge.textContent = "Saving…";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(state));
        badge.textContent = "Saved on this phone";
      } catch (e) {
        badge.textContent = "Could not save — storage is full";
      }
    }, 350);
  }

  const active = () => state.persons.find((p) => p.id === state.activeId) || state.persons[0];

  /* ---------- dates ---------- */
  function refISO() {
    const r = state.household.refDate;
    if (r === "today") {
      const d = new Date();
      return d.toISOString().slice(0, 10);
    }
    return r || "2027-03-01";
  }
  /* Date of birth may be a year (1985), a month and year (1985-03) or a full date. */
  function parseDob(v) {
    const m = /^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?$/.exec(String(v || "").trim());
    if (!m) return null;
    const y = +m[1], mo = m[2] ? +m[2] : 0, d = m[3] ? +m[3] : 0;
    if (!y || y < 1900 || mo > 12 || d > 31) return null;
    return { y: y, m: mo, d: d };
  }
  function composeDob(p) {
    const y = String(p.dobY || "").trim();
    if (!/^\d{4}$/.test(y)) return "";
    const mo = String(p.dobM || "").trim();
    const d = String(p.dobD || "").trim();
    if (!mo) return y;
    return d ? y + "-" + mo + "-" + d : y + "-" + mo;
  }
  function ageFrom(dob, ref) {
    const b = parseDob(dob);
    const r = new Date(ref + "T00:00:00");
    if (!b || isNaN(r.getTime())) return "";
    let a = r.getFullYear() - b.y;
    if (b.m) {
      const rm = r.getMonth() + 1;
      if (rm < b.m || (rm === b.m && b.d && r.getDate() < b.d)) a--;
    }
    return a < 0 ? "" : String(a);
  }

  function banner() {
    const el = $("#dateBanner");
    const h = state.household;
    const d = C.stateDates(h.state);
    if (!h.state) {
      el.innerHTML =
        '<span class="banner-title">Choose your State or Union Territory in Step 1</span>' +
        "Then this bar shows your self-enumeration days, when the enumerator visits, and the census day used for ages." +
        '<span class="banner-note">Dates from the Registrar General\'s notifications of 5 Sep 2026 and 30 Oct 2026.</span>';
      return;
    }
    const title = d.group === "A" || d.group === "B"
      ? esc(h.state) + " · self-enumeration " + esc(d.se)
      : esc(h.state) + " · " + esc(d.se);
    el.innerHTML =
      '<span class="banner-title">' + title + "</span>" +
      "Enumerator visits <b>" + esc(d.enumerator) + "</b> · revisional round " + esc(d.revisional) +
      " · ages counted on <b>" + esc(d.ref) + "</b>" +
      '<span class="banner-note">' +
      (d.note ? esc(d.note) + " " : "") +
      "Self-enumeration happens on se.census.gov.in during those days." +
      "</span>";
  }

  /* ---------- field helpers ---------- */
  function wrap(show, inner, tag) {
    return '<' + (tag || "label") + ' class="field"' + (show ? ' data-show="' + show + '"' : "") + ">" + inner + "</" + (tag || "label") + ">";
  }
  function lab(label, hi) {
    return '<span class="lab">' + esc(label) + (hi ? "<small>" + esc(hi) + "</small>" : "") + "</span>";
  }
  function optionsHTML(opts, selected, placeholder) {
    let s = '<option value="">' + esc(placeholder || "— choose —") + "</option>";
    opts.forEach((o) => {
      s += '<option value="' + esc(o) + '"' + (o === selected ? " selected" : "") + ">" + esc(o) + "</option>";
    });
    return s;
  }
  function sel(label, hi, key, p, opts, o) {
    o = o || {};
    return wrap(o.show, lab(label, hi) +
      '<select data-key="' + key + '"' + (o.id ? ' id="' + o.id + '"' : "") + ">" +
      optionsHTML(opts, p[key], o.placeholder) + "</select>");
  }
  function txt(label, hi, key, p, o) {
    o = o || {};
    return wrap(o.show, lab(label, hi) +
      '<input data-key="' + key + '" type="' + (o.type || "text") + '"' +
      (o.type === "number" || o.type === "tel" ? ' inputmode="numeric"' : "") +
      (o.type === "date" ? ' inputmode="numeric"' : "") +
      ' autocomplete="off" value="' + esc(p[key]) + '"' +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") +
      (o.list ? ' list="' + o.list + '"' : "") +
      (o.maxlength ? ' maxlength="' + o.maxlength + '"' : "") +
      (o.pattern ? ' pattern="' + esc(o.pattern) + '"' : "") +
      (o.max ? ' min="0" max="' + o.max + '"' : "") + ">" +
      (o.hint ? '<span class="inline-note">' + o.hint + "</span>" : ""));
  }
  function area(label, hi, key, p, o) {
    o = o || {};
    return wrap(o.show, lab(label, hi) +
      '<textarea data-key="' + key + '" rows="2" placeholder="' + esc(o.placeholder || "") + '">' +
      esc(p[key]) + "</textarea>");
  }
  function radios(label, hi, key, p, opts, o) {
    o = o || {};
    const name = "r" + p.id + key;
    let inner = lab(label, hi) + '<div class="radios">';
    opts.forEach((v) => {
      inner += '<label class="' + (p[key] === v ? "on" : "") + '"><input type="radio" name="' + name +
        '" data-key="' + key + '" value="' + esc(v) + '"' + (p[key] === v ? " checked" : "") + "> " + esc(v) + "</label>";
    });
    inner += "</div>";
    return wrap(o.show, inner, "div");
  }
  function checks(label, hi, key, p, opts, o) {
    o = o || {};
    const arr = Array.isArray(p[key]) ? p[key] : [];
    let inner = lab(label, hi) + '<div class="checks">';
    opts.forEach((v) => {
      const on = arr.indexOf(v) !== -1;
      inner += '<label class="' + (on ? "on" : "") + '"><input type="checkbox" data-key="' + key +
        '" data-kind="multi" value="' + esc(v) + '"' + (on ? " checked" : "") + "> " + esc(v) + "</label>";
    });
    inner += "</div>";
    return wrap(o.show, inner, "div");
  }

  const MONTHS = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  function monthOptions(v) {
    let s = '<option value="">— month —</option>';
    MONTHS.forEach((name, i) => {
      const val = ("0" + (i + 1)).slice(-2);
      s += '<option value="' + val + '"' + (v === val ? " selected" : "") + ">" +
        val + " · " + name + "</option>";
    });
    return s;
  }
  function yearOptions(v) {
    const top = new Date().getFullYear() + 1;
    let s = '<option value="">— year —</option>';
    for (let y = top; y >= 1900; y--) {
      const val = String(y);
      s += '<option value="' + val + '"' + (v === val ? " selected" : "") + ">" + val + "</option>";
    }
    return s;
  }
  function daysInMonth(month, year) {
    const m = Number(month);
    if (!m) return 31;
    if (m === 2) {
      const y = Number(year);
      const leap = y ? (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) : false;
      return leap ? 29 : 28;
    }
    return [4, 6, 9, 11].indexOf(m) !== -1 ? 30 : 31;
  }
  function dayOptions(selected, month, year) {
    const max = daysInMonth(month, year);
    let s = '<option value="">— day —</option>';
    for (let d = 1; d <= max; d++) {
      const val = ("0" + d).slice(-2);
      s += '<option value="' + val + '"' + (selected === val ? " selected" : "") + ">" + val + "</option>";
    }
    return s;
  }
  /* Q4 date of birth: one field with DD, MM and YYYY drop-downs, so a full
     date, a month and year, or the year alone can be given — no spinner arrows. */
  function dobFields(p) {
    return '<div class="field dob-single">' +
      '<span class="lab">Date of birth (Q4a) <small>जन्म तिथि — DD / MM / YYYY</small></span>' +
      '<div class="dob-inline">' +
        '<label class="dob-part"><span class="dob-tag">Day</span>' +
          '<select data-key="dobD">' + dayOptions(p.dobD, p.dobM, p.dobY) + '</select></label>' +
        '<label class="dob-part"><span class="dob-tag">Month</span>' +
          '<select data-key="dobM">' + monthOptions(p.dobM) + '</select></label>' +
        '<label class="dob-part"><span class="dob-tag">Year</span>' +
          '<select data-key="dobY">' + yearOptions(p.dobY) + '</select></label>' +
      '</div>' +
      '<span class="inline-note">Leave the day and month blank when they are not known — the year alone gives the age.</span>' +
      "</div>";
  }
  /* The day list follows the month and year, so 31 February cannot be picked. */
  function syncDayOptions(p, card) {
    const el = card && card.querySelector('[data-key="dobD"]');
    if (!el) return;
    const max = daysInMonth(p.dobM, p.dobY);
    if (p.dobD && Number(p.dobD) > max) p.dobD = "";
    el.innerHTML = dayOptions(p.dobD, p.dobM, p.dobY);
    el.value = p.dobD || "";
  }
  function group(label, hi, inner) {
    return '<div class="qgroup"><h4>' + esc(label) + (hi ? " <small>" + esc(hi) + "</small>" : "") +
      '</h4><div class="grid">' + inner + "</div></div>";
  }
  /* Q11 / Q12: pick a member of this family (details are copied) or write them. */
  function parentGroup(p, kind) {
    const isFather = kind === "father";
    const k = isFather ? "father" : "mother";
    const n = isFather ? 11 : 12;
    const label = (isFather ? "Father" : "Mother") + "'s particulars";
    const hi = isFather ? "पिता का विवरण" : "माता का विवरण";
    const wantSex = isFather ? "Male" : "Female";
    let opts = '<option value="">— Not in this family / write below —</option>';
    state.persons.forEach((m) => {
      if (m.id === p.id || m.sex !== wantSex) return;
      opts += '<option value="' + esc(m.id) + '"' + (p[k + "MemberId"] === m.id ? " selected" : "") + ">" +
        esc(m.name || "Unnamed person") + (m.relation ? " (" + esc(m.relation) + ")" : "") + "</option>";
    });
    return '<div class="qgroup"><h4>Q' + n + " · " + esc(label) + " <small>" + esc(hi) + "</small></h4>" +
      '<label class="field"><span class="lab">Is the ' + esc(kind) + " listed in this family? " +
        '<small>' + (isFather ? "Only male" : "Only female") + ' members of this family are listed. Select one to copy the name, date of birth and birth place.</small></span>' +
        '<select data-key="' + k + 'MemberId">' + opts + "</select></label>" +
      (p[k + "FromFamily"]
        ? '<p class="family-badge">✓ From this family — details copied from ' + esc(p[k + "Name"] || "the member") + ". You can still edit them.</p>"
        : "") +
      '<div class="grid">' +
        txt(label + " — name (Q" + n + "a)", "नाम", k + "Name", p) +
        txt("Date of birth (Q" + n + "b)", "जन्म तिथि", k + "Dob", p, { placeholder: "1962 or 05/1962" }) +
        sel("State / UT of birth (Q" + n + "c)", "जन्म राज्य", k + "BirthState", p, C.STATES) +
        txt("District of birth (Q" + n + "d)", "जन्म ज़िला", k + "BirthDistrict", p) +
        txt("Town / village of birth (Q" + n + "e)", "जन्म गाँव / नगर", k + "BirthTown", p) +
      "</div></div>";
  }

  /* Q7: pick the husband or wife from this family (the name is copied), or
     write the name by hand. Works like the Q11 / Q12 parent picker. */
  function spouseGroup(p) {
    const want = p.sex === "Male" ? "Female" : p.sex === "Female" ? "Male" : "";
    let opts = '<option value="">— Not in this family / write below —</option>';
    state.persons.forEach((m) => {
      if (m.id === p.id) return;
      if (want && m.sex && m.sex !== want) return;
      opts += '<option value="' + esc(m.id) + '"' + (p.spouseMemberId === m.id ? " selected" : "") + ">" +
        esc(m.name || "Unnamed person") + (m.relation ? " (" + esc(m.relation) + ")" : "") + "</option>";
    });
    return '<div class="qgroup" data-show="everMarried"><h4>Q7 · Spouse name <small>पति/पत्नी का नाम</small></h4>' +
      '<div class="grid">' +
      '<label class="field"><span class="lab">Is the spouse listed in this family? ' +
        '<small>Select the husband or wife to copy the name. You can still edit it.</small></span>' +
        '<select data-key="spouseMemberId">' + opts + "</select></label>" +
      txt("Spouse name (Q7)", "पति/पत्नी का नाम", "spouseName", p) +
      "</div></div>";
  }

  /* ---------- person form ---------- */
  /* Q37–39 are asked as yes / no first; the number is asked only when the
     answer is yes. Q36 (mobile) has no such gate in the schedule. */
  const ID_GATES = { aadhaar: "hasAadhaar", voterId: "hasVoterId", passport: "hasPassport" };
  function idBlock(p, kind) {
    const q = C.ID_KINDS.find((k) => k.key === kind);
    if (kind === "drivingLicence") {
      return radios(q.label + " (Q" + q.n + ")", "", "drivingLicence", p,
        ["Yes, available", "No", "Not yet applied"]);
    }
    const spec = kind === "mobile"
      ? { placeholder: "10 digits, starts 5–9", maxlength: 10, pattern: "[5-9][0-9]{9}", hint: "10 digits, starting with 5, 6, 7, 8 or 9." }
      : kind === "aadhaar"
        ? { placeholder: "12 digits", maxlength: 12, pattern: "[0-9]{12}", hint: "Aadhaar is exactly 12 digits — only digits can be typed.<span class=\"inline-note warn\" data-aadhnote></span>" }
        : { placeholder: "Number", hint: "" };
    const gate = ID_GATES[kind];
    const ask = gate
      ? radios(q.label + " available? (Q" + q.n + "a)", "उपलब्ध है?", gate, p, C.YES_NO)
      : "";
    return ask + txt(q.label + " (Q" + q.n + (gate ? "b" : "") + ")", "यदि उपलब्ध हो", kind + "No", p,
      gate ? Object.assign({}, spec, { show: gate }) : spec);
  }

  function personFormHTML(p) {
    const s = [];
    s.push('<p class="req-note" data-reqnote hidden></p>');
    s.push('<section class="section"><h3>Who they are · Q1–7</h3><div class="grid">');
    s.push(txt("Name of the person (Q1)", "व्यक्ति का नाम", "name", p, { placeholder: "Full name" }));
    s.push(sel("Relationship to head (Q2)", "मुखिया से संबंध", "relation", p, C.RELATIONS));
    s.push(radios("Sex (Q3)", "लिंग", "sex", p, C.SEX));
    s.push(group("Q4 · Date of birth and age", "जन्म तिथि और आयु",
      dobFields(p) +
      txt("Age in completed years (Q4b)", "पूर्ण वर्षों में आयु", "age", p, { type: "number", max: 130, hint: "Filled from the date of birth — you can correct it." }) +
      '<span class="inline-note" data-agehint></span>'));
    s.push(sel("Current marital status (Q5)", "वर्तमान वैवाहिक स्थिति", "marital", p, C.MARITAL));
    s.push(txt("Age at marriage (Q6)", "विवाह के समय आयु", "ageAtMarriage", p, { type: "number", max: 130, show: "everMarried" }));
    s.push(spouseGroup(p));
    s.push("</div></section>");

    s.push('<section class="section"><h3>Identity &amp; background · Q8–12</h3><div class="grid">');
    s.push(sel("Nationality as declared (Q8a)", "घोषित राष्ट्रीयता", "nationality", p, C.NATIONALITY));
    s.push(txt("Other country (Q8b)", "अन्य देश", "nationalityOther", p, { show: "nationalityOther" }));
    s.push(sel("Religion (Q9a)", "धर्म", "religion", p, C.RELIGION));
    s.push(txt("Other religion, please write (Q9b)", "अन्य धर्म", "religionOther", p, { show: "religionOther" }));
    s.push(sel("SC / ST / Caste (Q10a)", "अ.जा. / अ.ज.जा. / जाति", "casteCategory", p, C.CASTE_CATEGORY));
    s.push(txt("Caste / community name (Q10b)", "जाति / समुदाय का नाम", "caste", p, { show: "casteName", placeholder: "As written in your documents" }));
    s.push(parentGroup(p, "father"));
    s.push(parentGroup(p, "mother"));
    s.push("</div></section>");

    s.push('<section class="section"><h3>Disability &amp; languages · Q13–14</h3><div class="grid">');
    s.push(group("Q13 · Disability", "निःशक्तता",
      radios("Does the person have any disability? (Q13a)", "क्या किसी प्रकार की निःशक्तता है?", "hasDisability", p, C.YES_NO) +
      checks("Type of disability — tick all that apply (Q13b)", "निःशक्तता का प्रकार", "disabilities", p, C.DISABILITIES, { show: "disabilityYes" }) +
      txt("Any other disability (Q13c)", "अन्य निःशक्तता", "disabilityOther", p, { show: "disabilityOther" })));
    s.push(sel("Mother tongue (Q14a)", "मातृभाषा", "motherTongue", p, C.LANGUAGES));
    s.push(txt("Other mother tongue (Q14b)", "अन्य मातृभाषा", "motherTongueOther", p, { show: "langOther" }));
    s.push(checks("Other languages known (Q14c)", "अन्य भाषाएँ", "otherLanguages", p, C.LANGUAGES));
    s.push("</div></section>");

    s.push('<section class="section"><h3>Education · Q15–17</h3><div class="grid">');
    s.push(group("Q15 · Literacy and digital literacy status", "साक्षरता एवं डिजिटल साक्षरता",
      radios("Literacy status (Q15a)", "साक्षरता की स्थिति", "literate", p, C.LITERACY) +
      radios("Digital literacy status (Q15b)", "डिजिटल साक्षरता की स्थिति", "digitalLiteracy", p, C.DIGITAL_LITERACY)));
    s.push(group("Q16–17 · Education", "शिक्षा",
      radios("Status of attendance in educational institution (Q16)", "शैक्षणिक संस्थान में शिक्षा ग्रहण की स्थिति", "attending", p, C.ATTENDING) +
      sel("Highest educational level attained (Q17a)", "प्राप्त शिक्षा का उच्चतम स्तर", "education", p, C.EDUCATION, { show: "notNeverAttended" }) +
      sel("Stream / discipline (Q17b)", "संकाय / विषय", "stream", p, C.STREAM, { show: "eduStream" }) +
      '<span class="inline-note" data-attendnote></span>'));
    s.push("</div></section>");

    s.push('<section class="section"><h3>Work · Q18–25</h3><div class="grid">');
    s.push(radios("Worked any time during the last year? (Q18)", "पिछले वर्ष काम किया", "worked", p, ["Yes", "No"]));
    s.push(sel("Category of economic activity (Q19)", "आर्थिक कार्यकलाप की श्रेणी", "activity", p, C.ACTIVITY, { show: "workedYes" }));
    s.push(txt("Occupation (Q20)", "व्यवसाय", "occupation", p, { show: "workedYes", placeholder: "e.g. farmer, teacher, tailor", list: "occ-groups" }));
    s.push(txt("Industry, trade or service (Q21)", "उद्योग / व्यापार / सेवा", "industry", p, { show: "workedYes", placeholder: "e.g. paddy farming, primary school" }));
    s.push(sel("Class of worker (Q22)", "कर्मी का वर्ग", "workerClass", p, C.WORKER_CLASS, { show: "workedYes" }));
    s.push(sel("Non-economic activity (Q23)", "गैर-आर्थिक कार्यकलाप", "nonEconomic", p, C.NON_ECONOMIC, { show: "workedNo" }));
    s.push(sel("Seeking or available for work (Q24)", "काम की खोज में / उपलब्ध", "seeking", p, C.SEEKING, { show: "workedNo" }));
    s.push(sel("Travel to place of work (Q25)", "कार्यस्थल तक की यात्रा", "travel", p, C.TRAVEL, { show: "workedYes" }));
    s.push("</div></section>");

    s.push('<section class="section"><h3>Migration &amp; address · Q26–30</h3><div class="grid">');
    s.push(sel("Birth place (Q26a)", "जन्म स्थान", "birthPlaceType", p, C.BIRTH_PLACE_TYPE));
    s.push(txt("Birth place — village / town (Q26b)", "जन्म स्थान — गाँव / नगर", "birthPlaceVillage", p, { show: "bornElsewhere" }));
    s.push(txt("Birth place — district (Q26c)", "ज़िला", "birthDistrict", p, { show: "bornElsewhere" }));
    s.push(sel("Birth place — State / UT (Q26d)", "राज्य", "birthState", p, C.STATES, { show: "bornElsewhere" }));
    s.push(sel("Place of last residence (Q27a)", "पूर्व निवास स्थान", "lastResidence", p, C.LAST_RESIDENCE));
    s.push(txt("Last residence — village / town (Q27b)", "गाँव / नगर", "lastResidencePlace", p, { show: "moved" }));
    s.push(sel("Last residence — State / UT (Q27c)", "राज्य", "lastResidenceState", p, C.STATES, { show: "moved" }));
    s.push(sel("Reason for migration (Q28)", "स्थान परिवर्तन का कारण", "migrationReason", p, C.MIGRATION_REASON, { show: "moved" }));
    s.push(txt("Duration of stay here, in years (Q29)", "निवास की अवधि (वर्ष)", "stayYears", p, { type: "number", max: 130, show: "moved", hint: "Less than one year → 00" }));
    s.push(area("Permanent residential address (Q30a)", "स्थायी निवास पता", "permanentAddress", p, { placeholder: "House / building, street or lane, area, PIN" }));
    s.push(txt("Address — city / town (Q30b)", "नगर / गाँव", "permanentCity", p));
    s.push(txt("Address — district (Q30c)", "ज़िला", "permanentDistrict", p));
    s.push(sel("Address — State / UT (Q30d)", "राज्य / केंद्र शासित प्रदेश", "permanentState", p, C.STATES));
    s.push(txt("Address — country (Q30e)", "देश", "permanentCountry", p, { placeholder: "India" }));
    s.push("</div></section>");

    s.push('<section class="section"><h3>Children · Q31–33 <small>(women only)</small></h3><div class="grid">');
    s.push(group("Q31 · Children surviving at present", "वर्तमान में जीवित बच्चे",
      txt("Male count (Q31a)", "पुरुष", "childrenSurvivingMale", p, { type: "number", max: 40, show: "womanEverMarried" }) +
      txt("Female count (Q31b)", "महिला", "childrenSurvivingFemale", p, { type: "number", max: 40, show: "womanEverMarried" })));
    s.push(group("Q32 · Children ever born alive", "कभी भी जीवित पैदा हुए बच्चे",
      txt("Male count (Q32a)", "पुरुष", "childrenEverBornMale", p, { type: "number", max: 40, show: "womanEverMarried" }) +
      txt("Female count (Q32b)", "महिला", "childrenEverBornFemale", p, { type: "number", max: 40, show: "womanEverMarried" })));
    s.push(group("Q33 · Children born alive in the last one year", "पिछले एक वर्ष में जीवित जन्म",
      txt("Male count (Q33a)", "पुरुष", "childrenLastYearMale", p, { type: "number", max: 10, show: "womanNowMarried" }) +
      txt("Female count (Q33b)", "महिला", "childrenLastYearFemale", p, { type: "number", max: 10, show: "womanNowMarried" })));
    s.push('<span class="inline-note" data-childwarn></span>');
    s.push("</div></section>");

    s.push('<section class="section"><h3>Other particulars · Q34–40</h3><div class="grid">');
    s.push(group("Q34 · Place of Covid-19 vaccination", "कोविड-19 टीकाकरण का स्थान",
      radios("Was the person vaccinated for Covid-19? (Q34a)", "क्या टीकाकरण हुआ?", "covidVaccinated", p, C.YES_NO) +
      radios("Where was the vaccination given? (Q34b)", "टीकाकरण का स्थान", "covidLocation", p, C.COVID_LOCATION, { show: "covidYes" }) +
      sel("State / UT (Q34c)", "राज्य / केंद्र शासित प्रदेश", "covidState", p, C.STATES, { show: "covidInIndia" }) +
      txt("District (Q34d)", "ज़िला", "covidDistrict", p, { show: "covidInIndia" })));
    s.push(txt("Total number of bank accounts (Q35)", "बैंक खातों की संख्या", "bankAccounts", p, { type: "number", max: 30, placeholder: "0 if none" }));
    s.push(idBlock(p, "mobile"));
    s.push(idBlock(p, "aadhaar"));
    s.push(idBlock(p, "voterId"));
    s.push(idBlock(p, "passport"));
    s.push(idBlock(p, "drivingLicence"));
    s.push("</div></section>");

    return s.join("");
  }

  /* ---------- show / hide rules ---------- */
  const everMarried = (p) => !!p.marital && p.marital !== "Never married";
  const PREDICATES = {
    everMarried,
    womanEverMarried: (p) => p.sex === "Female" && everMarried(p),
    womanNowMarried: (p) => p.sex === "Female" && p.marital === "Currently married",
    workedYes: (p) => p.worked === "Yes",
    workedNo: (p) => p.worked === "No",
    moved: (p) => p.lastResidence && p.lastResidence !== "Same as birth place" && p.lastResidence !== "Same village / town",
    bornElsewhere: (p) => !!p.birthPlaceType && p.birthPlaceType !== "This village / town",
    nationalityOther: (p) => p.nationality === "Other country",
    religionOther: (p) => p.religion === "Other religions and persuasions",
    casteName: (p) => !!p.casteCategory,
    disabilityYes: (p) => p.hasDisability === "Yes",
    disabilityOther: (p) => p.hasDisability === "Yes" && Array.isArray(p.disabilities) && p.disabilities.indexOf("Any other") !== -1,
    langOther: (p) => p.motherTongue === "Other language",
    notNeverAttended: (p) => p.attending !== "Never attended",
    eduStream: (p) => p.attending !== "Never attended" && !!p.education && p.education !== "Below primary" && p.education !== "Primary",
    covidYes: (p) => p.covidVaccinated === "Yes",
    covidInIndia: (p) => p.covidVaccinated === "Yes" && p.covidLocation === "Within India",
    hasAadhaar: (p) => p.hasAadhaar === "Yes",
    hasVoterId: (p) => p.hasVoterId === "Yes",
    hasPassport: (p) => p.hasPassport === "Yes"
  };

  /* ---------- compulsory items in the notified 40-question schedule ----------
     The census schedule asks these of everyone, or of that group. Identity
     numbers marked "if available" (mobile, Aadhaar, voter ID, passport,
     driving licence) are deliberately not compulsory. Nothing here blocks the
     form: the app only lists what is still missing. */
  const REQUIRED = [
    { k: "name", q: 1, t: "Name" },
    { k: "relation", q: 2, t: "Relationship" },
    { k: "sex", q: 3, t: "Sex" },
    { k: "dobY", q: 4, t: "Date of birth" },
    { k: "marital", q: 5, t: "Marital status" },
    { k: "ageAtMarriage", q: 6, t: "Age at marriage", when: (p) => everMarried(p) },
    { k: "spouseName", q: 7, t: "Spouse name", when: (p) => everMarried(p) },
    { k: "nationality", q: 8, t: "Nationality" },
    { k: "religion", q: 9, t: "Religion" },
    { k: "casteCategory", q: 10, t: "SC / ST / Caste" },
    { k: "fatherName", q: 11, t: "Father's name" },
    { k: "motherName", q: 12, t: "Mother's name" },
    { k: "hasDisability", q: 13, t: "Disability" },
    { k: "motherTongue", q: 14, t: "Mother tongue" },
    { k: "literate", q: 15, t: "Literacy" },
    { k: "digitalLiteracy", q: 15, t: "Digital literacy" },
    { k: "attending", q: 16, t: "Attendance" },
    { k: "education", q: 17, t: "Education", when: (p) => p.attending !== "Never attended" },
    { k: "worked", q: 18, t: "Work last year" },
    { k: "activity", q: 19, t: "Activity", when: (p) => p.worked === "Yes" },
    { k: "occupation", q: 20, t: "Occupation", when: (p) => p.worked === "Yes" },
    { k: "industry", q: 21, t: "Industry", when: (p) => p.worked === "Yes" },
    { k: "workerClass", q: 22, t: "Class of worker", when: (p) => p.worked === "Yes" },
    { k: "travel", q: 25, t: "Travel to work", when: (p) => p.worked === "Yes" },
    { k: "nonEconomic", q: 23, t: "Non-economic activity", when: (p) => p.worked === "No" },
    { k: "seeking", q: 24, t: "Seeking work", when: (p) => p.worked === "No" },
    { k: "birthPlaceType", q: 26, t: "Birth place" },
    { k: "lastResidence", q: 27, t: "Last residence" },
    { k: "migrationReason", q: 28, t: "Reason for migration", when: (p) => !!p.lastResidence && p.lastResidence !== "Same as birth place" && p.lastResidence !== "Same village / town" },
    { k: "stayYears", q: 29, t: "Years here", when: (p) => !!p.lastResidence && p.lastResidence !== "Same as birth place" && p.lastResidence !== "Same village / town" },
    { k: "permanentAddress", q: 30, t: "Permanent address" },
    { k: "childrenSurvivingMale", q: 31, t: "Children surviving — male", when: (p) => p.sex === "Female" && everMarried(p) },
    { k: "childrenSurvivingFemale", q: 31, t: "Children surviving — female", when: (p) => p.sex === "Female" && everMarried(p) },
    { k: "childrenEverBornMale", q: 32, t: "Children ever born — male", when: (p) => p.sex === "Female" && everMarried(p) },
    { k: "childrenEverBornFemale", q: 32, t: "Children ever born — female", when: (p) => p.sex === "Female" && everMarried(p) },
    { k: "childrenLastYearMale", q: 33, t: "Births last year — male", when: (p) => p.sex === "Female" && p.marital === "Currently married" },
    { k: "childrenLastYearFemale", q: 33, t: "Births last year — female", when: (p) => p.sex === "Female" && p.marital === "Currently married" },
    { k: "covidVaccinated", q: 34, t: "Covid vaccination" },
    { k: "covidLocation", q: 34, t: "Covid vaccination place", when: (p) => p.covidVaccinated === "Yes" },
    { k: "bankAccounts", q: 35, t: "Bank accounts" }
  ];

  function missingRequired(p) {
    const seen = {};
    const out = [];
    REQUIRED.forEach((r) => {
      if (r.when && !r.when(p)) return;
      const v = p[r.k];
      if (v != null && String(v).trim() !== "") return;
      if (seen[r.q]) return;
      seen[r.q] = true;
      out.push({ q: r.q, t: r.t });
    });
    return out;
  }

  function refreshRequired(p, card) {
    const note = $("[data-reqnote]", card);
    if (!note) return;
    const miss = missingRequired(p);
    if (!miss.length) {
      note.hidden = true;
      note.innerHTML = "";
      return;
    }
    note.hidden = false;
    note.innerHTML =
      '<strong>' + miss.length + " compulsory " + (miss.length === 1 ? "answer" : "answers") + " still missing:</strong> " +
      miss.slice(0, 14).map((m) => "Q" + m.q + " " + esc(m.t)).join(" · ") +
      (miss.length > 14 ? " · " + (miss.length - 14) + " more" : "") +
      '<span class="req-note-hint">Fields marked <b>*</b> are compulsory in the notified schedule. This is only a reminder — fill and print any time.</span>';
  }

  function markRequiredFields(card) {
    card.querySelectorAll(".field").forEach((field) => {
      const keys = Array.prototype.map.call(field.querySelectorAll("[data-key]"), (el) => el.getAttribute("data-key"));
      if (!keys.some((k) => REQUIRED.some((r) => r.k === k))) return;
      const labEl = field.querySelector(".lab");
      if (!labEl || labEl.querySelector(".req")) return;
      const star = document.createElement("span");
      star.className = "req";
      star.textContent = "*";
      star.title = "Compulsory in the census schedule";
      star.setAttribute("aria-label", "compulsory");
      const first = labEl.firstChild;
      if (first && first.nodeType === 3) labEl.insertBefore(star, first.nextSibling);
      else labEl.appendChild(star);
    });
  }

  function refreshDerived(p, card) {
    refreshRequired(p, card);
    const hint = $("[data-agehint]", card);
    if (hint) {
      const ref = refISO();
      const age = p.dob ? ageFrom(p.dob, ref) : "";
      hint.textContent = p.dob
        ? "On " + ref.split("-").reverse().join("-") + " the person is " + (age || "—") + " completed years."
        : p.dobM
          ? "Add the year of birth to work out the age."
          : "The month is optional — the year alone is enough for the age.";
    }
    const anote = $("[data-attendnote]", card);
    if (anote) {
      anote.textContent = p.attending === "Never attended"
        ? "Q17 is not asked when the person never attended an educational institution."
        : "";
    }
    card.querySelectorAll("[data-show]").forEach((el) => {
      const rule = PREDICATES[el.getAttribute("data-show")];
      el.classList.toggle("is-hidden", !(rule && rule(p)));
    });
    const an = $("[data-aadhnote]", card);
    if (an) {
      const n = String(p.aadhaarNo || "").length;
      an.textContent = n && n !== 12 ? " " + n + " of 12 digits typed." : "";
    }
    const warn = $("[data-childwarn]", card);
    if (warn) {
      const s = Number(p.childrenSurviving), e = Number(p.childrenEverBorn);
      if (p.childrenSurviving !== "" && p.childrenEverBorn !== "" && s > e) {
        warn.className = "inline-note warn";
        warn.textContent = "Children surviving cannot be more than children ever born.";
      } else {
        warn.className = "inline-note";
        warn.textContent = "Example: 2 boys and 2 girls means male 2 and female 2 — 4 children in all.";
      }
    }
  }

  /* ---------- how much of the form is filled ---------- */
  /* Counts only the questions this person has to answer right now, so the
     percentage does not drop when a follow-up question is not applicable. */
  function completion(p) {
    const answers = [];
    const add = (v) => answers.push(v != null && String(v).trim() !== "");
    const addIf = (cond, v) => { if (cond) add(v); };
    const married = everMarried(p);
    const woman = p.sex === "Female";

    add(p.name); add(p.relation); add(p.sex); add(p.dobY || p.dob); add(p.marital);
    addIf(married, p.ageAtMarriage); addIf(married, p.spouseName);
    add(p.fatherName); add(p.motherName);
    add(p.nationality); addIf(p.nationality === "Other country", p.nationalityOther);
    add(p.religion); addIf(p.religion === "Other religions and persuasions", p.religionOther);
    add(p.casteCategory); addIf(!!p.casteCategory, p.caste);
    add(p.hasDisability);
    addIf(p.hasDisability === "Yes", Array.isArray(p.disabilities) && p.disabilities.length ? "yes" : "");
    add(p.motherTongue); addIf(p.motherTongue === "Other language", p.motherTongueOther);
    add(p.literate); add(p.digitalLiteracy);
    add(p.attending);
    addIf(!!p.attending && p.attending !== "Never attended", p.education);
    addIf(p.attending !== "Never attended" && !!p.education && p.education !== "Below primary" && p.education !== "Primary", p.stream);
    add(p.worked);
    if (p.worked === "Yes") {
      add(p.activity); add(p.occupation); add(p.industry); add(p.workerClass); add(p.travel);
    } else if (p.worked === "No") {
      add(p.nonEconomic); add(p.seeking);
    }
    const bornElsewhere = !!p.birthPlaceType && p.birthPlaceType !== "This village / town";
    add(p.birthPlaceType);
    addIf(bornElsewhere, p.birthPlaceVillage);
    addIf(bornElsewhere, p.birthDistrict);
    addIf(bornElsewhere, p.birthState);
    add(p.lastResidence);
    const moved = !!p.lastResidence && p.lastResidence !== "Same as birth place" && p.lastResidence !== "Same village / town";
    addIf(moved, p.lastResidencePlace); addIf(moved, p.lastResidenceState);
    addIf(moved, p.migrationReason); addIf(moved, p.stayYears);
    add(p.permanentAddress);
    add(p.permanentCity); add(p.permanentDistrict); add(p.permanentState); add(p.permanentCountry);
    addIf(woman && married, p.childrenSurvivingMale); addIf(woman && married, p.childrenSurvivingFemale);
    addIf(woman && married, p.childrenEverBornMale); addIf(woman && married, p.childrenEverBornFemale);
    addIf(woman && p.marital === "Currently married", p.childrenLastYearMale);
    addIf(woman && p.marital === "Currently married", p.childrenLastYearFemale);
    add(p.covidVaccinated);
    addIf(p.covidVaccinated === "Yes", p.covidLocation);
    addIf(p.covidVaccinated === "Yes" && p.covidLocation === "Within India", p.covidState);
    addIf(p.covidVaccinated === "Yes" && p.covidLocation === "Within India", p.covidDistrict);
    add(p.bankAccounts);
    add(p.mobileNo);
    add(p.hasAadhaar); addIf(p.hasAadhaar === "Yes", p.aadhaarNo);
    add(p.hasVoterId); addIf(p.hasVoterId === "Yes", p.voterIdNo);
    add(p.hasPassport); addIf(p.hasPassport === "Yes", p.passportNo);
    add(p.drivingLicence);

    const total = answers.length;
    const done = answers.filter(Boolean).length;
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  }
  /* Bright red at 0% through orange and yellow to green at 100%. */
  function pctColor(pct) {
    const v = Math.max(0, Math.min(100, pct));
    return "hsl(" + Math.round(v * 1.25) + ", 85%, 46%)";
  }
  function pctBar(p) {
    const c = completion(p);
    return '<span class="tab-progress" title="' + c.done + " of " + c.total + ' answers filled">' +
      '<span class="tab-bar"><i style="width:' + c.pct + "%;background:" + pctColor(c.pct) + '"></i></span>' +
      '<span class="tab-pct">' + c.pct + "%</span></span>";
  }

  /* ---------- tabs ---------- */
  /* A father link must point at a male member, a mother link at a female one. */
  function clearInvalidParentLinks(persons) {
    const list = persons || state.persons;
    list.forEach((p) => {
      if (p.spouseMemberId && !list.some((x) => x.id === p.spouseMemberId)) p.spouseMemberId = "";
      ["father", "mother"].forEach((k) => {
        const m = list.find((x) => x.id === p[k + "MemberId"]);
        if (m && m.sex !== (k === "father" ? "Male" : "Female")) {
          p[k + "MemberId"] = "";
          p[k + "FromFamily"] = false;
        }
      });
    });
  }

  function sexClass(sex) {
    return sex === "Female" ? "female" : sex === "Male" ? "male" : sex ? "third" : "";
  }
  function renderTabs() {
    const box = $("#personTabs");
    box.innerHTML = state.persons.map((p, i) => {
      const rel = p.relation || (i === 0 ? "Head of household" : "");
      return '<button class="tab" role="tab" data-person="' + p.id + '" aria-selected="' +
        (p.id === state.activeId ? "true" : "false") + '">' +
        "<b>" + esc(p.name || "Person " + (i + 1)) + "</b>" +
        (rel ? '<span class="tab-rel">' + esc(rel) + "</span>" : "") +
        (p.sex
          ? '<span class="tab-meta"><span class="sex-chip ' + sexClass(p.sex) + '">' + esc(p.sex) + "</span></span>"
          : "") +
        pctBar(p) +
        "</button>";
    }).join("");
  }

  let cardEl = null;
  function renderPerson() {
    const p = active();
    const card = document.createElement("div");
    card.id = "personForm";
    card.innerHTML = personFormHTML(p);
    cardEl = card;
    const host = $("#personCard");
    host.innerHTML = "";
    host.appendChild(card);
    card.querySelectorAll(".checks input:checked, .radios input:checked").forEach((input) => {
      input.parentElement.classList.add("on");
    });
    attachFlags(card, p.flags);
    markRequiredFields(card);
    refreshDerived(p, card);
    renderTabs();
  }

  /* The active tab's percentage follows the typing without redrawing the row. */
  function updateTabProgress() {
    const p = active();
    const wrap = document.querySelector('.tab[data-person="' + p.id + '"] .tab-progress');
    if (!wrap) return;
    const c = completion(p);
    const bar = wrap.querySelector("i");
    if (bar) {
      bar.style.width = c.pct + "%";
      bar.style.background = pctColor(c.pct);
    }
    const label = wrap.querySelector(".tab-pct");
    if (label) label.textContent = c.pct + "%";
    wrap.title = c.done + " of " + c.total + " answers filled";
  }

  /* ---------- red “correction needed” marks ---------- */
  function attachFlags(root, flags) {
    if (!root || !flags) return;
    root.querySelectorAll(".field").forEach((field) => {
      const keyEl = field.querySelector("[data-key],[data-enum]");
      if (!keyEl) return;
      const key = keyEl.getAttribute("data-key") || keyEl.getAttribute("data-enum");
      if (!key) return;
      let btn = field.querySelector(".flagbtn");
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "flagbtn";
        btn.textContent = "!";
        btn.title = "Mark this answer red — correction needed (officer)";
        btn.setAttribute("aria-label", "Mark for correction");
        (field.querySelector(".lab") || field).appendChild(btn);
      }
      const sync = () => {
        const on = !!flags[key];
        btn.classList.toggle("on", on);
        field.classList.toggle("flagged", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      };
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (flags[key]) delete flags[key];
        else flags[key] = true;
        sync();
        save();
        markSheetStale();
      };
      sync();
    });
  }

  /* ---------- inputs ---------- */
  function refreshFamilyLabels(card, p) {
    ["fatherMemberId", "motherMemberId", "spouseMemberId"].forEach((key) => {
      const selEl = card.querySelector('[data-key="' + key + '"]');
      if (!selEl) return;
      const cur = selEl.value;
      Array.from(selEl.options).forEach((o) => {
        const m = state.persons.find((x) => x.id === o.value);
        if (m) o.textContent = (m.name || "Unnamed person") + (m.relation ? " (" + m.relation + ")" : "");
      });
      selEl.value = cur;
    });
  }

  /* Total = male + female. It stays empty until one of the two is typed. */
  function childTotal(p, base) {
    const m = p[base + "Male"], f = p[base + "Female"];
    if ((m === "" || m == null) && (f === "" || f == null)) return "";
    return String(Number(m || 0) + Number(f || 0));
  }

  function onFieldChange(e) {
    const el = e.target;
    const key = el.getAttribute("data-key");
    if (!key) return;
    /* Mobile: 10 digits starting 5–9. Aadhaar: 12 digits. */
    if (key === "mobileNo" || key === "aadhaarNo") {
      const len = key === "aadhaarNo" ? 12 : 10;
      const digits = el.value.replace(/\D+/g, "").slice(0, len);
      if (digits !== el.value) el.value = digits;
    }
    const p = active();
    if (el.type === "checkbox" && el.getAttribute("data-kind") === "multi") {
      const arr = Array.isArray(p[key]) ? p[key].slice() : [];
      const v = el.value;
      const i = arr.indexOf(v);
      if (el.checked && i === -1) arr.push(v);
      if (!el.checked && i !== -1) arr.splice(i, 1);
      p[key] = arr;
    } else if (el.type === "checkbox") {
      p[key] = el.checked;
    } else if (el.type === "radio") {
      p[key] = el.value;
      el.closest(".radios").querySelectorAll("label").forEach((l) => {
        l.classList.toggle("on", l.contains(el) || l.querySelector("input").checked);
      });
    } else {
      p[key] = el.value;
    }
    if (el.type === "checkbox" || el.type === "radio") {
      const label = el.closest("label");
      if (label) label.classList.toggle("on", el.checked);
    }
    if (key === "spouseMemberId") {
      const m = state.persons.find((x) => x.id === el.value);
      if (m) p.spouseName = m.name || "";
      renderPerson();
      save();
      markSheetStale();
      return;
    }
    if (key === "fatherMemberId" || key === "motherMemberId") {
      const k = key === "fatherMemberId" ? "father" : "mother";
      const m = state.persons.find((x) => x.id === el.value);
      if (m) {
        p[k + "FromFamily"] = true;
        p[k + "Name"] = m.name || "";
        p[k + "Dob"] = m.dob || "";
        p[k + "BirthState"] = m.birthState || state.household.state || "";
        p[k + "BirthDistrict"] = m.birthDistrict || state.household.district || "";
        p[k + "BirthTown"] = m.birthPlaceVillage || state.household.village || "";
      } else {
        p[k + "FromFamily"] = false;
      }
      renderPerson();
      save();
      markSheetStale();
      return;
    }
    if (key === "hasDisability") {
      if (p.hasDisability === "No") {
        p.disabilities = [];
        p.disabilityOther = "";
      }
      renderPerson();
      save();
      markSheetStale();
      return;
    }
    /* The total is not typed: it follows the male and female counts. */
    if (key === "childrenSurvivingMale" || key === "childrenSurvivingFemale") {
      p.childrenSurviving = childTotal(p, "childrenSurviving");
    }
    if (key === "childrenEverBornMale" || key === "childrenEverBornFemale") {
      p.childrenEverBorn = childTotal(p, "childrenEverBorn");
    }
    if (key === "childrenLastYearMale" || key === "childrenLastYearFemale") {
      p.childrenLastYear = childTotal(p, "childrenLastYear");
    }
    if (key === "covidVaccinated" || key === "hasAadhaar" || key === "hasVoterId" || key === "hasPassport") {
      /* A "No" hides the follow-up fields and drops their answers. */
      if (key === "covidVaccinated" && p.covidVaccinated === "No") {
        p.covidLocation = ""; p.covidState = ""; p.covidDistrict = "";
      }
      const clearKey = { hasAadhaar: "aadhaarNo", hasVoterId: "voterIdNo", hasPassport: "passportNo" }[key];
      if (clearKey && p[key] === "No") p[clearKey] = "";
      renderPerson();
      save();
      markSheetStale();
      return;
    }
    if (key === "attending" && p.attending === "Never attended") {
      p.education = "";
      p.stream = "";
      const edu = cardEl && cardEl.querySelector('[data-key="education"]');
      const st = cardEl && cardEl.querySelector('[data-key="stream"]');
      if (edu) edu.value = "";
      if (st) st.value = "";
    }
    if (key === "dobY" || key === "dobM" || key === "dobD") {
      if (key !== "dobD" && cardEl) syncDayOptions(p, cardEl);
      p.dob = composeDob(p);
      const calc = ageFrom(p.dob, refISO());
      p.age = calc;
      const ageInput = cardEl && cardEl.querySelector('[data-key="age"]');
      if (ageInput) ageInput.value = calc;
    }
    save();
    if (cardEl) {
      if (key === "name" && e.type === "change") refreshFamilyLabels(cardEl, p);
      refreshDerived(p, cardEl);
    }
    if (key === "sex") clearInvalidParentLinks();
    if (el.type === "radio" || key === "sex" || key === "name") renderTabs();
    else updateTabProgress();
    markSheetStale();
  }

  /* ---------- household ---------- */
  function bindHousehold() {
    const h = state.household;
    const stateSel = $("#hState");
    stateSel.innerHTML = optionsHTML(C.STATES, h.state, "— choose your State / UT —");
    const refSel = $("#hRefDate");
    refSel.value = h.refDate;
    const fields = {
      hDistrict: "district", hVillage: "village",
      hHouse: "house", hExtra: "extra", hHead: "head", hMobile: "mobile", hSeId: "seId"
    };
    Object.keys(fields).forEach((id) => {
      const el = document.getElementById(id);
      el.value = h[fields[id]] || "";
    });
    stateSel.addEventListener("change", () => {
      h.state = stateSel.value;
      const d = C.stateDates(h.state);
      if (h.state && d.refIso) {
        h.refDate = d.refIso;
        $("#hRefDate").value = d.refIso;
      }
      banner();
      save();
      markSheetStale();
      if (cardEl) refreshDerived(active(), cardEl);
    });
    refSel.addEventListener("change", () => {
      h.refDate = refSel.value;
      banner();
      save();
      markSheetStale();
      state.persons.forEach((p) => {
        const calc = ageFrom(p.dob, refISO());
        if (calc) p.age = calc;
      });
      if (cardEl) {
        const ageInput = cardEl.querySelector('[data-key="age"]');
        if (ageInput && active().age) ageInput.value = active().age;
        refreshDerived(active(), cardEl);
      }
    });
    Object.keys(fields).forEach((id) => {
      document.getElementById(id).addEventListener("input", (e) => {
        if (id === "hMobile") {
          const digits = e.target.value.replace(/\D+/g, "").slice(0, 10);
          if (digits !== e.target.value) e.target.value = digits;
        }
        h[fields[id]] = e.target.value;
        save();
        markSheetStale();
      });
    });

    const seDone = $("#hSeDone");
    seDone.checked = !!h.seDone;
    const syncSe = () => {
      $("#seIdField").classList.toggle("is-optional", !h.seDone);
      $("#seShareBox").classList.toggle("is-hidden", !h.seDone);
      seDone.closest(".toggle").classList.toggle("on", !!h.seDone);
    };
    seDone.addEventListener("change", () => {
      h.seDone = seDone.checked;
      syncSe();
      save();
      markSheetStale();
    });
    syncSe();
    $("#btnShareSe").addEventListener("click", shareSE);

    $("#householdToggle").addEventListener("click", () => {
      const body = $("#householdBody");
      const btn = $("#householdToggle");
      const collapsed = body.classList.toggle("collapsed");
      btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    });
  }

  /* ---------- people actions ---------- */
  /* Open the person's form at Q1 instead of jumping to the top of the page. */
  function focusFirstField() {
    const detail = $("#personDetail");
    if (detail) detail.scrollIntoView({ block: "start", behavior: "smooth" });
    const el = $('[data-key="name"]');
    if (!el) return;
    el.focus({ preventScroll: true });
    el.classList.add("focus-flash");
    setTimeout(() => el.classList.remove("focus-flash"), 900);
  }

  function goToPerson(id) {
    state.activeId = id;
    $("#personDetail").classList.remove("is-hidden");
    renderPerson();
    save();
    markSheetStale();
    focusFirstField();
  }

  function addPerson() {
    const p = newPerson();
    state.persons.push(p);
    state.activeId = p.id;
    $("#personDetail").classList.remove("is-hidden");
    renderPerson();
    save();
    markSheetStale();
    focusFirstField();
  }

  function bindPeople() {
    $("#closePerson").addEventListener("click", () => {
      $("#personDetail").classList.add("is-hidden");
    });
    $("#personTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".tab");
      if (tab) goToPerson(tab.getAttribute("data-person"));
    });
    $("#addPerson").addEventListener("click", addPerson);
    $("#nextPerson").addEventListener("click", () => {
      const i = state.persons.findIndex((p) => p.id === state.activeId);
      if (i === state.persons.length - 1) addPerson();
      else goToPerson(state.persons[i + 1].id);
    });
    $("#prevPerson").addEventListener("click", () => {
      const i = state.persons.findIndex((p) => p.id === state.activeId);
      if (i > 0) goToPerson(state.persons[i - 1].id);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("#removePerson").addEventListener("click", () => {
      if (state.persons.length === 1) {
        if (!confirm("This is the only person. Clear all answers instead?")) return;
        state.persons = [newPerson("Head of household")];
        state.activeId = state.persons[0].id;
      } else {
        const p = active();
        if (!confirm("Remove " + (p.name || "this person") + " from the sheet?")) return;
        const i = state.persons.indexOf(p);
        state.persons.splice(i, 1);
        state.activeId = state.persons[Math.max(0, i - 1)].id;
      }
      renderPerson();
      save();
      markSheetStale();
    });
  }

  /* ---------- enumerator / house-listing block ---------- */
  function renderEnumBlock() {
    const h = state.household;
    const grid = $("#enumGrid");
    const done = $("#hloDone");
    done.checked = !!h.hloDone;
    $("#hloDoneToggle").classList.toggle("on", !!h.hloDone);
    grid.classList.toggle("is-hidden", !!h.hloDone);
    grid.innerHTML = C.HLO_FIELDS.map((f) => {
      const val = h.hlo[f.key];
      if (f.multi) {
        const arr = Array.isArray(val) ? val : [];
        let inner = lab(f.label, f.hi) + '<div class="checks">';
        f.multi.forEach((v) => {
          const on = arr.indexOf(v) !== -1;
          inner += '<label class="' + (on ? "on" : "") + '"><input type="checkbox" data-enum="' + f.key +
            '" data-kind="multi" value="' + esc(v) + '"' + (on ? " checked" : "") + "> " + esc(v) + "</label>";
        });
        return wrap("", inner + "</div>", "div");
      }
      if (f.options) {
        return wrap("", lab(f.label, f.hi) +
          '<select data-enum="' + f.key + '">' + optionsHTML(f.options, val, "— choose —") + "</select>");
      }
      return wrap("", lab(f.label, f.hi) +
        '<input data-enum="' + f.key + '" type="' + (f.type || "text") + '"' +
        (f.type === "number" || f.type === "date" ? ' inputmode="numeric"' : "") +
        ' autocomplete="off" value="' + esc(val == null ? "" : val) + '"' +
        (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "") + ">");
    }).join("");
    attachFlags(grid, h.flags);
  }

  function bindEnumBlock() {
    $("#enumToggle").addEventListener("click", () => {
      const body = $("#enumBody");
      const btn = $("#enumToggle");
      const collapsed = body.classList.toggle("collapsed");
      btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    });
    $("#hloDone").addEventListener("change", (e) => {
      state.household.hloDone = e.target.checked;
      $("#hloDoneToggle").classList.toggle("on", e.target.checked);
      $("#enumGrid").classList.toggle("is-hidden", e.target.checked);
      save();
      markSheetStale();
    });
    const grid = $("#enumGrid");
    const onEnum = (e) => {
      const el = e.target;
      const key = el.getAttribute && el.getAttribute("data-enum");
      if (!key) return;
      const h = state.household;
      h.hlo = h.hlo || {};
      if (el.type === "checkbox") {
        const arr = Array.isArray(h.hlo[key]) ? h.hlo[key].slice() : [];
        const i = arr.indexOf(el.value);
        if (el.checked && i === -1) arr.push(el.value);
        if (!el.checked && i !== -1) arr.splice(i, 1);
        h.hlo[key] = arr;
        const label = el.closest("label");
        if (label) label.classList.toggle("on", el.checked);
      } else {
        h.hlo[key] = el.value;
      }
      save();
      markSheetStale();
    };
    grid.addEventListener("input", onEnum);
    grid.addEventListener("change", onEnum);
  }

  /* ---------- share just the SE details ---------- */
  function seText() {
    const h = state.household;
    const lines = [
      "Census 2027 — self-enumeration done",
      "Head of household: " + (h.head || "—"),
      "Mobile: " + (h.mobile || "—"),
      "SE ID: " + (h.seId || "—")
    ];
    if (h.state) lines.push("State: " + h.state);
    if (h.district) lines.push("District: " + h.district);
    if (h.village) lines.push("Village / town: " + h.village);
    return lines.join("\n");
  }

  async function shareSE() {
    const hint = $("#seShareHint");
    const text = seText();
    try {
      if (navigator.share) {
        await navigator.share({ title: "Census 2027 SE details", text: text });
        hint.textContent = "Shared. Give the same SE ID to the enumerator.";
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    const copied = "Copied — paste it in WhatsApp for the officer.";
    try {
      await navigator.clipboard.writeText(text);
      hint.textContent = copied;
      return;
    } catch (e) { /* older browsers need the fallback below */ }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
    ta.remove();
    if (ok) { hint.textContent = copied; return; }
    let box = document.getElementById("seCopyBox");
    if (!box) {
      box = document.createElement("textarea");
      box.id = "seCopyBox";
      box.readOnly = true;
      box.rows = 6;
      $("#seShareBox").appendChild(box);
    }
    box.value = text;
    box.focus();
    box.select();
    hint.textContent = "Select and copy the text below, then send it on WhatsApp.";
  }

  /* ---------- sheet ---------- */
  let stale = true;
  function markSheetStale() {
    stale = true;
    const btn = $("#refreshPreview");
    if (btn) btn.textContent = "Show sheet";
  }
  function isCompact() {
    const sel = $("#optLayout");
    return !!sel && sel.value === "compact";
  }
  function sheetLang() {
    const el = $("#optLang");
    return el && el.value === "hi" ? "hi" : "en";
  }
  function sheetInput() {
    const hi = sheetLang() === "hi";
    return {
      household: state.household,
      persons: state.persons,
      fullIds: $("#optFullIds").checked,
      lang: hi ? "hi" : "en",
      hindi: $("#optHindi").checked && !isCompact() && !hi,
      compact: isCompact(),
      blank: $("#optBlank").checked,
      blankCols: Number($("#optBlankCols").value) || 6,
      refIso: refISO()
    };
  }
  function updateMeta(pages, persons) {
    const langLabel = sheetLang() === "hi" ? " · हिंदी" : "";
    if ($("#optBlank").checked) {
      const cols = Number($("#optBlankCols").value) || 6;
      $("#sheetMeta").textContent = "Blank sheet to fill by hand · " + cols +
        (cols === 1 ? " person column" : " person columns") +
        " · " + pages + (pages === 1 ? " page" : " pages") +
        (isCompact() ? " · compact" : "") + langLabel + " · A4 landscape";
      return;
    }
    if (isCompact()) {
      $("#sheetMeta").textContent = "Compact · " + persons + (persons === 1 ? " person" : " persons") +
        " · " + pages + (pages === 1 ? " page" : " pages") +
        (sheetLang() === "hi" ? " · हिंदी" : " · English only") + " · A4 landscape";
      return;
    }
    $("#sheetMeta").textContent = persons + (persons === 1 ? " person" : " persons") +
      " · " + pages + (pages === 1 ? " page" : " pages") + langLabel + " · A4 landscape";
  }

  function confirmDanger(message) {
    return new Promise((resolve) => {
      const modal = $("#confirmModal");
      $("#confirmMsg").textContent = message;
      modal.hidden = false;
      const ok = $("#confirmOk");
      const cancel = $("#confirmCancel");
      const cleanup = (val) => {
        modal.hidden = true;
        ok.removeEventListener("click", onOk);
        cancel.removeEventListener("click", onCancel);
        resolve(val);
      };
      const onOk = () => cleanup(true);
      const onCancel = () => cleanup(false);
      ok.addEventListener("click", onOk);
      cancel.addEventListener("click", onCancel);
    });
  }

  async function showPreview() {
    const ok = await confirmDanger("Show the sheet now? This renders the current answers onto the A4 sheet.");
    if (!ok) return;
    await SHEET.loadLogo();
    const input = sheetInput();
    const out = SHEET.render(input);
    updateMeta(out.pages, state.persons.length);
    const root = $("#previewRoot");
    root.innerHTML = out.canvases.map((c, i) =>
      '<figure class="page-img"><img alt="Sheet page ' + (i + 1) + '" src="' + c.toDataURL("image/jpeg", 0.9) + '">' +
      "<figcaption>" + (out.labels[i] || "Page " + (i + 1) + " of " + out.canvases.length) + "</figcaption></figure>").join("");
    const es = $("#emptyState");
    if (es) es.style.display = "none";
    stale = false;
    $("#refreshPreview").textContent = "Refresh sheet";
    return out;
  }

  const slugName = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const idPart = (v) => String(v || "").replace(/[^A-Za-z0-9]+/g, "");
  /* Files are named CENSUS-<head name>_<mobile>. Each JPG adds the first person
     shown on that page: CENSUS-<head>_<mobile>_<person>. */
  function baseName() {
    const h = state.household;
    const name = slugName(h.head) || "household";
    const mobile = idPart(h.mobile);
    return "CENSUS-" + name + (mobile ? "_" + mobile : "");
  }
  /* Compact files carry _compact, so the two layouts never overwrite each other. */
  function fileName(ext) {
    const compact = isCompact();
    const hindi = sheetLang() === "hi" ? "_hindi" : "";
    if ($("#optBlank").checked) {
      return "CENSUS-BlankForm" + hindi + (compact ? "_compact" : "") + "." + ext;
    }
    return baseName() + hindi + (compact ? "_compact" : "") + "." + ext;
  }
  function jpgName(personName, pageIndex) {
    const compact = isCompact();
    const hindi = sheetLang() === "hi" ? "_hindi" : "";
    if ($("#optBlank").checked) {
      return "CENSUS-BlankForm" + hindi + (compact ? "_compact" : "") + "_page-" + (pageIndex + 1) + ".jpg";
    }
    const who = slugName(personName) || "person" + (pageIndex + 1);
    return baseName() + hindi + "_" + who + (compact ? "_compact" : "") + ".jpg";
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function waitForImages(host) {
    const imgs = Array.from(host.querySelectorAll("img"));
    return Promise.all(imgs.map((img) => img.decode().catch(() => null)));
  }

  function bindSheetActions() {
    $("#optFullIds").addEventListener("change", markSheetStale);
    $("#optHindi").addEventListener("change", markSheetStale);
    const syncBlank = () => {
      const on = $("#optBlank").checked;
      const compact = isCompact();
      const hindi = sheetLang() === "hi";
      $("#blankColsRow").classList.toggle("is-hidden", !on);
      /* A compact sheet and a Hindi sheet have no room for a second line. */
      const noSecondLine = compact || hindi;
      $("#optHindi").disabled = noSecondLine;
      $("#hindiToggle").classList.toggle("is-disabled", noSecondLine);
      const langLabel = hindi ? " · हिंदी" : "";
      $("#sheetMeta").textContent = on
        ? "Blank sheet to fill by hand" + (compact ? " · compact · 6 people per page" : "") + langLabel + " · A4 landscape"
        : compact
          ? "Compact · 6 people on one A4 page" + (hindi ? " · हिंदी" : " · English only")
          : "A4 landscape · all 40 questions" + langLabel;
      markSheetStale();
    };
    $("#optBlank").addEventListener("change", syncBlank);
    $("#optBlankCols").addEventListener("change", syncBlank);
    $("#optLayout").addEventListener("change", syncBlank);
    const langPick = $("#optLang");
    if (langPick) langPick.addEventListener("change", syncBlank);
    syncBlank();
    $("#refreshPreview").addEventListener("click", showPreview);

    $("#btnPdf").addEventListener("click", async () => {
      await SHEET.loadLogo();
      const out = SHEET.render(sheetInput());
      const blob = SHEET.toPdf(out.canvases);
      download(blob, fileName("pdf"));
    });

    $("#btnPrint").addEventListener("click", async () => {
      await SHEET.loadLogo();
      const out = SHEET.render(sheetInput());
      const host = $("#printRoot");
      host.setAttribute("aria-hidden", "false");
      host.innerHTML = out.canvases.map((c) =>
        '<img alt="Census sheet page" src="' + c.toDataURL("image/jpeg", 0.94) + '">').join("");
      waitForImages(host).then(() => {
        window.print();
        setTimeout(() => {
          host.innerHTML = "";
          host.setAttribute("aria-hidden", "true");
        }, 1500);
      });
    });

    $("#btnJpg").addEventListener("click", async () => {
      await SHEET.loadLogo();
      const out = SHEET.render(sheetInput());
      const seen = {};
      out.canvases.forEach((c, i) => {
        const who = out.pageNames && out.pageNames[i];
        let name = jpgName(who, i);
        /* A person spread over two pages would otherwise save the same file twice. */
        if (seen[name]) name = name.replace(/\.jpg$/, "-page" + (i + 1) + ".jpg");
        seen[name] = true;
        c.toBlob((blob) => download(blob, name), "image/jpeg", 0.92);
      });
    });

    $("#btnShare").addEventListener("click", async () => {
      await SHEET.loadLogo();
      const out = SHEET.render(sheetInput());
      const blob = SHEET.toPdf(out.canvases);
      const file = new File([blob], fileName("pdf"), { type: "application/pdf" });
      const hint = $("#shareHint");
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "Census 2027 family sheet",
            text: "My prepared answers for Census 2027 (Phase 2). Not an official form."
          });
          hint.textContent = "Shared. Give the same answers on se.census.gov.in or to the enumerator.";
        } else {
          download(blob, fileName("pdf"));
          hint.textContent = "Your phone could not open the share sheet here, so the PDF was downloaded — send that file to the enumerator.";
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
        download(blob, fileName("pdf"));
        hint.textContent = "Sharing was blocked, so the PDF was downloaded — send that file to the enumerator.";
      }
    });

    const shareApp = $("#btnShareApp");
    if (shareApp) {
      shareApp.addEventListener("click", async () => {
        const url = location.href.split("#")[0];
        const text = "Prepare your family's 40 Census of India 2027 answers and print a clean A4 sheet.";
        try {
          if (navigator.share) {
            await navigator.share({ title: "Census 2027 Family Answer Sheet", text: text, url: url });
            return;
          }
          await navigator.clipboard.writeText(url);
          const label = shareApp.querySelector("span") || shareApp;
          label.textContent = "Link copied";
          setTimeout(() => { label.textContent = "Share this app"; }, 2000);
        } catch (err) {
          if (err && err.name === "AbortError") return;
          window.prompt("Copy this link", url);
        }
      });
    }

    $("#clearAll").addEventListener("click", () => {
      if (!confirm("Clear every answer on this phone? This cannot be undone.")) return;
      localStorage.removeItem(LS_KEY);
      const first = newPerson("Head of household");
      state = {
        household: Object.assign({}, EMPTY_HOUSEHOLD, { flags: {}, hlo: {} }),
        persons: [first], activeId: first.id
      };
      $("#hState").value = "";
      $("#hRefDate").value = state.household.refDate;
      ["hDistrict", "hVillage", "hHouse", "hExtra", "hHead", "hMobile", "hSeId"].forEach((id) => {
        document.getElementById(id).value = "";
      });
      $("#hSeDone").checked = false;
      $("#seIdField").classList.add("is-optional");
      $("#seShareBox").classList.add("is-hidden");
      $("#seCard").querySelector(".se-toggle").classList.remove("on");
      $("#seShareHint").textContent = "Sends only the SE ID, head's name and mobile — no family answers.";
      renderEnumBlock();
      attachFlags($("#householdBody"), state.household.flags);
      attachFlags($("#seCard"), state.household.flags);
      renderPerson();
      banner();
      $("#previewRoot").innerHTML = '';
      const es2 = $("#emptyState");
      if (es2) { es2.style.display = ''; es2.querySelector('.empty').innerHTML = 'Cleared. Start again from Step 1.'; }
      $("#sheetMeta").textContent = "A4 landscape · all 40 questions";
      save();
    });
  }

  /* ---------- typing language: English letters become the chosen script ---------- */
  const LANG_KEY = "census2027.lang";
  let typingLang = "en";

  function initLanguage() {
    const T = window.CENSUS_TRANSLIT;
    const pick = $("#langPick");
    if (!T || !pick) return;
    try { typingLang = localStorage.getItem(LANG_KEY) || "en"; } catch (e) { typingLang = "en"; }
    if (!T.LANGUAGES.some((l) => l.code === typingLang)) typingLang = "en";
    pick.innerHTML = T.LANGUAGES.map((l) =>
      '<option value="' + l.code + '">' + esc(l.label) + "</option>").join("");
    pick.value = typingLang;
    pick.addEventListener("change", () => {
      typingLang = pick.value;
      try { localStorage.setItem(LANG_KEY, typingLang); } catch (e) { /* private mode */ }
      pick.blur();
    });

    const skip = { hSeId: 1, hMobile: 1 };
    const typingField = (el) => {
      if (!el || !el.tagName) return false;
      if (el.tagName === "TEXTAREA") return true;
      if (el.tagName !== "INPUT") return false;
      const type = (el.getAttribute("type") || "text").toLowerCase();
      if (type !== "text") return false;
      return !skip[el.id];
    };
    let converting = false;

    /* Convert the word just finished (a space or punctuation was typed). */
    document.addEventListener("input", (e) => {
      if (converting || typingLang === "en") return;
      const el = e.target;
      if (!typingField(el)) return;
      converting = true;
      T.convertBeforeCaret(el, typingLang);
      converting = false;
    }, true);

    /* Finish the last word when the field is left. */
    const finish = (e) => {
      if (typingLang === "en") return;
      const el = e.target;
      if (!typingField(el)) return;
      if (T.convertAll(el, typingLang)) {
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    document.addEventListener("change", finish, true);
    document.addEventListener("focusout", finish, true);
  }

  /* ---------- boot ---------- */
  function boot() {
    banner();
    initLanguage();
    bindHousehold();
    renderEnumBlock();
    bindEnumBlock();
    attachFlags($("#householdBody"), state.household.flags);
    attachFlags($("#seCard"), state.household.flags);
    bindPeople();
    bindSheetActions();
    if (SHEET && SHEET.loadLogo) SHEET.loadLogo().catch(() => {});
    const card = document.createElement("div");
    card.id = "personForm";
    $("#personCard").appendChild(card);
    renderPerson();

    const dl = document.createElement("datalist");
    dl.id = "occ-groups";
    dl.innerHTML = C.OCCUPATION_GROUPS.map((o) => "<option>" + esc(o) + "</option>").join("");
    document.body.appendChild(dl);

    document.addEventListener("change", onFieldChange);
    document.addEventListener("input", (e) => {
      if (e.target && e.target.getAttribute && e.target.getAttribute("data-key")) onFieldChange(e);
    });

    if ("serviceWorker" in navigator && location.protocol === "https:") {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
