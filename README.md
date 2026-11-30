# NTAX

NTAX is a Nigerian tax intelligence and compliance platform.

## Repository layout

- `frontend/` — React + TypeScript/Vite browser application, static presentation pages, and Vercel serverless endpoints.
- `backend/` — Django REST API, transaction classification, tax rule graph, obligation calculations, notification logic, and Mono adapter.
- `supabase_schema.sql` — Supabase tables, row-level security policies, and signup trigger.

The frontend and backend are kept in one repository so the complete application can be reviewed and deployed from the same codebase.

## Local development

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

### Backend

```powershell
cd backend
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Environment values belong in local `.env` files and must not be committed. Use the architecture guide and `backend/.env.example` for the required variable names.

## Documentation

See `NTAX_CODEBASE_GUIDE.md` in the delivery copy for a junior-friendly explanation of the folders, runtime flows, APIs, tax engines, and cleanup boundaries.
