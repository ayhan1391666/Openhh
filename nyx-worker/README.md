# Nyx Panel - Cloudflare Worker Edition

نسخه Worker پنل نیکس برای Cloudflare Workers + D1 + KV

## راه‌اندازی

### ۱. نصب Wrangler
```bash
npm install -g wrangler
```

### ۲. ورود به Cloudflare
```bash
wrangler login
```

### ۳. ساخت D1 Database
```bash
cd nyx-worker
wrangler d1 create nyx-panel-db
```
**database_id** را در `wrangler.toml` جایگزین کن

### ۴. ساخت KV Namespace
```bash
wrangler kv:namespace create SESSIONS
```
**KV id** را در `wrangler.toml` جایگزین کن

### ۵. اعمال Migration
```bash
wrangler d1 execute nyx-panel-db --file=./schema.sql
```

### ۶. تنظیم رمز عبور
```bash
wrangler secret put ADMIN_PASS
```

### ۷. استقرار
```bash
wrangler deploy
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | ورود |
| GET | `/api/auth/me` | اطلاعات کاربر |
| POST | `/api/auth/logout` | خروج |
| GET | `/api/users` | لیست کاربران |
| POST | `/api/users` | ساخت کاربر |
| GET | `/api/users/:id` | جزئیات کاربر |
| PUT | `/api/users/:id` | آپدیت کاربر |
| DELETE | `/api/users/:id` | حذف کاربر |
| GET | `/api/inbounds` | لیست اینباندها |
| POST | `/api/inbounds` | ساخت اینباند |
| GET | `/api/inbounds/:id` | جزئیات اینباند |
| PUT | `/api/inbounds/:id` | آپدیت اینباند |
| DELETE | `/api/inbounds/:id` | حذف اینباند |
| GET | `/api/nodes` | لیست نودها |
| POST | `/api/nodes` | ساخت نود |
| GET | `/api/nodes/:id` | جزئیات نود |
| PUT | `/api/nodes/:id` | آپدیت نود |
| DELETE | `/api/nodes/:id` | حذف نود |
| GET | `/api/sub/:uuid` | لینک اشتراک |
| GET | `/api/subinfo/:uuid` | اطلاعات اشتراک |
| GET | `/api/health` | وضعیت سرویس |
| GET | `/api/dashboard/stats` | آمار داشبورد |
| GET | `/api/settings` | تنظیمات |
| PUT | `/api/settings/:key` | آپدیت تنظیمات |

## محدودیت‌ها

| قابلیت | نسخه لوکال | نسخه Worker |
|--------|-----------|-------------|
| Xray-core | ✅ | ❌ نیاز به سرور جداگانه |
| SQLite | ✅ | ❌ (استفاده از D1) |
| Telegram Bot | ✅ | ⚠️ محدود |

## لایسنس

MIT License - Cynet Security Team
