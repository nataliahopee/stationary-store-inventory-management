# 🛍️ Inventory Management System - Stationery Store

This project is a web-based inventory management application designed for a stationery store. It helps manage product stock, record incoming and outgoing transactions, handle user roles, and generate reports. The system is built with Laravel (backend) and React.js (frontend), using Tailwind CSS for the UI.

---

## 🚀 Tech Stack

| Layer    | Technology      |
| -------- | --------------- |
| Backend  | Laravel 11      |
| Frontend | React.js + Vite |
| UI       | Tailwind CSS    |
| Database | MySQL           |
| Auth     | Laravel Sanctum |

---

## ✨ Features

-   🔐 **User Authentication & Role Management** (Admin, Manager, Staff)
-   📦 **Item Management** — Add, edit, delete, and track items
-   ➕ **Incoming Transactions** — Record stock additions + export reports
-   ➖ **Outgoing Transactions** — Record stock usage/sales + export reports
-   👥 **User Management** — Manage user accounts and permissions
-   📄 **Report Export** to Excel
-   📝 **Activity Logging** — Tracks all important user actions (CRUD, login, etc.)

---

## 📸 Preview

| ![Log In Page](public/assets/login-page.png)                           | ![Dashboard Page](public/assets/dashboard-admin.png)                  |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------- |
| ![Items Management Page](public/assets/items-management-page.png)      | ![Incoming Transactions Page](public/assets/in-transactions-page.png) |
| ![Outgoing Transactions Page](public/assets/out-transactions-page.png) | ![Users Management Page](public/assets/users-management-page.png)     |
| ![Setting Page](public/assets/my-settings-page.png)                    | ![Activity Log Page](public/assets/activity-log-page.png)             |

---

## 🧩 Requirements

-   PHP >= 8.2
-   Composer
-   Node.js >= 18
-   MySQL / MariaDB
-   Git

---

## ⚙️ Installation & Setup

```bash
# Clone the repository
git clone https://github.com/nataliahopee/stationary-store-inventory-management.git
cd stationary-store-inventory-management

# Install backend dependencies
composer install

# Install frontend dependencies
npm install

# Copy the environment file
cp .env.example .env

# Generate the application key
php artisan key:generate

# Configure .env and create your database, then run:
php artisan migrate --seed

# Start backend server
php artisan serve

# Start frontend development server
npm run dev
```
