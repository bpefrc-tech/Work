# BPE Work Permit

โปรเจกต์ Work Permit ใหม่ แยกจาก Repository `bpefrc-tech/peremit`

## Source
- เว็บไซต์อยู่ในโฟลเดอร์ `work-permit-new/`
- เปิด `work-permit-new/index.html` เพื่อเข้า Portal
- หน้า Permit ใช้ localStorage ในเบราว์เซอร์เท่านั้น ยังไม่เชื่อมฐานข้อมูลหรือ Production

## Saved Permits
- จัดกลุ่มรายเดือนด้วยวันที่เริ่มปฏิบัติงาน หัวข้อแสดงช่วงวันที่ เช่น `15-31/12/2569`
- คอลัมน์: Work Order, WP Approval, Permit Req. No., ประเภทงาน, อุปกรณ์ที่ใช้, วันที่เริ่ม–สิ้นสุด, เวลาเริ่ม–สิ้นสุด, สถานะ
- WP Approval ต้องครบ 13 ตัวอักษรก่อนยืนยัน และล็อกหลังยืนยัน
- สถานะมีเพียง `รออนุมัติ` สีเหลือง และ `อนุมัติ` สีเขียว ไม่มี Cancel
