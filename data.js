/* Census of India 2027 — Phase 2 (Population Enumeration) question list.
   Wording: Gazette of India S.O. 4505(E), 14 Aug 2026 (Office of the Registrar General, India).
   This file is reference data for a preparation sheet, not an official form. */
window.CENSUS = (function () {
  const QUESTIONS = [
    { n: 1,  en: "Name of the person", hi: "व्यक्ति का नाम", section: "Who they are" },
    { n: 2,  en: "Relationship to head", hi: "मुखिया से संबंध", section: "Who they are" },
    { n: 3,  en: "Sex", hi: "लिंग", section: "Who they are" },
    { n: 4,  en: "Date of birth and age (in completed years)", hi: "जन्म तिथि और आयु (पूर्ण वर्षों में)", section: "Who they are" },
    { n: 5,  en: "Current marital status", hi: "वर्तमान वैवाहिक स्थिति", section: "Who they are" },
    { n: 6,  en: "Age at marriage (in completed years)", hi: "विवाह के समय आयु (पूर्ण वर्षों में)", section: "Who they are" },
    { n: 7,  en: "Spouse name", hi: "पति/पत्नी का नाम", section: "Who they are" },

    { n: 8,  en: "Nationality as declared", hi: "घोषित राष्ट्रीयता", section: "Identity and background" },
    { n: 9,  en: "Religion", hi: "धर्म", section: "Identity and background" },
    { n: 10, en: "Scheduled Caste (SC) / Scheduled Tribe (ST) / Caste", hi: "अनुसूचित जाति (अ.जा.) / अनुसूचित जनजाति (अ.ज.जा.) / जाति", section: "Identity and background" },
    { n: 11, en: "Father's particulars", hi: "पिता का विवरण", section: "Identity and background" },
    { n: 12, en: "Mother's particulars", hi: "माता का विवरण", section: "Identity and background" },

    { n: 13, en: "Disability", hi: "निःशक्तता", section: "Disability and languages" },
    { n: 14, en: "Mother tongue and other languages known", hi: "मातृभाषा एवं अन्य भाषाओं का ज्ञान", section: "Disability and languages" },

    { n: 15, en: "Literacy and digital literacy status", hi: "साक्षरता एवं डिजिटल साक्षरता की स्थिति", section: "Education" },
    { n: 16, en: "Status of attendance in educational institution", hi: "शैक्षणिक संस्थान में शिक्षा ग्रहण की स्थिति", section: "Education" },
    { n: 17, en: "Highest educational level attained and Stream/Discipline", hi: "प्राप्त शिक्षा का उच्चतम स्तर तथा संकाय/विषय", section: "Education" },

    { n: 18, en: "Worked any time during last year", hi: "पिछले वर्ष किसी भी समय कोई कामकाज किया", section: "Work" },
    { n: 19, en: "Category of economic activity", hi: "आर्थिक कार्यकलाप की श्रेणी", section: "Work" },
    { n: 20, en: "Occupation", hi: "व्यवसाय", section: "Work" },
    { n: 21, en: "Nature of industry, trade or service", hi: "उद्योग, व्यापार अथवा सेवा का स्वरूप", section: "Work" },
    { n: 22, en: "Class of worker", hi: "कर्मी का वर्ग", section: "Work" },
    { n: 23, en: "Non-economic activity (for marginal, semi-marginal and non-worker)", hi: "गैर-आर्थिक कार्यकलाप (अल्पकालिक, अर्द्ध-अल्पकालिक और गैर कर्मी के लिए)", section: "Work" },
    { n: 24, en: "Seeking or available for work (for marginal, semi-marginal and non-worker)", hi: "काम की खोज में अथवा काम के लिए उपलब्ध (अल्पकालिक, अर्द्ध-अल्पकालिक और गैर कर्मी के लिए)", section: "Work" },
    { n: 25, en: "Travel to place of work", hi: "कार्यस्थल तक की यात्रा", section: "Work" },

    { n: 26, en: "Birth place", hi: "जन्म स्थान", section: "Migration and address" },
    { n: 27, en: "Place of last residence", hi: "पूर्व निवास स्थान", section: "Migration and address" },
    { n: 28, en: "Reason for migration", hi: "स्थान परिवर्तन का कारण", section: "Migration and address" },
    { n: 29, en: "Duration of stay in this village/town since last migration", hi: "स्थान परिवर्तन के पश्चात इस गाँव/नगर में निवास की अवधि", section: "Migration and address" },
    { n: 30, en: "Permanent Residential Address", hi: "स्थायी निवास स्थान का पता", section: "Migration and address" },

    { n: 31, en: "Number of children surviving at present (for currently married, widowed, divorced and separated women only)", hi: "वर्तमान में जीवित बच्चों की संख्या (केवल वर्तमान में विवाहित, विधवा, तलाकशुदा और संबंध विच्छेदित महिला के लिए)", section: "Children" },
    { n: 32, en: "Number of children ever born alive (for currently married, widowed, divorced and separated women only)", hi: "कभी भी जीवित पैदा हुए बच्चों की संख्या (केवल वर्तमान में विवाहित, विधवा, तलाकशुदा और संबंध विच्छेदित महिला के लिए)", section: "Children" },
    { n: 33, en: "Number of children born alive during last one year (for currently married women only)", hi: "पिछले एक वर्ष के दौरान जीवित पैदा हुए बच्चों की संख्या (केवल वर्तमान में विवाहित महिला के लिए)", section: "Children" },

    { n: 34, en: "Place of Covid-19 Vaccination", hi: "कोविड-19 टीकाकरण का स्थान", section: "Other particulars" },
    { n: 35, en: "Total number of Bank Accounts", hi: "बैंक खातों की कुल संख्या", section: "Other particulars" },
    { n: 36, en: "Mobile Number (if available)", hi: "मोबाइल नंबर (यदि उपलब्ध हो)", section: "Other particulars" },
    { n: 37, en: "Aadhaar Number (if available)", hi: "आधार नंबर (यदि उपलब्ध हो)", section: "Other particulars" },
    { n: 38, en: "Voter ID Number (if available)", hi: "वोटर आईडी नंबर (यदि उपलब्ध हो)", section: "Other particulars" },
    { n: 39, en: "Passport Number (if Indian Passport holder)", hi: "पासपोर्ट नंबर (यदि भारतीय पासपोर्ट धारक हैं)", section: "Other particulars" },
    { n: 40, en: "Availability of Driving License", hi: "ड्राइविंग लाइसेंस की उपलब्धता", section: "Other particulars" }
  ];

  const RELATIONS = [
    "Head of household", "Wife / Husband", "Son / Daughter", "Father / Mother",
    "Brother / Sister", "Grandchild", "Grandparent", "Son / Daughter-in-law",
    "Brother / Sister-in-law", "Other relative", "Non-relative (servant, lodger, guest)"
  ];

  const SEX = ["Male", "Female", "Third gender"];

  const MARITAL = ["Never married", "Currently married", "Widowed", "Separated", "Divorced"];

  const NATIONALITY = ["India", "Other country"];

  const RELIGION = [
    "Hindu", "Muslim", "Christian", "Sikh", "Buddhist", "Jain",
    "Other religions and persuasions", "Not stated"
  ];

  const CASTE_CATEGORY = ["Scheduled Caste (SC)", "Scheduled Tribe (ST)", "Other than SC / ST"];

  const DISABILITIES = [
    "In seeing", "In hearing", "In speech", "In movement",
    "Mental illness", "Intellectual disability", "Multiple disabilities", "Any other"
  ];

  const LANGUAGES = [
    "Hindi", "Bengali", "Telugu", "Marathi", "Tamil", "Urdu", "Gujarati", "Kannada",
    "Malayalam", "Odia", "Punjabi", "Assamese", "Maithili", "Santali", "Kashmiri",
    "Nepali", "Sindhi", "Konkani", "Dogri", "Manipuri", "Bodo", "Sanskrit", "English",
    "Other language"
  ];

  const LITERACY = ["Literate", "Illiterate"];

  const YES_NO = ["Yes", "No"];

  /* Q15 digital literacy: one status field, as on the schedule. */
  const DIGITAL_LITERACY = ["Yes (Digitally Literate)", "No (Not Digitally Literate)"];

  const ATTENDING = [
    "Currently attending", "Attended earlier, not now", "Never attended"
  ];

  const EDUCATION = [
    "Below primary", "Primary", "Middle", "Secondary", "Higher secondary",
    "Diploma / certificate", "Graduate", "Post-graduate", "Professional degree",
    "M.Phil", "Ph.D.", "Other"
  ];

  const STREAM = [
    "Arts / Humanities", "Science", "Commerce", "Engineering / Technology",
    "Medicine / Health", "Agriculture", "Education", "Law", "Other"
  ];

  const ACTIVITY = [
    "Cultivator", "Agricultural labourer", "Household industry worker", "Other worker"
  ];

  const OCCUPATION_GROUPS = [
    "Manager", "Professional", "Technician and associate professional", "Clerical support",
    "Service and sales worker", "Skilled agricultural worker", "Craft and related trade worker",
    "Plant and machine operator", "Elementary occupation", "Armed forces", "Other"
  ];

  const WORKER_CLASS = [
    "Employer", "Employee", "Own-account worker", "Unpaid family worker"
  ];

  const NON_ECONOMIC = [
    "Household duties", "Student", "Retired", "Rentier", "Beggar",
    "Dependent / infant", "Other"
  ];

  const SEEKING = ["Seeking work", "Available for work", "Not seeking or available"];

  const TRAVEL = [
    "Works from home / no travel", "Same village or town",
    "Other village or town in same district", "Other district in same State",
    "Other State", "Abroad", "No fixed place of work"
  ];

  const BIRTH_PLACE_TYPE = [
    "This village / town", "Other village / town in this district", "Other district in this State",
    "Other State", "Abroad"
  ];

  const LAST_RESIDENCE = [
    "Same as birth place", "Same village / town", "Other village / town in same district",
    "Other district in same State", "Other State", "Abroad"
  ];

  const MIGRATION_REASON = [
    "Work / business", "Education", "Marriage", "Moved with family",
    "Natural disaster", "Other"
  ];

  /* Q34: place of Covid-19 vaccination — inside India (State, district) or outside. */
  const COVID_LOCATION = ["Within India", "Outside India"];

  const ID_KINDS = [
    { key: "mobile", n: 36, label: "Mobile number" },
    { key: "aadhaar", n: 37, label: "Aadhaar number" },
    { key: "voterId", n: 38, label: "Voter ID number" },
    { key: "passport", n: 39, label: "Passport number" },
    { key: "drivingLicence", n: 40, label: "Driving licence" }
  ];

  /* ---------- House-listing / enumerator-portal fields (Phase 1 style items) ---------- */
  const FLOOR = [
    "Mud", "Wood / bamboo", "Burnt brick", "Stone", "Cement",
    "Mosaic / floor tiles", "Other"
  ];
  const WALL = [
    "Grass / thatch / bamboo", "Plastic / polythene", "Mud / unburnt brick", "Wood",
    "Stone without mortar", "Stone with mortar", "GI / metal / asbestos sheets",
    "Burnt brick", "Concrete", "Other"
  ];
  const ROOF = [
    "Grass / thatch / bamboo / wood / mud", "Plastic / polythene", "Hand-made tiles",
    "Machine-made tiles", "Burnt brick", "Stone", "Slate", "GI / metal / asbestos sheets",
    "Concrete", "Other"
  ];
  const OWNERSHIP = ["Owned", "Rented", "Other"];
  const WATER = ["Tap water", "Well", "Hand pump", "Tube well / borewell", "Spring", "River / canal / tank", "Other"];
  const TOILET = ["Within the house", "Shared within the building", "Public toilet", "No toilet"];
  const ELECTRICITY = ["Yes", "Yes, solar", "No"];
  const FUEL = ["Firewood", "Crop residue", "Cow dung cake", "LPG", "Electricity", "Biogas", "Kerosene", "Other"];
  const ASSETS = [
    "Radio", "Television", "Internet", "Computer / laptop", "Mobile phone",
    "Bicycle", "Scooter / motorcycle", "Car", "None of these"
  ];

  const HLO_FIELDS = [
    { key: "hloSerial", label: "HLO block number", short: "HLO block no.", hi: "मकान सूची क्रमांक" },
    { key: "buildingNo", label: "Building / structure number", short: "Building no.", hi: "भवन संख्या" },
    { key: "censusHouseNo", label: "Census house number", short: "Census house no.", hi: "जनगणना मकान संख्या" },
    { key: "householdNo", label: "Household number", short: "Household no.", hi: "परिवार संख्या" },
    { key: "gps", label: "GPS / map location", short: "GPS", hi: "जीपीएस स्थान", placeholder: "latitude, longitude" },
    { key: "floor", label: "Floor material", short: "Floor", hi: "फर्श", options: FLOOR },
    { key: "wall", label: "Wall material", short: "Wall", hi: "दीवार", options: WALL },
    { key: "roof", label: "Roof material", short: "Roof", hi: "छत", options: ROOF },
    { key: "rooms", label: "Number of dwelling rooms", short: "Rooms", hi: "कमरों की संख्या", type: "number" },
    { key: "ownership", label: "Ownership of the house", short: "Ownership", hi: "स्वामित्व", options: OWNERSHIP },
    { key: "water", label: "Drinking water source", short: "Water", hi: "पेयजल स्रोत", options: WATER },
    { key: "toilet", label: "Toilet", short: "Toilet", hi: "शौचालय", options: TOILET },
    { key: "electricity", label: "Electricity", short: "Electricity", hi: "बिजली", options: ELECTRICITY },
    { key: "fuel", label: "Cooking fuel", short: "Fuel", hi: "ईंधन", options: FUEL },
    { key: "assets", label: "Assets in the house", short: "Assets", hi: "संपत्ति", multi: ASSETS },
    { key: "enumeratorName", label: "Enumerator's name", short: "Enumerator", hi: "प्रगणक का नाम" },
    { key: "enumeratorId", label: "Enumerator's ID / signature", short: "Enumerator ID", hi: "प्रगणक आईडी / हस्ताक्षर" },
    { key: "visitDate", label: "Date of enumeration", short: "Date of enumeration", hi: "गणना तिथि", type: "date" },
    { key: "digitized", label: "Entered in the enumerator app", short: "In app", hi: "ऐप में दर्ज", options: ["Yes", "No"] },
    { key: "remarks", label: "Remarks for the enumerator", short: "Remarks", hi: "टिप्पणी" }
  ];

  /* Which answer fields belong to which of the 40 questions (for red “correction needed” marks). */
  const QUESTION_FIELDS = {
    1: ["name"], 2: ["relation"], 3: ["sex"], 4: ["dob", "age"], 5: ["marital"],
    6: ["ageAtMarriage"], 7: ["spouseName"], 8: ["nationality", "nationalityOther"],
    9: ["religion", "religionOther"], 10: ["casteCategory", "caste"],
    11: ["fatherMemberId", "fatherName", "fatherDob", "fatherBirthState", "fatherBirthDistrict", "fatherBirthTown"],
    12: ["motherMemberId", "motherName", "motherDob", "motherBirthState", "motherBirthDistrict", "motherBirthTown"],
    13: ["hasDisability", "disabilities", "disabilityOther"],
    14: ["motherTongue", "motherTongueOther", "otherLanguages"],
    15: ["literate", "digitalLiteracy"],
    16: ["attending"], 17: ["education", "stream"],
    18: ["worked"], 19: ["activity"], 20: ["occupation"], 21: ["industry"],
    22: ["workerClass"], 23: ["nonEconomic"], 24: ["seeking"], 25: ["travel"],
    26: ["birthPlaceType", "birthPlaceVillage", "birthDistrict", "birthState"],
    27: ["lastResidence", "lastResidencePlace", "lastResidenceState"],
    28: ["migrationReason"], 29: ["stayYears"],
    30: ["permanentAddress", "permanentCity", "permanentDistrict", "permanentState", "permanentCountry"],
    31: ["childrenSurviving", "childrenSurvivingMale", "childrenSurvivingFemale"],
    32: ["childrenEverBorn", "childrenEverBornMale", "childrenEverBornFemale"],
    33: ["childrenLastYear", "childrenLastYearMale", "childrenLastYearFemale"],
    34: ["covidVaccinated", "covidLocation", "covidState", "covidDistrict"], 35: ["bankAccounts"], 36: ["mobileNo"],
    37: ["hasAadhaar", "aadhaarNo"], 38: ["hasVoterId", "voterIdNo"], 39: ["hasPassport", "passportNo"],
    40: ["drivingLicence"]
  };

  const STATES = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
    "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
    "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
    "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
    "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Andaman and Nicobar Islands", "Chandigarh",
    "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
    "Ladakh", "Lakshadweep", "Puducherry"
  ];

  /* Dates from the RGI notifications S.O. 4729(E) of 5 Sep 2026 and S.O. 5913(E) of 30 Oct 2026. */
  const EARLY = {
    se: "16–30 Nov 2026", enumerator: "1 Dec 2026 – 4 Jan 2027",
    revisional: "5–9 Jan 2027", ref: "5 Jan 2027", refIso: "2027-01-05", group: "A"
  };
  const MAIN = {
    se: "10–24 Jan 2027", enumerator: "25 Jan – 28 Feb 2027",
    revisional: "1–5 Mar 2027", ref: "1 Mar 2027", refIso: "2027-03-01", group: "B"
  };
  function stateDates(state) {
    if (!state) return { se: "—", enumerator: "—", revisional: "—", ref: "—", refIso: "2027-03-01", note: "Choose your State or Union Territory to see your dates.", group: "?" };
    if (state === "Manipur") {
      return { ...MAIN, se: "not declared yet", enumerator: "not declared yet", revisional: "not declared yet", ref: "not declared yet", note: "Manipur's dates have not been notified yet. Check se.census.gov.in." };
    }
    if (["Goa", "Uttar Pradesh", "Punjab", "Uttarakhand"].indexOf(state) !== -1) {
      return { ...EARLY, note: "Uttarakhand's snow-bound areas had an earlier schedule — ask your district office." };
    }
    if (["Ladakh", "Jammu and Kashmir", "Himachal Pradesh"].indexOf(state) !== -1) {
      return { ...MAIN, note: "Snow-bound areas of this State/UT had an earlier schedule — ask your district office." };
    }
    return { ...MAIN, note: "" };
  }

  return {
    QUESTIONS, RELATIONS, SEX, MARITAL, NATIONALITY, RELIGION, CASTE_CATEGORY,
    DISABILITIES, LANGUAGES, LITERACY, YES_NO, DIGITAL_LITERACY, ATTENDING, EDUCATION,
    STREAM, ACTIVITY, OCCUPATION_GROUPS, WORKER_CLASS, NON_ECONOMIC, SEEKING, TRAVEL,
    BIRTH_PLACE_TYPE, LAST_RESIDENCE, MIGRATION_REASON, COVID_LOCATION, ID_KINDS,
    FLOOR, WALL, ROOF, OWNERSHIP, WATER, TOILET, ELECTRICITY, FUEL, ASSETS,
    HLO_FIELDS, QUESTION_FIELDS, STATES, stateDates
  };
})();
