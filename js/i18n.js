// Bilingual UI strings + language toggle (shared by all pages)
(function () {
  "use strict";

  var STRINGS = {
    th: {
      siteTitle: "Pharrex — ข้อมูลยา",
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
      openDoc: "เปิดเอกสาร",
      privateNote: "โน้ตส่วนตัว",
      photoAlt: "ลักษณะยา",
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
      wSignin: "เข้าสู่ระบบสำหรับผู้ดูแล",
      disclaimer:
        "ข้อมูลนี้เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำทางการแพทย์ โปรดปรึกษาแพทย์หรือเภสัชกรก่อนใช้ยา"
    },
    en: {
      siteTitle: "Pharrex — Drug Information",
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
      openDoc: "Open",
      privateNote: "My private note",
      photoAlt: "tablet appearance",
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
