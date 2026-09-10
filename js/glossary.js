// Plain-language glossary. Wraps the first occurrence of each known term
// inside a container with a tap/hover tooltip. Kept deliberately small and
// only run on "detail" blocks so it never touches the plain summaries.
(function () {
  "use strict";

  var TERMS = {
    th: {
      "NSAID": "ยาต้านการอักเสบที่ไม่ใช่สเตียรอยด์ เช่น ไอบูโพรเฟน ไดโคลฟีแนค แก้ปวดและลดอักเสบ แต่ระคายกระเพาะและกระทบไต",
      "NSAIDs": "ยาต้านการอักเสบที่ไม่ใช่สเตียรอยด์ เช่น ไอบูโพรเฟน ไดโคลฟีแนค แก้ปวดและลดอักเสบ แต่ระคายกระเพาะและกระทบไต",
      "NAPQI": "สารพิษที่เกิดขึ้นเมื่อร่างกายเปลี่ยนพาราเซตามอล ปกติถูกกำจัดด้วยกลูตาไธโอน แต่เมื่อยาเกินขนาดจะสะสมและทำลายตับ",
      "CYP2E1": "เอนไซม์ในตับที่เปลี่ยนยาบางชนิดให้เป็นสารที่ว่องไว แอลกอฮอล์และยาบางตัวกระตุ้นให้ทำงานมากขึ้น",
      "CYP3A4": "เอนไซม์ในตับที่ใช้เผาผลาญยาจำนวนมาก",
      "INR": "ค่าที่บอกว่าเลือดแข็งตัวช้าเพียงใด ใช้ติดตามผู้ที่กินยาวาร์ฟาริน",
      "N-acetylcysteine": "ยาต้านพิษพาราเซตามอล ให้เมื่อได้รับยาเกินขนาด เพื่อป้องกันตับวาย",
      "RCT": "การทดลองแบบสุ่มมีกลุ่มควบคุม เป็นหลักฐานทางการแพทย์ที่น่าเชื่อถือสูง",
      "meta-analysis": "การรวมผลจากงานวิจัยหลายชิ้นมาวิเคราะห์ร่วมกัน ให้ข้อสรุปที่หนักแน่นกว่างานเดี่ยว",
      "COX-2": "เอนไซม์ที่เกี่ยวกับการอักเสบ ยา COX-2 selective ออกฤทธิ์เจาะจงจึงระคายกระเพาะน้อยกว่า",
      "hsPDA": "ภาวะหลอดเลือดหัวใจในทารกคลอดก่อนกำหนดที่ยังไม่ปิด ทำให้เลือดไหลผิดทาง",
      "opioid": "ยาแก้ปวดกลุ่มมอร์ฟีน ฤทธิ์แรงแต่เสพติดและกดการหายใจได้",
      "โอปิออยด์": "ยาแก้ปวดกลุ่มมอร์ฟีน ฤทธิ์แรงแต่เสพติดและกดการหายใจได้",
      "hepatotoxicity": "ความเป็นพิษต่อตับ",
      "AST/ALT": "ค่าเอนไซม์ตับในเลือด ถ้าสูงแปลว่าตับกำลังถูกทำลาย"
    },
    en: {
      "NSAID": "Non-steroidal anti-inflammatory drug (e.g. ibuprofen, diclofenac) — relieves pain and inflammation but irritates the stomach and affects the kidneys.",
      "NSAIDs": "Non-steroidal anti-inflammatory drugs (e.g. ibuprofen, diclofenac) — relieve pain and inflammation but irritate the stomach and affect the kidneys.",
      "NAPQI": "The toxic by-product made when the body processes paracetamol. Normally cleared by glutathione, it builds up and harms the liver in overdose.",
      "CYP2E1": "A liver enzyme that turns certain drugs into reactive substances. Alcohol and some drugs make it more active.",
      "CYP3A4": "A liver enzyme that metabolises a large share of medicines.",
      "INR": "A measure of how slowly blood clots, used to monitor people taking warfarin.",
      "N-acetylcysteine": "The antidote for paracetamol poisoning, given after an overdose to prevent liver failure.",
      "RCT": "Randomised controlled trial — a high-reliability form of medical evidence.",
      "meta-analysis": "Combining the results of many studies into one analysis for a stronger conclusion than any single study.",
      "COX-2": "An enzyme involved in inflammation; COX-2 selective drugs act more specifically and irritate the stomach less.",
      "opioid": "A morphine-class painkiller — strong, but addictive and able to slow breathing.",
      "hepatotoxicity": "Toxicity to the liver.",
      "AST/ALT": "Liver-enzyme blood levels; high values mean the liver is being damaged."
    }
  };

  function annotate(root) {
    if (!root) return;
    var lang = window.I18N ? I18N.getLang() : "th";
    var dict = TERMS[lang] || {};
    var keys = Object.keys(dict).sort(function (a, b) { return b.length - a.length; });
    var used = {};

    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = node.parentNode;
        if (!p || p.closest("a, abbr, h1, h2, h3, button")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    var nodes = [];
    var n;
    while ((n = walker.nextNode())) nodes.push(n);

    nodes.forEach(function (node) {
      for (var i = 0; i < keys.length; i++) {
        var term = keys[i];
        if (used[term]) continue;
        var idx = node.nodeValue.indexOf(term);
        if (idx === -1) continue;
        // simple word-boundary check for ASCII terms
        if (/^[A-Za-z]/.test(term)) {
          var before = node.nodeValue[idx - 1];
          var after = node.nodeValue[idx + term.length];
          if (before && /[A-Za-z]/.test(before)) continue;
          if (after && /[A-Za-z]/.test(after)) continue;
        }
        var mid = node.splitText(idx);
        mid.splitText(term.length);
        var ab = document.createElement("abbr");
        ab.className = "gloss";
        ab.textContent = term;
        ab.setAttribute("tabindex", "0");
        ab.setAttribute("title", dict[term]);
        ab.setAttribute("data-tip", dict[term]);
        mid.parentNode.replaceChild(ab, mid);
        used[term] = true;
        break; // one term per text node pass is plenty
      }
    });
  }

  window.Glossary = { annotate: annotate };
})();
