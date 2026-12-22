// Everyday chat that needs no AI call and no drug data: greetings, thanks,
// "who are you", "what can you do", goodbyes. Answered from fixed text, free.
// Only checked when the question names no medicine, so "สวัสดี พารากับไอบู..."
// still goes to the drug answer.

const INTENTS = [
  {
    // Seen in real misses: rude words get a calm reply, not an AI call.
    id: "rude",
    re: /ควย|เหี้ย|สัส|ไอ้สัตว์|มึง|เย็ด|\bfuck|\bshit\b|\bbitch|\bstupid\b|\bidiot\b/i,
    pose: "think",
    suggest: true,
    reply: {
      th: "Panta อยากช่วยนะ ถ้ามีเรื่องยาหรือวัคซีนที่สงสัย ลองพิมพ์ถามได้เลย เช่น ชื่อยาที่ใช้อยู่ หรืออาการที่อยากรู้ว่ามีหน้ายาไหนเกี่ยวข้อง",
      en: "Panta would like to help! If you have a question about a medicine or vaccine, just ask, for example by naming the medicine or describing what you'd like to know."
    }
  },
  {
    id: "thanks",
    re: /ขอบคุณ|ขอบใจ|แต๊งกิ้ว|\bthank|\bthx\b|\bty\b/i,
    pose: "happy",
    reply: {
      th: "ยินดีมากเลย ถ้ามีคำถามเรื่องยาหรือวัคซีนอีก ถาม Panta ได้ทุกเมื่อนะ อย่าลืมปรึกษาเภสัชกรก่อนใช้ยาด้วย",
      en: "You're very welcome! Ask Panta anytime about a medicine or vaccine, and do check with a pharmacist before using one."
    }
  },
  {
    id: "bye",
    re: /บ๊?าย|ลาก่อน|ไปก่อน|แล้วเจอกัน|\bbye\b|goodbye|see you/i,
    pose: "wave",
    reply: {
      th: "บ๊ายบาย ดูแลตัวเองด้วยนะ ถ้ามีอาการรุนแรงหรือฉุกเฉิน โทร 1669 ได้ตลอด 24 ชั่วโมง",
      en: "Bye for now, take care! In an emergency, call 1669 (Thailand) at any time."
    }
  },
  {
    id: "who",
    re: /เป็นใคร|คือใคร|ชื่ออะไร|ชื่อไร|\bwho are you|your name|what are you/i,
    pose: "wave",
    suggest: true,
    reply: {
      th: "ฉันชื่อ Panta AI ผู้ช่วยของเว็บ Pharrex ฉันตอบคำถามเรื่องยาและวัคซีนที่มีในเว็บนี้ เช่น ผลข้างเคียง การใช้ร่วมกับยาอื่น หรือตารางฉีดวัคซีน โดยตอบจากข้อมูลในเว็บและบอกที่มาทุกครั้ง แต่ฉันไม่ใช่เภสัชกรนะ เรื่องที่เกี่ยวกับตัวคุณเองควรถามเภสัชกรหรือแพทย์",
      en: "I'm Panta AI, the assistant on Pharrex. I answer questions about the medicines and vaccines on this site, like side effects, combining medicines or vaccine schedules, using the site's own pages and always showing where it came from. I'm not a pharmacist, so for your own situation please ask a pharmacist or doctor."
    }
  },
  {
    id: "help",
    re: /ทำอะไรได้|ช่วยอะไร|ถามอะไรได้|ใช้ยังไง|ใช้อย่างไร|วิธีใช้|\bhelp\b|what can you|how do i use|how does this work/i,
    pose: "happy",
    suggest: true,
    reply: {
      th: "ถามเรื่องยาหรือวัคซีนที่มีในเว็บนี้ได้เลย เช่น\n• ยานี้มีผลข้างเคียงอะไร\n• กินยา 2 ตัวนี้พร้อมกันได้ไหม\n• วัคซีนนี้ต้องฉีดกี่เข็ม ใครไม่ควรฉีด\nพิมพ์ชื่อยา ชื่อการค้า หรือชื่อเล่นก็ได้ เช่น \"พารา\" หรือ \"Augmentin\" ลองกดตัวอย่างด้านล่างดูก็ได้",
      en: "Ask about any medicine or vaccine on this site, for example:\n• What are its side effects?\n• Can I take these two together?\n• How many doses does this vaccine need, and who shouldn't get it?\nGeneric names, brand names and nicknames all work, like \"paracetamol\" or \"Augmentin\". Try one of the examples below."
    }
  },
  {
    id: "howareyou",
    re: /สบายดีไหม|สบายดีมั้ย|เป็นไงบ้าง|เป็นยังไงบ้าง|how are you|how's it going/i,
    pose: "happy",
    suggest: true,
    reply: {
      th: "สบายดีมาก พร้อมช่วยเสมอเลย วันนี้อยากรู้เรื่องยาหรือวัคซีนตัวไหน",
      en: "I'm great and ready to help! Which medicine or vaccine would you like to know about today?"
    }
  },
  {
    id: "hello",
    re: /สวัสดี|หวัดดี|ดีจ้า|ดีครับ|ดีค่ะ|^ดี+$|\bhello\b|\bhi+\b|\bhey\b|good (morning|afternoon|evening)/i,
    pose: "wave",
    suggest: true,
    reply: {
      th: "สวัสดี ฉันคือ Panta AI ยินดีที่ได้รู้จักนะ อยากรู้เรื่องยาหรือวัคซีนตัวไหน พิมพ์ถามได้เลย",
      en: "Hi there, I'm Panta AI, nice to meet you! Which medicine or vaccine would you like to know about?"
    }
  }
];

// Long messages are real questions, not small talk.
const MAX_SMALL_TALK = 60;

export function smallTalk(question, lang) {
  const q = String(question || "").trim();
  if (!q || [...q].length > MAX_SMALL_TALK) return null;
  const hit = INTENTS.find((i) => i.re.test(q));
  if (!hit) return null;
  return { intent: hit.id, text: hit.reply[lang] || hit.reply.th, pose: hit.pose, suggest: !!hit.suggest };
}
