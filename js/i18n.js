// Bilingual UI strings + language toggle (shared by all pages)
(function () {
  "use strict";

  var STRINGS = {
    th: {
      siteTitle: "Pharrex — ข้อมูลยา",
      navSearch: "ค้นหายา",
      navCompare: "เปรียบเทียบยา",
      tryLabel: "ลองค้น:",
      scoreEff: "ประสิทธิภาพ",
      scoreSafe: "ความปลอดภัย",
      addCompare: "+ เทียบ",
      inCompare: "✓ เลือกเทียบแล้ว",
      trayText: "เลือกไว้เทียบ",
      trayGo: "เปรียบเทียบเลย →",
      trayClear: "ล้าง",
      statusDraft: "ร่าง · รอตรวจทาน",
      statusReviewed: "ตรวจทานแล้ว",
      cmpTitle: "เปรียบเทียบยา",
      cmpSub: "เลือกหมวดยา แล้วเลือกยาในหมวดเดียวกันได้สูงสุด 3 ตัว (ไม่รวมวัคซีน)",
      cmpMax: "เลือกได้สูงสุด 3 ตัว เอาตัวใดตัวหนึ่งออกก่อน",
      cmpEmpty: "ยังไม่ได้เลือกยา กดชื่อยาด้านบนเพื่อเริ่มเทียบ",
      cmpDrug: "ยา",
      cmpPrice: "ราคาโดยประมาณ",
      cmpFit: "เหมาะกับใคร",
      cmpBest: "สูงสุดในที่เลือก",
      cmpScoreTitle: "คะแนนมาจากไหน",
      cmpScoreBody: "ให้จากระดับหลักฐานร่วมกับขนาดผลของงานวิจัย กดชื่อยาเพื่อดูงานวิจัยที่ใช้ในหน้ายา",
      cmpPriceTitle: "ราคา",
      cmpPriceBody: "เป็นช่วงราคาโดยประมาณต่อเม็ด อาจต่างกันตามยี่ห้อ ขนาดยา และร้านที่ขาย",
      ixAll: "ทั้งหมด",
      heroTitle: "ค้นหาข้อมูลยา",
      heroSub: "ค้นหาชื่อยา ดูสรรพคุณ ขนาดยา และข้อควรระวัง",
      searchPlaceholder: "พิมพ์ชื่อยา...",
      allCategories: "ทั้งหมด",
      loading: "กำลังโหลดข้อมูล...",
      noResults: "ไม่พบยาที่ค้นหา",
      resultCount: "พบ {n} รายการ",
      back: "ย้อนกลับ",
      notFound: "ไม่พบข้อมูลยานี้",
      summary: "สรุป",
      summaryAspect: "ด้าน",
      summaryVerdict: "ใจความสำคัญ",
      indications: "สรรพคุณ / ข้อบ่งใช้",
      howItWorks: "ออกฤทธิ์อย่างไร",
      dosage: "ขนาดและวิธีใช้",
      sideEffects: "ผลข้างเคียง",
      warnings: "ข้อควรระวัง",
      interactions: "ปฏิกิริยาระหว่างยา",
      price: "ราคาโดยประมาณ",
      onThisPage: "หัวข้อ",
      references: "แหล่งข้อมูลอ้างอิง",
      chatOpen: "ถาม Panta AI",
      chatClose: "ปิดแชท",
      chatSubtitle: "ผู้ช่วยตอบคำถามเรื่องยาและวัคซีน",
      chatHello: "สวัสดี ฉันคือ Panta AI ถามเรื่องยาหรือวัคซีนที่มีในเว็บนี้ได้เลย ถามต่อเนื่องได้ เช่น \"แล้วกินกับนมได้ไหม\" ฉันจะตอบจากข้อมูลในเว็บและบอกที่มาทุกครั้ง",
      chatPlaceholder: "พิมพ์คำถาม เช่น กินพารากับไอบูพร้อมกันได้ไหม",
      chatSend: "ส่ง",
      chatDisclaimer: "เพื่อการศึกษา ไม่ใช่คำแนะนำเฉพาะบุคคล ข้อมูลยังเป็นฉบับร่าง ควรปรึกษาเภสัชกรหรือแพทย์",
      chatSources: "ที่มา:",
      chatLimit: "วันนี้ถามครบจำนวนแล้ว กลับมาใหม่พรุ่งนี้นะ",
      chatBusy: "ตอนนี้มีคนใช้เยอะ ลองใหม่อีกครั้งในอีกสักครู่",
      chatError: "ขออภัย ตอนนี้ตอบไม่ได้ ลองใหม่อีกครั้ง",
      chatReset: "เริ่มคุยใหม่",
      photoButton: "ถ่ายรูปกล่องยา",
      photoShortcut: "📷 ถ่ายรูปกล่องยาเพื่อค้นหา",
      photoTip: "ถ่ายด้านที่มีชื่อยา แสงพอ ไม่เบลอ",
      photoSent: "รูปกล่องยา",
      photoReading: "กำลังอ่านรูป… (รูปไม่ถูกเก็บ ใช้อ่านชื่อยาแล้วทิ้งทันที)",
      photoRead: "อ่านได้:",
      photoLikely: "น่าจะเป็น {name}",
      photoMany: "อาจเป็นตัวใดตัวหนึ่งต่อไปนี้ เลือกตัวที่ตรงกับกล่อง",
      photoUnsure: "อ่านชื่อได้ไม่ชัด ไม่แน่ใจว่าเป็นตัวไหน ถ้าไม่มีตัวที่ตรง ลองถ่ายให้ชัดขึ้น",
      photoYes: "ใช่ ตัวนี้",
      photoNo: "ไม่ใช่",
      photoNone: "ไม่มีตัวที่ตรง",
      photoIs: "กล่องยานี้คือ",
      photoConfirmed: "รับทราบ {name} ถามต่อเรื่องยานี้ได้เลย",
      photoOpen: "เปิดหน้า",
      photoMissing: "ยังไม่มียานี้ในเว็บ Panta บันทึกเป็นคำขอเพิ่มยาไว้แล้ว",
      photoLoose: "Panta ยังอ่านเม็ดยาเปล่าไม่ได้ ลองถ่ายกล่องหรือแผงยาที่มีชื่อยาแทน",
      photoNotMed: "รูปนี้ดูไม่ใช่ยาหรือวัคซีน ลองถ่ายกล่องหรือแผงยาอีกครั้ง",
      photoUnclear: "อ่านชื่อยาในรูปไม่ได้",
      photoRetry: "ลองถ่ายใหม่ได้เลย",
      photoTooBig: "รูปใหญ่เกินไป ลองถ่ายใหม่อีกครั้ง",
      chatUp: "คำตอบนี้ช่วยได้",
      chatDown: "คำตอบนี้ยังไม่ดี",
      chatVoteThanks: "ขอบคุณที่บอก Panta นะ",
      chatTry1: "กินพารากับไอบูพร้อมกันได้ไหม",
      chatTry2: "Augmentin มีผลข้างเคียงอะไรบ้าง",
      chatTry3: "วัคซีนงูสวัดต้องฉีดกี่เข็ม",
      chatTry4: "ด็อกซีไซคลินกินกับนมได้ไหม",
      chatTry5: "ปวดประจำเดือนมียาตัวไหนบ้าง",
      chatTry6: "เด็กมีไข้กินแอสไพรินได้ไหม",
      chatTry7: "วัคซีนไข้หวัดใหญ่ต้องฉีดทุกปีไหม",
      chatTry8: "ไอบูโพรเฟนกินตอนท้องว่างได้ไหม",
      chatTry9: "วัคซีน HPV ฉีดได้ถึงอายุเท่าไร",
      chatTry10: "อะม็อกซิซิลลินต้องกินจนหมดไหม",
      chatTry11: "ใครไม่ควรกินเซเลค็อกซิบ",
      chatTry12: "วัคซีนไข้เลือดออกใครควรฉีด",
      ageRange: "ใครควรฉีด",
      schedule: "ตารางการฉีด",
      contraindications: "ข้อห้ามใช้",
      adverseEvents: "อาการไม่พึงประสงค์",
      openDoc: "เปิดเอกสาร",
      privateNote: "โน้ตส่วนตัว",
      photoAlt: "ลักษณะยา",
      photoAltVaccine: "ลักษณะวัคซีน",
      photoBy: "ภาพ:",
      photoSource: "ที่มา",
      structureAlt: "โครงสร้างทางเคมี",
      efficacy: "ประสิทธิภาพ",
      safety: "ความปลอดภัย",
      efficacyScore: "{n}/5",
      evidenceSource: "แหล่งอ้างอิง",
      inShort: "สรุปสั้น",
      showDetail: "ดูรายละเอียดและหลักฐาน",
      hideDetail: "ซ่อนรายละเอียด",
      expandAll: "กางทั้งหมด",
      collapseAll: "ย่อทั้งหมด",
      ixWarn: "ควรระวัง",
      ixOk: "ใช้ร่วมกันได้",
      ixGood: "มีประโยชน์",
      ixEvidence: "ระดับหลักฐาน",
      glossaryHint: "คำที่มีเส้นใต้ประ แตะเพื่อดูคำอธิบาย",
      authTitle: "เข้าสู่ระบบ",
      wKicker: "ฐานข้อมูลยาเพื่อการศึกษา",
      wHeading: "รู้จักยา ก่อนใช้ยา",
      wLead: "แหล่งอ้างอิงสรรพคุณ ขนาดยา ผลข้างเคียง ปฏิกิริยาระหว่างยา และหลักฐานด้านประสิทธิภาพ — เรียบเรียงสองภาษา ไทย/อังกฤษ",
      wEnter: "เข้าสู่ฐานข้อมูล",
      wDrugs: "รายการยา",
      wCats: "หมวดหมู่",
      wBil: "สองภาษา",
      linkKnowledgeBase: "บทเรียนใน Knowledge Base",
      wSignin: "เข้าสู่ระบบสำหรับผู้ดูแล",
      disclaimer:
        "ข้อมูลนี้เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำทางการแพทย์ โปรดปรึกษาแพทย์หรือเภสัชกรก่อนใช้ยา"
    },
    en: {
      siteTitle: "Pharrex — Drug Information",
      navSearch: "Find drugs",
      navCompare: "Compare",
      tryLabel: "Try:",
      scoreEff: "Efficacy",
      scoreSafe: "Safety",
      addCompare: "+ Compare",
      inCompare: "✓ Comparing",
      trayText: "Selected to compare",
      trayGo: "Compare now →",
      trayClear: "Clear",
      statusDraft: "Draft · not yet reviewed",
      statusReviewed: "Reviewed",
      cmpTitle: "Compare drugs",
      cmpSub: "Pick a category, then up to 3 drugs from it (vaccines are not compared)",
      cmpMax: "You can pick up to 3. Remove one first.",
      cmpEmpty: "No drugs selected yet. Tap a drug above to start.",
      cmpDrug: "Drug",
      cmpPrice: "Approx. price",
      cmpFit: "Best for",
      cmpBest: "Highest here",
      cmpScoreTitle: "Where the scores come from",
      cmpScoreBody: "Scores combine the level of evidence with the size of the effect. Open a drug to see the studies used.",
      cmpPriceTitle: "Price",
      cmpPriceBody: "Approximate price range per tablet. It varies by brand, strength and shop.",
      ixAll: "All",
      heroTitle: "Search Drug Information",
      heroSub: "Search by name to view indications, dosage, and warnings.",
      searchPlaceholder: "Type a drug name...",
      allCategories: "All",
      loading: "Loading data...",
      noResults: "No drugs found.",
      resultCount: "{n} result(s) found",
      back: "Back",
      notFound: "This drug was not found.",
      summary: "Summary",
      summaryAspect: "Aspect",
      summaryVerdict: "Key point",
      indications: "Indications",
      howItWorks: "How it works",
      dosage: "Dosage & Administration",
      sideEffects: "Side Effects",
      warnings: "Warnings",
      interactions: "Drug Interactions",
      price: "Approximate Price",
      onThisPage: "On this page",
      references: "References",
      chatOpen: "Ask Panta AI",
      chatClose: "Close chat",
      chatSubtitle: "Answers about medicines and vaccines",
      chatHello: "Hi, I'm Panta AI. Ask me about any medicine or vaccine on this site, and follow up naturally, like \"what about with milk?\". I answer from the site's own pages and always show where it came from.",
      chatPlaceholder: "Ask e.g. Can I take paracetamol with ibuprofen?",
      chatSend: "Send",
      chatDisclaimer: "For education only, not personal advice. Entries are still drafts; check with a pharmacist or doctor.",
      chatSources: "Sources:",
      chatLimit: "You've reached today's question limit. Please come back tomorrow.",
      chatBusy: "It's busy right now. Please try again in a moment.",
      chatError: "Sorry, I can't answer right now. Please try again.",
      chatReset: "Start a new chat",
      photoButton: "Photo of a medicine pack",
      photoShortcut: "📷 Search by photo of a medicine pack",
      photoTip: "Show the side with the name, in good light, not blurry.",
      photoSent: "Medicine pack photo",
      photoReading: "Reading the photo… (not stored; used once to read the name)",
      photoRead: "Read:",
      photoLikely: "This looks like {name}",
      photoMany: "It could be one of these. Pick the one on the pack.",
      photoUnsure: "The name wasn't clear, so I'm not sure which it is. If none match, try a sharper photo.",
      photoYes: "Yes, this one",
      photoNo: "No",
      photoNone: "None of these",
      photoIs: "This pack is",
      photoConfirmed: "Got it: {name}. Ask anything about it.",
      photoOpen: "Open",
      photoMissing: "This medicine isn't on the site yet. Panta saved it as a request to add it.",
      photoLoose: "Panta can't identify loose tablets yet. Try a photo of the box or strip with the name on it.",
      photoNotMed: "This doesn't look like a medicine or vaccine. Try a photo of the box or strip.",
      photoUnclear: "Couldn't read a medicine name in the photo.",
      photoRetry: "Try another photo.",
      photoTooBig: "The photo is too large. Please try again.",
      chatUp: "This answer helped",
      chatDown: "This answer wasn't good",
      chatVoteThanks: "Thanks for telling Panta!",
      chatTry1: "Can I take paracetamol with ibuprofen?",
      chatTry2: "What are the side effects of Augmentin?",
      chatTry3: "How many doses of Shingrix?",
      chatTry4: "Can I take doxycycline with milk?",
      chatTry5: "Which medicines help period pain?",
      chatTry6: "Can a child with fever take aspirin?",
      chatTry7: "Do I need a flu shot every year?",
      chatTry8: "Can I take ibuprofen on an empty stomach?",
      chatTry9: "Up to what age is the HPV vaccine given?",
      chatTry10: "Must I finish my amoxicillin course?",
      chatTry11: "Who should not take celecoxib?",
      chatTry12: "Who should get the dengue vaccine?",
      ageRange: "Who should get it",
      schedule: "Dose schedule",
      contraindications: "Contraindications",
      adverseEvents: "Adverse events",
      openDoc: "Open",
      privateNote: "My private note",
      photoAlt: "tablet appearance",
      photoAltVaccine: "vaccine appearance",
      photoBy: "Photo:",
      photoSource: "source",
      structureAlt: "chemical structure",
      efficacy: "Efficacy",
      safety: "Safety",
      efficacyScore: "{n}/5",
      evidenceSource: "Source",
      inShort: "In short",
      showDetail: "Show details & evidence",
      hideDetail: "Hide details",
      expandAll: "Expand all",
      collapseAll: "Collapse all",
      ixWarn: "Use with caution",
      ixOk: "Safe to combine",
      ixGood: "Beneficial",
      ixEvidence: "Evidence level",
      glossaryHint: "Dotted-underlined terms — tap for a plain explanation",
      authTitle: "Sign in",
      wKicker: "An educational drug reference",
      wHeading: "Know your medicine",
      wLead: "A bilingual reference for indications, dosage, side effects, drug interactions, and efficacy evidence — Thai / English.",
      wEnter: "Enter the database",
      wDrugs: "drug entries",
      wCats: "categories",
      wBil: "bilingual",
      linkKnowledgeBase: "Lessons in Knowledge Base",
      wSignin: "Staff sign in",
      disclaimer:
        "This information is for educational purposes only and is not medical advice. Consult a doctor or pharmacist before use."
    }
  };

  var STORAGE_KEY = "drug-site-lang";
  var listeners = [];

  function getLang() {
    var saved = localStorage.getItem(STORAGE_KEY);
    return saved === "en" || saved === "th" ? saved : "th";
  }

  function t(key) {
    var lang = getLang();
    return (STRINGS[lang] && STRINGS[lang][key]) || key;
  }

  // Apply static translations to elements with data-i18n / data-i18n-attr.
  function applyTranslations() {
    var lang = getLang();
    document.documentElement.lang = lang;

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });

    // Format: data-i18n-attr="placeholder:searchPlaceholder"
    document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(",").forEach(function (pair) {
        var parts = pair.split(":");
        if (parts.length === 2) {
          el.setAttribute(parts[0].trim(), t(parts[1].trim()));
        }
      });
    });

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      var isActive = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  function setLang(lang) {
    if (lang !== "th" && lang !== "en") return;
    localStorage.setItem(STORAGE_KEY, lang);
    applyTranslations();
    listeners.forEach(function (fn) { fn(lang); });
  }

  // Register a callback to re-render dynamic content when language changes.
  function onChange(fn) { listeners.push(fn); }

  function init() {
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setLang(btn.getAttribute("data-lang"));
      });
    });
    applyTranslations();
  }

  window.I18N = {
    getLang: getLang,
    setLang: setLang,
    t: t,
    onChange: onChange,
    applyTranslations: applyTranslations,
    init: init
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
