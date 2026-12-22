รูปภาพยา — วางไฟล์รูปที่นี่ แล้วอ้างอิงใน data/drugs.json ผ่านฟิลด์:
  "photo":     "images/<ชื่อไฟล์>"   ← รูปเม็ดยา/บรรจุภัณฑ์
  "structure": "images/<ชื่อไฟล์>"   ← โครงสร้างทางเคมี

ที่ต้องมีตอนนี้:
  images/paracetamol.jpg            ← รูปเม็ดยาสีขาวบนโต๊ะไม้
  images/paracetamol-structure.png  ← สูตรโครงสร้าง 4-acetamidophenol
  images/ibuprofen.jpg              ← รูปเม็ดยาสีชมพู
  images/ibuprofen-structure.png    ← สูตรโครงสร้าง ibuprofen
  images/mefenamic-acid.jpg         ← กล่อง+แผงยาสีน้ำตาล 500 mg
  images/mefenamic-acid-structure.png ← สูตรโครงสร้าง mefenamic acid
  images/diclofenac.jpg             ← กล่อง+แผงยาสีส้ม 100 mg
  images/diclofenac-structure.png   ← สูตรโครงสร้าง diclofenac
  images/celecoxib.jpg              ← กล่อง Celebrex + แผงแคปซูล 200 mg
  images/celecoxib-structure.png    ← สูตรโครงสร้าง celecoxib

ถ้ายังไม่มีไฟล์ หน้าเว็บจะซ่อนรูปที่โหลดไม่ได้ให้อัตโนมัติ (onerror)

วิธีที่ง่ายกว่า: อัปโหลดผ่านหน้า admin (admin.html → แก้ไขยา → ปุ่ม "อัปโหลด")
รองรับ JPG / PNG / WebP ขนาดไม่เกิน 2 MB — ระบบจะตั้งชื่อไฟล์สุ่มให้เอง

รูปจาก Wikimedia Commons (เพิ่ม 2026-12-22)
  ชื่อไฟล์ images/<id ยา>.jpg ย่อเหลือด้านยาวไม่เกิน 800 px
  ทุกรูปต้องมีฟิลด์ "photoCredit" ใน data/drugs.json:
    { "author": "...", "license": "CC BY-SA 4.0", "licenseUrl": "https://...", "source": "https://commons.wikimedia.org/wiki/File:..." }
  หน้ารายละเอียดจะแสดง "ภาพ: ผู้ถ่าย · สัญญาอนุญาต · Wikimedia Commons" ใต้รูปให้เอง
  (สัญญาอนุญาต CC BY / CC BY-SA ต้องให้เครดิตผู้ถ่ายเสมอ ห้ามลบเครดิตออก)
  ยังไม่มีรูป: dicloxacillin, ev71-vaccine
