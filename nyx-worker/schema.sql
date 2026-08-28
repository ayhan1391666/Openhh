CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    uuid TEXT UNIQUE NOT NULL,
    email TEXT,
    inbound_ids TEXT,
    data_limit_gb REAL DEFAULT 0,
    used_data_bytes INTEGER DEFAULT 0,
    expire_date TEXT,
    status TEXT DEFAULT 'ACTIVE',
    max_devices INTEGER DEFAULT 2,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS nodes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT DEFAULT 'KHAREJ',
    ip TEXT NOT NULL,
    api_port INTEGER DEFAULT 10085,
    status TEXT DEFAULT 'ONLINE',
    is_master INTEGER DEFAULT 0,
    tunnel_type TEXT DEFAULT 'NONE',
    tunnel_port INTEGER,
    tunnel_secret TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inbounds (
    id TEXT PRIMARY KEY,
    uuid TEXT UNIQUE NOT NULL,
    remark TEXT NOT NULL,
    protocol TEXT DEFAULT 'vless',
    port INTEGER NOT NULL,
    network TEXT DEFAULT 'tcp',
    security TEXT DEFAULT 'reality',
    sni TEXT DEFAULT 'yahoo.com',
    private_key TEXT,
    public_key TEXT,
    short_id TEXT,
    enable_fragment INTEGER DEFAULT 1,
    fragment_length TEXT DEFAULT '100-200',
    fragment_interval TEXT DEFAULT '10-20',
    custom_domain TEXT,
    data_limit_gb REAL DEFAULT 0,
    used_data_bytes INTEGER DEFAULT 0,
    expire_date TEXT,
    max_devices INTEGER DEFAULT 2,
    enabled INTEGER DEFAULT 1,
    ss_password TEXT,
    ss_cipher TEXT DEFAULT 'chacha20-ietf-poly1305',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

INSERT OR IGNORE INTO system_settings (key, value) VALUES ('PANEL_VERSION', '2.4.4-worker');
INSERT OR IGNORE INTO system_settings (key, value) VALUES ('CUSTOM_DOMAIN', '');
