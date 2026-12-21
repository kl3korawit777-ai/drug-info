# Pharrex (drug-info)

เว็บข้อมูลยา 2 ภาษา (ไทย/อังกฤษ) — Express + `node:sqlite` แบบ hybrid: ฐานข้อมูลเป็นแหล่งจริง → `POST /api/admin/export` สร้าง `data/*.json` ให้ frontend vanilla JS อ่านตรง ๆ

- ข้อมูลเนื้อหายาทุกอย่างต้องเขียนลง **ทั้ง** `data/drugs.json` และ `data/app.db` (`content_json` / `efficacy_json` / `safety_json` / `interactions_*`) และ `server/serialize.js` ต้อง emit ฟิลด์นั้นด้วย ไม่งั้น Export จะเขียนทับ
- `node:sqlite` ไม่มี `db.transaction()` ใช้ `BEGIN` / `COMMIT` / `ROLLBACK`
- `data/app.db` และ `.env` ไม่อยู่ใน git
- กติกาข้อมูลอยู่ที่ `server/schema.js` (zod) ที่เดียว ทั้งหน้า Admin และ `npm run validate` ใช้ชุดเดียวกัน แก้ schema แล้วรัน `npm run build:schema` เพื่ออัปเดต `schema/*.schema.json`
- ฟิลด์ที่ไม่มีคอลัมน์ของตัวเองเก็บใน `content_json` ทั้งก้อน (ผ่าน `drugApiToColumns` / `rowToDrugJSON` ใน `server/drug-model.js`) ไม่ต้องแก้ serialize.js ทีละฟิลด์อีก
- ยาทุกตัวต้องมี `status` (`draft`/`reviewed`) ถ้า `reviewed` ต้องมี `reviewedAt` และ `source` ห้ามเป็น Google Docs
- หลังแก้ข้อมูลยา: `npm run export` (เขียน drugs.json + search-index.json) แล้ว `npm run validate`
- GitHub Actions (`.github/workflows/pages.yml`) รัน validate ก่อน deploy ถ้าไม่ผ่านจะไม่ deploy

## Project Hub

โปรเจกต์นี้ชื่อ "Drug" ถูกบันทึกไว้ใน Project Hub (https://kl3korawit777-ai.github.io/project-hub/) ให้อัปเดตความคืบหน้าผ่านสคริปต์:

- สคริปต์: `C:\Users\kl3ko\.project-hub\hub_agent.py` (Python 3.8+ ไม่ต้องติดตั้งไลบรารี)
- ตั้งค่าอยู่ใน `.hub.env` ที่ root ของ repo (`HUB_URL`, `HUB_KEY`, `HUB_TOKEN`) — ไฟล์นี้ gitignore แล้ว เจ้าของวางค่าเอง **ห้ามขอ token ในแชท ห้ามพิมพ์ token ออกมาในแชท ใน log หรือในไฟล์อื่น**
- รันจากใน repo นี้เสมอ เพื่อให้หา `.hub.env` เจอ: `python C:\Users\kl3ko\.project-hub\hub_agent.py <คำสั่ง>`

คำสั่ง (ต่อท้ายด้วย `--json` ถ้าต้องการผลดิบ)

- `status` ดูข้อมูล ขั้นตอน (มีเลขลำดับ) และอัปเดตล่าสุด
- `log "ข้อความ" [--version vX.Y]` บันทึกความคืบหน้า 1 รายการ
- `done <เลขลำดับ|คำในชื่อ>` / `undone ...` ติ๊ก / ยกเลิกติ๊กขั้นตอน
- `add-milestone "ชื่อ" [--due YYYY-MM-DD]`
- `set key=value ...` แก้ได้เฉพาะ `status tagline tags start_date end_date web_url github_url folder_path`

กติกาการอัปเดต

- ก่อนเริ่มงานใหญ่ ให้รัน `status` เพื่อดูว่าขั้นตอนไหนเหลืออยู่
- เมื่อทำงานเสร็จเป็นชิ้น (ฟีเจอร์ใช้ได้ แก้บั๊กสำคัญ หรือ deploy) ให้ `log` 1 รายการ
  - ไม่ต้อง log ทุก commit วันหนึ่งไม่ควรเกิน 2–3 รายการ (ระบบจำกัด 20 รายการ/ชั่วโมง)
  - เขียนภาษาไทย ในมุมของผลลัพธ์ เช่น "เพิ่มข้อมูลประสิทธิภาพของไดโคลฟีแนคแล้ว" ไม่ใช่ "แก้ไฟล์ drugs.json"
  - ใส่ `--version` เฉพาะตอนออกเวอร์ชันจริง
- ติ๊ก `done` ก็ต่อเมื่อขั้นตอนนั้นใช้งานได้จริงและทดสอบแล้ว ถ้าไม่แน่ใจให้ถามเจ้าของก่อน
- ถ้างานที่ทำไม่ตรงกับขั้นตอนที่มีอยู่ ให้เสนอ `add-milestone` แล้วรอเจ้าของตอบก่อนเพิ่ม
- `set web_url` / `github_url` ได้เมื่อ deploy หรือสร้าง repo ใหม่ (ตอนนี้: เว็บ https://kl3korawit777-ai.github.io/drug-info/ , repo https://github.com/kl3korawit777-ai/drug-info) ส่วน `status` และวันที่ต้องถามเจ้าของก่อนเปลี่ยน
- ลบอะไรไม่ได้ เปลี่ยนชื่อโปรเจกต์ไม่ได้ และแตะโปรเจกต์อื่นไม่ได้ (token ผูกกับโปรเจกต์นี้โปรเจกต์เดียว) อย่าพยายามหลบข้อจำกัดนี้
- ห้ามขอหรือใช้ service_role key หรือ token ของโปรเจกต์อื่น
- ถ้าคำสั่งผิดพลาด (ข้อความขึ้นต้นด้วยรหัส เช่น `invalid_token:` `rate_limited:`) ให้แจ้งเจ้าของแล้วทำงานหลักต่อ ห้ามลองซ้ำวนไปเรื่อย ๆ
