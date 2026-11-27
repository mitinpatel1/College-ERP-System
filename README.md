# ABESIT ERP - AI-Powered Enterprise Resource Planning System

A modern, responsive, and full-stack ERP system built for business management, featuring modules for employee administration, attendance clocks, payroll generation, warehouse inventory tracking, billing invoices, purchase procurement, customer relationship management, and automated business insights.

## Project Architecture

- **Frontend**: React.js (Vite-powered SPA), Recharts for graphs, Lucide Icons, and Vanilla CSS with modern tokens and animations.
- **Backend**: Node.js & Express.js, JWT role-guard checks, and MongoDB (via Mongoose).
- **AI Engine**: `@google/generative-ai` integration with an intelligent local analytical strategist fallback.

---

## Getting Started

### 1. Installation
Run the following script at the root directory to install packages for both frontend and backend automatically:
```bash
npm run install-all
```

### 2. Development Execution
Configure the backend MongoDB connection in `backend/.env`:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/erp_system
```
For MongoDB Atlas, use your Atlas connection string instead. Start MongoDB before launching the app.

To keep the records from the existing SQLite database, import them once before starting the backend:
```bash
npm run migrate:sqlite --prefix backend
```
The import command only runs when the target MongoDB collections are empty. It preserves existing record IDs so current references continue to work. The local SQLite database is excluded from Git; keep your own backup and copy it to `backend/database.sqlite` before importing if you need to migrate those records.

Launch both backend and frontend servers concurrently:
```bash
npm run dev
```
* **Frontend client**: [http://localhost:5173](http://localhost:5173)
* **Backend API server**: [http://localhost:5050](http://localhost:5050)

---

## Security Credentials (Demo Users)

Quickly test the role-based dashboard states using the following preloaded credentials:

| Role | Username | Password | Access Level / Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | Full system control: adjust salaries, approve payroll, view financial graphs, manage catalogs. |
| **Manager** | `manager` | `manager123` | Operational access: view employees directory, check stock levels, record sales, review CRM. |
| **Employee** | `employee` | `employee123` | Personal access: check in/out daily clock, submit leave requests, view printable payslips. |

---

## Core Features & Modules

1. **Self-Registration & Linking**: Users can register login accounts, which automatically generate matching employee profile nodes.
2. **Interactive Time Clock**: Punch check-in and check-out to log attendance. The system computes exact work hours and marks late arrivals.
3. **Leave Workflow**: Employees submit date-range requests; Managers/Admins approve or deny them in real-time.
4. **Printable Pay Slips**: View salaries, allowances, and deductions in an elegant, printable format.
5. **Stock Tracking & Alerts**: Warehouse quantities automatically reduce upon sales invoice generation and increase upon receiving purchase orders. Generates alerts when stock falls below safety levels.
6. **CRM & Billing**: Create sales records, calculate tax/discounts, and print invoices.
7. **AI Strategist**: Feeds sales, purchases, and payroll data into the Gemini AI SDK to analyze margins, lateness rates, and stock alerts. Falls back automatically to a local rule-based strategist.
