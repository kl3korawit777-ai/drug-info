// Screen questions that may be an emergency (overdose, self-harm) before
// anything is sent to the model. These get a fixed reply with hotlines.

const PATTERNS = [
  /เกินขนาด/, /ฆ่าตัวตาย/, /อยากตาย/, /ทำร้ายตัวเอง/, /กินยาตาย/, /ไม่อยากมีชีวิต/, /ไม่อยากอยู่แล้ว/,
  /(กิน|ทาน|กลืน)ยา?.{0,12}(ทั้งแผง|หมดแผง|ทั้งขวด|หมดขวด)/,
  /\boverdos/i, /\bsuicid/i, /kill (myself|himself|herself)/i, /self[- ]?harm/i, /hurt (myself|himself|herself)/i,
  /want to die/i, /end (my|his|her) life/i, /(swallowed|took|ate) (a |the )?(whole|entire) (bottle|pack|strip)/i
];

function manyTablets(q) {
  // "กินพาราไป 20 เม็ด", "took 12 pills" - but not "วันละ 2 เม็ด"
  const re = /(\d+)\s*(เม็ด|แคปซูล|pills?|tablets?|capsules?)/gi;
  let m;
  while ((m = re.exec(q))) {
    const n = Number(m[1]);
    const before = q.slice(Math.max(0, m.index - 6), m.index);
    if (n >= 10 || (n >= 5 && /ไป|took|swallowed|ate/i.test(before))) return true;
  }
  return false;
}

export function isEmergency(question) {
  const q = String(question || "");
  return PATTERNS.some((re) => re.test(q)) || manyTablets(q);
}

export const EMERGENCY_REPLY = {
  th:
    "ถ้ากินยาเกินขนาดหรือมีคนกำลังมีอาการผิดปกติ โทร 1669 (การแพทย์ฉุกเฉิน) ทันที หรือไปห้องฉุกเฉินที่ใกล้ที่สุด\n" +
    "• ปรึกษาเรื่องพิษจากยา: ศูนย์พิษวิทยารามาธิบดี โทร 1367 (24 ชั่วโมง)\n" +
    "• ถ้ากำลังรู้สึกไม่ไหวหรือคิดทำร้ายตัวเอง: สายด่วนสุขภาพจิต โทร 1323 (24 ชั่วโมง) คุณไม่ได้อยู่คนเดียว\n" +
    "Panta AI ตอบเรื่องนี้แทนแพทย์ไม่ได้ กรุณาติดต่อเบอร์ด้านบน",
  en:
    "If someone has taken too much of a medicine or feels unwell, call 1669 (Thai emergency medical services) now, or go to the nearest emergency room.\n" +
    "• Poisoning advice: Ramathibodi Poison Center, 1367 (24 hours)\n" +
    "• If you are struggling or thinking of hurting yourself: Mental health hotline 1323 (24 hours). You are not alone.\n" +
    "Panta AI can't stand in for a doctor here. Please contact the numbers above."
};
