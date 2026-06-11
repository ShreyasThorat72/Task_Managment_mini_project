# 📋 Full-Stack Task Management Web Application

A professional, full-stack Task Management application featuring JWT authorization, granular role-based permissions (User/Admin), instant dashboard indicators, multi-factor filters, and real-time state synchronization via WebSockets.

---

## ✨ Features Overview

- **🔐 Robust JWT Authentication**: Double-hashed password verification (`bcryptjs`), persistent JWT cookie-less state storage, and dynamic redirection.
- **🛡️ Role-Based Access Control (RBAC)**:
  - **Standard Users**: Manage (Create, View, Edit, Delete) exclusively their own tasks.
  - **Administrators**: Maintain full diagnostic clearance to view and manage *all* tasks across the entire system database.
- **📊 Interactive KPI Dashboard**: Staggered cards capturing:
  - Total registered tasks.
  - Completed count accompanied by custom high-contrast circular SVG progress rings.
  - Division metrics of active and pending tasks.
  - High-priority and overdue count triggers.
- **⚙️ Advanced Sorting & Querying**: Real-time searching, combined with precise filters (Priority level, status field) and multi-order sorting (Creation date, Target due date, Alphabetical title).
- **⚡ Real-Time WebSocket Synchronization**: Direct communication using HTML5 sockets to instantly push updates and warnings during concurrent browser operations without requiring manual refreshes.
- **🌗 Light & Dark Themes**: Persistent user theme matching saved cleanly inside standard `localStorage`.

---

## 💾 Database Schema

The system utilizes a clean database model structure. The schema is documented below.

### 👤 User Collection Schema
```javascript
{
  _id: ObjectId,            // Primary Key
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  passwordHash: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user"
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}
```

### 📝 Task Collection Schema
```javascript
{
  _id: ObjectId,            // Primary Key
  userId: {
    type: ObjectId,         // Reference to User collection
    ref: "User",
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ""
  },
  priority: {
    type: String,
    enum: ["low", "medium", "high"],
    default: "medium"
  },
  status: {
    type: String,
    enum: ["pending", "in_progress", "completed"],
    default: "pending"
  },
  dueDate: {
    type: String,           // YYYY-MM-DD Date format
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}
```

---

## 📡 REST API Endpoints

### 🔑 Authentication
*   `POST /api/auth/register` - Create user profile and return signed JWT token.
    *   **Payload**: `{ "email": "user@example.com", "password": "securePass", "role": "user" }`
*   `POST /api/auth/login` - Verify password hashes and issue session token.
    *   **Payload**: `{ "email": "user@example.com", "password": "securePass" }`
*   `GET /api/auth/me` - Gathers current user details (Header `Authorization: Bearer <token>`).

### 📋 Task Actions (Requires Token)
*   `GET /api/tasks` - Gather matching tasks listing with custom filters.
    *   **Query Params**: `search`, `status`, `priority`, `sortBy`, `sortOrder`, `page`, `limit`
*   `POST /api/tasks` - Create a task.
    *   **Payload**: `{ "title": "Specs Draft", "description": "Write specs docs", "priority": "high", "status": "pending", "dueDate": "2026-06-30" }`
*   `GET /api/tasks/:id` - Return full details for a single task.
*   `PUT /api/tasks/:id` - Update part of a task (Title, priority, status etc).
*   `DELETE /api/tasks/:id` - Permanently remove a task.
*   `GET /api/tasks/dashboard/stats` - Pull aggregated stats (Total, Overdue, high priority markers, progress percentage).

---

## 🚀 Sandbox Getting Started

All initial dependencies (`jsonwebtoken`, `bcryptjs`, `@types/jsonwebtoken`, `@types/bcryptjs`, `ws`, `@types/ws`, `react-router-dom`, `axios`) are completely prepackaged.

### Running Development Server
Launch the unified front-and-backend development runner using:
```bash
npm run dev
```
The server will boot actively on **Port 3000** with hot reload support!

---

## 🗺️ Live Deployment Guide

### Phase 1: MongoDB Atlas Database Set Up
1.  Register on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2.  Deploys a Free-tier database Cluster.
3.  Navigate to **Database Access** and create a database user credentials.
4.  Navigate to **Network Access** and configure Firewall IP Access to `0.0.0.0/0` (Allow Access from Anywhere).
5.  Click **Connect** on your Database Cluster, choose **Drivers / Node.js** and copy your formatted connection connection string:
    `mongodb+srv://<username>:<password>@cluster0.abcde.mongodb.net/task_manager?retryWrites=true&w=majority`

### Phase 2: Deploying Server backend on Render
1.  Sign in on [Render.com](https://render.com).
2.  Select **New Web Service** and authorize your GitHub code Repository.
3.  Specify Web service configurations:
    *   **Runtime**: Node
    *   **Build Command**: `vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs`
    *   **Start Command**: `node dist/server.cjs`
4.  Under **Environment Variables**, configure the secrets securely:
    *   `MONGO_URI` = `mongodb+srv://...` (Your MongoDB Atlas connection URI string)
    *   `JWT_SECRET` = `any_secure_cryptographic_random_string`
    *   `NODE_ENV` = `production`

### Phase 3: Deploying Frontend Client on Vercel
Render already serves the compiled static folder recursively. However, if you want dual-server separation with Frontend hosted on Vercel:
1.  Register on [Vercel](https://vercel.com).
2.  Deploy New Project -> Import GitHub Repository.
3.  Set **Framework Preset** as **Vite**.
4.  Configure Environment Variable setting `VITE_API_URL` to point to your live Render back-end URL `https://your-service-name.onrender.com`.
5.  Launch Build and deploy! Ensure CORS settings on Render authorize Vercel origins.
