# KickMate

เว็บแอปนัดเพื่อนทำกิจกรรมในวิทยาลัยเทคนิค พัฒนาด้วย Vue 3, Express.js, PostgreSQL และ Docker Compose

## เปิดด้วย Docker Desktop

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3000/api/health
- PostgreSQL: localhost:5432

## Activities CRUD API

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/activities` | สร้างกิจกรรม |
| `GET` | `/api/activities` | อ่านกิจกรรมทั้งหมด |
| `GET` | `/api/activities/:id` | อ่านรายละเอียดกิจกรรม |
| `PUT` | `/api/activities/:id` | แก้ไขกิจกรรม |
| `DELETE` | `/api/activities/:id` | ลบกิจกรรม |

Frontend ใช้ `VITE_API_URL` สำหรับกำหนด Backend URL โดย Docker Compose ตั้งค่าเป็น `http://localhost:3000` ไว้แล้ว

## เปิดเฉพาะ Frontend

```bash
cd frontend
npm install
npm run dev
```
