# KickMate

เว็บแอปนัดเพื่อนทำกิจกรรมในวิทยาลัยเทคนิค พัฒนาด้วย Vue 3, Express.js, PostgreSQL และ Docker Compose

## เปิดด้วย Docker Desktop

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001/api/health
- PostgreSQL: localhost:5432

## Activities CRUD API

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/activities` | สร้างกิจกรรม |
| `GET` | `/api/activities` | อ่านกิจกรรมทั้งหมด |
| `GET` | `/api/activities/:id` | อ่านรายละเอียดกิจกรรม |
| `PUT` | `/api/activities/:id` | แก้ไขกิจกรรม |
| `DELETE` | `/api/activities/:id` | ลบกิจกรรม |
| `GET` | `/api/activities/:id/participants` | อ่านรายชื่อผู้เข้าร่วม |
| `POST` | `/api/activities/:id/participants` | เข้าร่วมกิจกรรม |
| `DELETE` | `/api/activities/:id/participants/me` | ยกเลิกการเข้าร่วมของผู้ใช้ปัจจุบัน |
| `GET` | `/api/activities/:id/membership` | อ่านสถานะการเข้าร่วมของผู้ใช้ปัจจุบัน |
| `GET` | `/api/my/activities` | กิจกรรมที่สร้างและกิจกรรมที่เข้าร่วม |
| `GET` | `/api/my/join-requests` | คำขอเข้าร่วมที่รอผู้สร้างอนุมัติ |
| `PATCH` | `/api/activities/:id/join-requests/:requestId` | อนุมัติหรือปฏิเสธคำขอ |
| `POST` | `/api/activities/:id/reports` | บันทึกรายงานกิจกรรม |
| `GET` | `/api/conversations` | อ่านรายการบทสนทนา |
| `GET` | `/api/activities/:id/messages` | อ่านข้อความของกิจกรรม |
| `POST` | `/api/activities/:id/messages` | ส่งข้อความและไฟล์แนบขนาดไม่เกิน 5 MB |
| `GET` | `/api/message-attachments/:id` | เปิดไฟล์แนบจากฐานข้อมูล |
| `GET` | `/api/notifications` | อ่านการแจ้งเตือนของผู้ใช้ |
| `PATCH` | `/api/notifications/:id/read` | อ่านการแจ้งเตือนหนึ่งรายการ |
| `POST` | `/api/notifications/read-all` | อ่านการแจ้งเตือนทั้งหมด |

Frontend ใช้ `VITE_API_URL` สำหรับกำหนด Backend URL โดย Docker Compose ตั้งค่าเป็น `http://localhost:3001` ไว้แล้ว เพื่อไม่ชนกับ service อื่นที่ใช้ port 3000

ข้อมูลกิจกรรม ผู้เข้าร่วม คำขออนุมัติ รายงาน ข้อความ ไฟล์แนบ และการแจ้งเตือนทั้งหมดจัดเก็บใน PostgreSQL ส่วนร่างฟอร์มกิจกรรมบันทึกอัตโนมัติใน Local Storage ของเบราว์เซอร์

## Authentication API (JWT)

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | สมัครสมาชิกและรับ JWT |
| `POST` | `/api/auth/login` | เข้าสู่ระบบด้วยอีเมลหรือรหัสนักศึกษา |
| `GET` | `/api/auth/me` | อ่านข้อมูลผู้ใช้จาก Bearer token |

การสร้าง แก้ไข ลบ เข้าร่วมกิจกรรม และใช้งานแชตต้องส่ง header `Authorization: Bearer <token>` ส่วน frontend จะจัดเก็บ token ใน `localStorage` และแนบไปกับ API request ให้อัตโนมัติ ใน production ควรกำหนด `JWT_SECRET` เป็น secret ที่ยาวและคาดเดาไม่ได้

การสมัครสมาชิกอนุญาตอีเมล `@gmail.com` และ `@loeitech.ac.th` รหัสผ่านต้องมี 8-72 ตัวอักษร มีตัวอักษรและตัวเลขอย่างน้อยอย่างละ 1 ตัว และไม่มีช่องว่าง

## เปิดเฉพาะ Frontend

```bash
cd frontend
npm install
npm run dev
```
