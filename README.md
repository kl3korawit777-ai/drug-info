# เว็บไซต์ข้อมูลยา (Drug Information Website)

เว็บไซต์ static สองภาษา (ไทย/อังกฤษ) สำหรับให้ข้อมูลยา — ค้นหา ดูรายละเอียด และแบ่งหมวดหมู่
ไม่ต้องติดตั้งอะไร ไม่มี build step ใช้ HTML + CSS + JavaScript ล้วน

## โครงสร้างไฟล์
```
Drug/
├── index.html          # หน้าแรก (landing วิชาการ + พื้นหลังเคลื่อนไหว) → ปุ่มเข้า home.html
├── home.html           # หน้าหลัก (ค้นหา + หมวดหมู่ + รายการยา)
├── drug.html           # หน้ารายละเอียดยา
├── login.html · admin.html   # เข้าสู่ระบบ / จัดการข้อมูล (backend)
├── css/styles.css      # สไตล์ทั้งหมด (ธีม Pharrex: navy #1b3f8f + teal #17a2c6)
├── logo/               # pharrex-icon / -wordmark / -lockup / favicon.png
├── js/
│   ├── i18n.js         # ข้อความ UI 2 ภาษา + สลับภาษา
│   ├── app.js          # ตรรกะหน้าหลัก
│   └── detail.js       # ตรรกะหน้ารายละเอียด
└── data/
    ├── drugs.json      # ★ ข้อมูลยา (แก้ไฟล์นี้เพื่อเพิ่ม/แก้ยา)
    └── categories.json # ★ หมวดหมู่ยา
```

## วิธีรัน (สำคัญ)
ต้องเปิดผ่าน local server เพราะเบราว์เซอร์ไม่ยอมให้ `fetch()` ไฟล์ JSON เมื่อเปิดไฟล์ตรง ๆ (`file://`)

**ทางเลือกที่ 1 — Python** (มักมีติดเครื่องอยู่แล้ว)
```bash
cd Drug
python -m http.server 8000
```
แล้วเปิดเบราว์เซอร์ไปที่ http://localhost:8000

**ทางเลือกที่ 2 — Node.js (เซิร์ฟเวอร์ static ล้วน)**
```bash
cd Drug
node server.js          # หรือระบุพอร์ตเอง: node server.js 3000
```
แล้วเปิดเบราว์เซอร์ไปที่ http://localhost:8000

**ทางเลือกที่ 3 — Backend เต็ม (Express + SQLite)** — จำเป็นสำหรับหน้า admin/บัญชีผู้ใช้
```bash
cd Drug
npm install
cp .env.example .env   # แล้วแก้ ADMIN_EMAIL / ADMIN_PASSWORD / SESSION_SECRET
npm run seed           # import data/*.json เข้า SQLite (data/app.db) — ครั้งแรกครั้งเดียว
npm run seed:admin     # สร้างบัญชี admin จาก .env
npm start              # เปิด http://localhost:8000 (เสิร์ฟทั้ง frontend + /api)
npm run export         # publish: เขียน data/*.json ใหม่จาก DB (public frontend อ่านไฟล์นี้)
```
ตรวจสถานะ: http://localhost:8000/api/health · เข้าสู่ระบบ: http://localhost:8000/login.html

หน้าจัดการข้อมูล (editor+): http://localhost:8000/admin.html — เพิ่ม/แก้/ลบยา+หมวด แล้วกด “เผยแพร่”

Auth API: `POST /api/auth/register` (member) · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`

เข้าสู่ระบบด้วย Google (สมาชิกทั่วไปเท่านั้น): `GET /api/auth/google-config` · `POST /api/auth/google` ตั้ง `GOOGLE_CLIENT_ID` ใน `.env` แล้วปุ่มจะขึ้นในหน้า login เอง บัญชี admin ต้องเข้าด้วยรหัสผ่านเสมอ
Account API (member+): `GET /api/account/favorites` · `PUT|DELETE /api/account/favorites/:id` · `GET|PUT /api/account/notes/:id`
Admin API (editor+): `GET|POST /api/admin/drugs` · `GET|PUT|DELETE /api/admin/drugs/:id` · `.../categories` · `POST /api/admin/export` · `POST /api/admin/uploads` (รูป JPG/PNG/WebP ≤ 2 MB)

สมาชิกที่ล็อกอิน: กดดาว ☆ บนการ์ด/หน้ารายละเอียดเพื่อบันทึกยา · ชิป “★ ที่บันทึกไว้” กรองเฉพาะที่บันทึก · เขียนโน้ตส่วนตัวต่อยาได้ (เห็นเฉพาะตัวเอง, autosave)
session เก็บใน cookie `sid` (httpOnly) · รหัสผ่าน hash ด้วย scrypt · `POST /api/admin/export` ต้อง role `editor` ขึ้นไป

### ความปลอดภัย (backend)
- `helmet` + Content-Security-Policy (อนุญาต script จาก cdnjs, รูปจาก Unsplash เท่านั้น)
- CSRF double-submit: cookie `csrf` + header `x-csrf-token` ทุก request ที่เปลี่ยนข้อมูล ( [js/csrf.js](js/csrf.js) ใส่ให้อัตโนมัติ)
- rate limit: `/api` 300/นาที, `/api/auth` 30/15นาที, login 5/15นาที ต่อ IP
- cookie ทั้งหมด `Secure` เมื่อ `NODE_ENV=production` · error handler ไม่คืน stack trace
- สำรอง DB: `npm run backup` → `backups/app-<เวลา>.db` (เก็บ 14 ชุดล่าสุด) ตั้ง cron/Task Scheduler รายวัน

### Deploy ขึ้นโฮสต์
รองรับ container เดียว + volume ถาวร (SQLite ไม่เข้ากับ serverless)
```bash
# ตั้ง env: NODE_ENV=production, SESSION_SECRET=<สุ่มยาว>, ADMIN_EMAIL, ADMIN_PASSWORD, PORT
# mount volume: /app/data (จำเป็น) และ /app/images (ถ้าอยากให้รูปที่อัปโหลดอยู่ถาวร)
docker build -t drug-info .
docker run -p 8000:8000 --env-file .env -v drug-data:/app/data -v drug-img:/app/images drug-info
```
- **Render / Railway / Fly.io:** ใช้ [Dockerfile](Dockerfile) ที่ให้มา + เพิ่ม persistent disk mount ที่ `/app/data`
- ครั้งแรกบนโฮสต์: `npm run seed && npm run seed:admin` (หรือ exec เข้า container)
- Fly: `fly volumes create drug_data --size 1` แล้ว mount ที่ `/app/data` ใน `fly.toml`

**ทางเลือกที่ 3 — VS Code**
ติดตั้งส่วนขยาย "Live Server" แล้วคลิกขวาที่ `index.html` → "Open with Live Server"

## วิธีเพิ่ม/แก้ข้อมูลยา
แก้ไฟล์ `data/drugs.json` แต่ละยาเป็น object หนึ่งตัวในรูปแบบนี้ (ข้อความทุกช่องมีทั้ง `th` และ `en`):
```json
{
  "id": "paracetamol",
  "name": { "th": "พาราเซตามอล", "en": "Paracetamol" },
  "category": "analgesic",
  "indications": { "th": "...", "en": "..." },
  "dosage":      { "th": "...", "en": "..." },
  "sideEffects": { "th": "...", "en": "..." },
  "warnings":    { "th": "...", "en": "..." }
}
```
- `id` ต้องไม่ซ้ำกับยาตัวอื่น (ใช้ตัวอักษร a-z และ `-` เพื่อความปลอดภัย)
- `category` ต้องตรงกับ `id` ของหมวดใน `data/categories.json`

เพิ่มหมวดหมู่ใหม่ได้ที่ `data/categories.json`:
```json
{ "id": "antibiotic", "name": { "th": "ยาปฏิชีวนะ", "en": "Antibiotics" } }
```

## วิธีเผยแพร่ (Deploy) ฟรี
- **Netlify:** ลากโฟลเดอร์ `Drug` ทั้งโฟลเดอร์ไปวางที่ https://app.netlify.com/drop
- **GitHub Pages:** push ขึ้น repo แล้วเปิด Settings → Pages → เลือก branch `main` / โฟลเดอร์ root

## หมายเหตุ
ข้อมูลในเว็บนี้เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำทางการแพทย์ ควรปรึกษาแพทย์หรือเภสัชกรก่อนใช้ยาเสมอ
