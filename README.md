# Work Permit Portal — Starter Package

ชุดไฟล์เว็บไซต์เริ่มต้นสำหรับโครงการใหม่ แยกจากระบบเดิม `bpefrc-tech/peremit`

## วิธีใช้งาน
1. แตกไฟล์ ZIP
2. เปิด `index.html` ด้วยเว็บเบราว์เซอร์เพื่อดูหน้า Portal
3. กดเมนู Work Permit เพื่อเปิด `work-permit.html`

## โครงสร้าง
- `index.html` — หน้า Portal
- `work-permit.html` — หน้ารายการ Work Order และ Permit
- `css/styles.css` — รูปแบบและ responsive layout
- `js/portal.js` — พฤติกรรมเมนู Portal
- `js/work-permit.js` — ตัวอย่างฟอร์มและการแสดง Permit

## ข้อจำกัดของชุดเริ่มต้น
- ยังไม่เชื่อมฐานข้อมูล, authentication, API หรือ Excel import
- ข้อมูล Permit เป็นข้อมูลชั่วคราวในหน่วยความจำ เมื่อ reload หน้าเว็บข้อมูลจะหาย
- ตาราง Work Order ยังรอเชื่อมแหล่งข้อมูลจริง
- เมนูข้อมูล/รายงานและตั้งค่าระบบเป็น placeholder
- ภาพพื้นหลังและ Google Fonts โหลดจากอินเทอร์เน็ต

## ขั้นตอนพัฒนาต่อ
สร้างฐานข้อมูลใหม่แยกจาก Production, กำหนดสิทธิ์ผู้ใช้, เชื่อม Work Order, ทำระบบนำเข้า Excel พร้อม preview/ตรวจซ้ำ และทดสอบ CRUD ก่อน deploy จริง

**คำเตือน:** ห้ามนำ credentials หรือ service-role key ไปใส่ในไฟล์ JavaScript ฝั่ง browser


## การแบ่งกลุ่มและนำเข้าข้อมูล
- หน้า Portal แยกเมนู IBL และ BLE และเปิดหน้าระบบพร้อมเลือกกลุ่มให้อัตโนมัติ
- หน้า Work Permit มีปุ่ม **นำเข้า / อัปเดต Excel** รองรับ `.xlsx`, `.xls` และ `.csv`
- ไฟล์นำเข้าต้องมีหัวคอลัมน์ `Work Order` และ `Description`; รองรับ `Type` และ `Group` เพิ่มเติม
- ถ้าไม่ระบุ Group ระบบจะนำเข้าตามกลุ่มที่เลือกอยู่ (IBL หรือ BLE)
- ระบบอัปเดตแถวเดิมโดยเทียบ Work Order ภายในกลุ่มเดียวกัน

**ข้อจำกัดสำคัญ:** ข้อมูลที่นำเข้าจะอยู่ในหน่วยความจำของเบราว์เซอร์เท่านั้น และหายเมื่อปิดหรือรีเฟรชหน้าเว็บ ยังไม่ได้บันทึกลงฐานข้อมูลถาวร ต้องเชื่อมฐานข้อมูลใหม่ก่อนใช้งานจริง

## รูปแบบ Permit ที่บันทึกแล้ว (อัปเดต 24/12/2569)
- จัดกลุ่มรายการตามเดือนโดยอ้างอิงวันที่เริ่มปฏิบัติงาน และแสดงช่วงวันแรกที่มีรายการถึงวันสุดท้ายของเดือน เช่น `15-31/12/2569`
- ตารางแสดง Work Order, WP Approval, Permit Req. No., ประเภทงาน, อุปกรณ์ที่ใช้, วันที่เริ่ม–สิ้นสุด, เวลาเริ่ม–สิ้นสุด และสถานะ
- Permit Req. No. สร้างให้อัตโนมัติเมื่อบันทึก
- WP Approval ต้องครบ 13 ตัวอักษรก่อนยืนยัน และล็อกหลังยืนยัน
- สถานะมีเพียง `รออนุมัติ` (สีเหลือง) และ `อนุมัติ` (สีเขียว) ไม่มี Cancel
- แบบฟอร์มสร้าง Permit เก็บเฉพาะ Work Order, Description, ประเภทงาน, อุปกรณ์, PIC BPE-, วันที่/เวลาเริ่ม–สิ้นสุด และหมายเหตุ

ข้อจำกัด: เวอร์ชันนี้ยังเป็นตัวอย่างฝั่งเบราว์เซอร์ ข้อมูล Work Order และ Permit ยังไม่เชื่อมฐานข้อมูลและไม่ได้ส่งข้อมูลไป Production


## WP Approval and live document attachments

- The live application is deployed from the main branch to GitHub Pages.
- The Work Permit API stores requests and work orders in the project's private schema; wp_sync_events broadcasts cross-device changes.
- wp-approval.html reads the 463 APPR rows imported from workbook 1798163445374.xlsx (sheet List of Work Permit) and groups them by Target Start.
- WP Approval documents are stored in a private Supabase Storage bucket. PDF, Word, and Excel files up to 25 MB are supported.
- Multiple different filenames may be attached to one Permit Req. No.; uploading the same filename replaces that file's current version. Realtime metadata updates refresh the list on other devices.
- Apply supabase/migrations/20261225090000_wp_approval_realtime.sql to a fresh copy of the existing BPE Work database before deploying the site. The migration assumes the existing private bpe_work_orders and bpe_work_permits tables.
- The app intentionally has no user login. Therefore, desktop/mobile presentation is not a secure identity boundary; use only in a trusted internal environment until role-based authentication is approved.
