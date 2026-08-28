# Nyx Panel - Cloudflare Worker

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
**database_id** را در `wrangler.toml` جایگزین کن و uncomment کن

### ۴. ساخت KV Namespace
```bash
wrangler kv:namespace create SESSIONS
```
**KV id** را در `wrangler.toml` جایگزین کن و uncomment کن

### ۵. اعمال Migration
```bash
wrangler d1 execute nyx-panel-db --file=./schema.sql
```

### ۶. تنظیم رمز عبور
```bash
wrangler secret put ADMIN_PASS
```

### ۷. استقرار (حتماً داخل پوشه nyx-worker باش)
```bash
cd nyx-worker
wrangler deploy
```

## نکته مهم
**حتماً دستور `wrangler deploy` را داخل پوشه `nyx-worker` اجرا کن**

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | ورود |
| GET | `/api/users` | لیست کاربران |
| POST | `/api/users` | ساخت کاربر |
| GET | `/api/inbounds` | لیست اینباندها |
| POST | `/api/inbounds` | ساخت اینباند |
| GET | `/api/nodes` | لیست نودها |
| POST | `/api/nodes` | ساخت نود |
| GET | `/api/sub/:uuid` | لینک اشتراک |
| GET | `/api/health` | وضعیت سرویس |
