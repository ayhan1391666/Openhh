import { Hono } from 'hono';
import { cors } from 'hono/cors';

interface Env {
  DB: D1Database;
  SESSIONS: KVNamespace;
  ADMIN_USER: string;
  ADMIN_PASS: string;
}

const app = Hono<{ Bindings: Env }>();

app.use('/api/*', cors());

// Auth middleware
const authMiddleware = async (c: any, next: any) => {
  const path = c.req.path;
  const publicPaths = ['/api/health', '/api/auth/login', '/api/sni/test'];
  if (publicPaths.some(p => path.startsWith(p))) return next();
  if (path.startsWith('/api/sub/') || path.startsWith('/api/subinfo/')) return next();

  const authHeader = c.req.header('Authorization');
  const token = authHeader?.split(' ')[1];
  if (!token) return c.json({ error: 'Unauthorized' }, 401);

  const session = await c.env.SESSIONS.get(`session:${token}`);
  if (!session) return c.json({ error: 'Invalid token' }, 401);

  c.set('user', JSON.parse(session));
  return next();
};

app.use('/api/*', authMiddleware);

// Health
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', version: '2.4.4-worker', timestamp: new Date().toISOString() });
});

// Auth
app.post('/api/auth/login', async (c) => {
  const { username, password } = await c.req.json();
  if (username === c.env.ADMIN_USER && password === c.env.ADMIN_PASS) {
    const token = crypto.randomUUID();
    await c.env.SESSIONS.put(`session:${token}`, JSON.stringify({ username }), { expirationTtl: 86400 });
    return c.json({ success: true, token, username });
  }
  return c.json({ error: 'Invalid credentials' }, 401);
});

app.get('/api/auth/me', async (c) => {
  const authHeader = c.req.header('Authorization');
  const token = authHeader?.split(' ')[1];
  const session = await c.env.SESSIONS.get(`session:${token}`);
  if (session) {
    const user = JSON.parse(session);
    return c.json({ authenticated: true, username: user.username });
  }
  return c.json({ authenticated: false }, 401);
});

app.post('/api/auth/logout', async (c) => {
  const authHeader = c.req.header('Authorization');
  const token = authHeader?.split(' ')[1];
  if (token) await c.env.SESSIONS.delete(`session:${token}`);
  return c.json({ success: true });
});

// Users
app.get('/api/users', async (c) => {
  const result = await c.env.DB.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
  return c.json({ users: result.results });
});

app.post('/api/users', async (c) => {
  const body = await c.req.json();
  const id = crypto.randomUUID();
  const uuid = crypto.randomUUID();
  await c.env.DB.prepare(
    'INSERT INTO users (id, username, uuid, email, inbound_ids, data_limit_gb, expire_date, status, max_devices, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, body.username, uuid, body.email || null, body.inboundIds ? JSON.stringify(body.inboundIds) : null, body.dataLimitGb || 0, body.expireDate || null, body.status || 'ACTIVE', body.maxDevices || 2, body.notes || null).run();
  return c.json({ success: true, id, uuid });
});

app.get('/api/users/:id', async (c) => {
  const id = c.req.param('id');
  const result = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!result) return c.json({ error: 'User not found' }, 404);
  return c.json({ user: result });
});

app.put('/api/users/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  await c.env.DB.prepare(
    'UPDATE users SET username = COALESCE(?, username), email = COALESCE(?, email), inbound_ids = COALESCE(?, inbound_ids), data_limit_gb = COALESCE(?, data_limit_gb), expire_date = COALESCE(?, expire_date), status = COALESCE(?, status), max_devices = COALESCE(?, max_devices), notes = COALESCE(?, notes), updated_at = datetime("now") WHERE id = ?'
  ).bind(body.username, body.email, body.inboundIds ? JSON.stringify(body.inboundIds) : null, body.dataLimitGb, body.expireDate, body.status, body.maxDevices, body.notes, id).run();
  return c.json({ success: true });
});

app.delete('/api/users/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
  return c.json({ success: true });
});

// Inbounds
app.get('/api/inbounds', async (c) => {
  const result = await c.env.DB.prepare('SELECT * FROM inbounds ORDER BY created_at DESC').all();
  return c.json({ inbounds: result.results });
});

app.post('/api/inbounds', async (c) => {
  const body = await c.req.json();
  const id = crypto.randomUUID();
  const uuid = crypto.randomUUID();
  await c.env.DB.prepare(
    'INSERT INTO inbounds (id, uuid, remark, protocol, port, network, security, sni, private_key, public_key, short_id, enable_fragment, fragment_length, fragment_interval, custom_domain, data_limit_gb, max_devices, ss_password, ss_cipher) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, uuid, body.remark, body.protocol || 'vless', body.port, body.network || 'tcp', body.security || 'reality', body.sni || 'yahoo.com', body.privateKey || null, body.publicKey || null, body.shortId || null, body.enableFragment !== false ? 1 : 0, body.fragmentLength || '100-200', body.fragmentInterval || '10-20', body.customDomain || null, body.dataLimitGb || 0, body.maxDevices || 2, body.ssPassword || null, body.ssCipher || 'chacha20-ietf-poly1305').run();
  return c.json({ success: true, id, uuid });
});

app.get('/api/inbounds/:id', async (c) => {
  const id = c.req.param('id');
  const result = await c.env.DB.prepare('SELECT * FROM inbounds WHERE id = ?').bind(id).first();
  if (!result) return c.json({ error: 'Inbound not found' }, 404);
  return c.json({ inbound: result });
});

app.put('/api/inbounds/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  await c.env.DB.prepare(
    'UPDATE inbounds SET remark = COALESCE(?, remark), protocol = COALESCE(?, protocol), port = COALESCE(?, port), network = COALESCE(?, network), security = COALESCE(?, security), sni = COALESCE(?, sni), private_key = COALESCE(?, private_key), public_key = COALESCE(?, public_key), short_id = COALESCE(?, short_id), enable_fragment = COALESCE(?, enable_fragment), fragment_length = COALESCE(?, fragment_length), fragment_interval = COALESCE(?, fragment_interval), custom_domain = COALESCE(?, custom_domain), data_limit_gb = COALESCE(?, data_limit_gb), max_devices = COALESCE(?, max_devices), ss_password = COALESCE(?, ss_password), ss_cipher = COALESCE(?, ss_cipher), updated_at = datetime("now") WHERE id = ?'
  ).bind(body.remark, body.protocol, body.port, body.network, body.security, body.sni, body.privateKey, body.publicKey, body.shortId, body.enableFragment, body.fragmentLength, body.fragmentInterval, body.customDomain, body.dataLimitGb, body.maxDevices, body.ssPassword, body.ssCipher, id).run();
  return c.json({ success: true });
});

app.delete('/api/inbounds/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM inbounds WHERE id = ?').bind(id).run();
  return c.json({ success: true });
});

// Nodes
app.get('/api/nodes', async (c) => {
  const result = await c.env.DB.prepare('SELECT * FROM nodes ORDER BY created_at DESC').all();
  return c.json({ nodes: result.results });
});

app.post('/api/nodes', async (c) => {
  const body = await c.req.json();
  const id = crypto.randomUUID();
  await c.env.DB.prepare(
    'INSERT INTO nodes (id, name, type, ip, api_port, status, is_master, tunnel_type, tunnel_port, tunnel_secret) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, body.name, body.type || 'KHAREJ', body.ip, body.apiPort || 10085, body.status || 'ONLINE', body.isMaster ? 1 : 0, body.tunnelType || 'NONE', body.tunnelPort || null, body.tunnelSecret || null).run();
  return c.json({ success: true, id });
});

app.get('/api/nodes/:id', async (c) => {
  const id = c.req.param('id');
  const result = await c.env.DB.prepare('SELECT * FROM nodes WHERE id = ?').bind(id).first();
  if (!result) return c.json({ error: 'Node not found' }, 404);
  return c.json({ node: result });
});

app.put('/api/nodes/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  await c.env.DB.prepare(
    'UPDATE nodes SET name = COALESCE(?, name), type = COALESCE(?, type), ip = COALESCE(?, ip), api_port = COALESCE(?, api_port), status = COALESCE(?, status), is_master = COALESCE(?, is_master), tunnel_type = COALESCE(?, tunnel_type), tunnel_port = COALESCE(?, tunnel_port), tunnel_secret = COALESCE(?, tunnel_secret), updated_at = datetime("now") WHERE id = ?'
  ).bind(body.name, body.type, body.ip, body.apiPort, body.status, body.isMaster ? 1 : 0, body.tunnelType, body.tunnelPort, body.tunnelSecret, id).run();
  return c.json({ success: true });
});

app.delete('/api/nodes/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM nodes WHERE id = ?').bind(id).run();
  return c.json({ success: true });
});

// System Settings
app.get('/api/settings', async (c) => {
  const result = await c.env.DB.prepare('SELECT * FROM system_settings').all();
  const settings: Record<string, string> = {};
  for (const row of result.results as any[]) settings[row.key] = row.value;
  return c.json({ settings });
});

app.put('/api/settings/:key', async (c) => {
  const key = c.req.param('key');
  const { value } = await c.req.json();
  await c.env.DB.prepare('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)').bind(key, value).run();
  return c.json({ success: true });
});

// Subscription
app.get('/api/sub/:uuid', async (c) => {
  const uuid = c.req.param('uuid');
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE uuid = ?').bind(uuid).first();
  if (!user) return c.json({ error: 'User not found' }, 404);
  
  const inboundIds = user.inbound_ids ? JSON.parse(user.inbound_ids as string) : [];
  const links = [];
  for (const inboundId of inboundIds) {
    const inbound = await c.env.DB.prepare('SELECT * FROM inbounds WHERE id = ? AND enabled = 1').bind(inboundId).first();
    if (inbound) {
      const inb = inbound as any;
      const host = inb.custom_domain || 'your-domain.com';
      links.push(`vless://${user.uuid}@${host}:${inb.port}?type=${inb.network}&security=${inb.sni ? 'reality' : 'none'}&sni=${inb.sni || ''}#${inb.remark}`);
    }
  }
  return c.json({ user: { uuid: user.uuid, username: user.username, status: user.status }, links });
});

app.get('/api/subinfo/:uuid', async (c) => {
  const uuid = c.req.param('uuid');
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE uuid = ?').bind(uuid).first();
  if (!user) return c.json({ error: 'User not found' }, 404);
  return c.json({
    upload: 0,
    download: user.used_data_bytes,
    total: (user.data_limit_gb as number) * 1024 * 1024 * 1024,
    expire: user.expire_date ? Math.floor(new Date(user.expire_date as string).getTime() / 1000) : 0,
  });
});

// Dashboard
app.get('/api/dashboard/stats', async (c) => {
  const usersCount = await c.env.DB.prepare('SELECT COUNT(*) as count FROM users').first();
  const inboundsCount = await c.env.DB.prepare('SELECT COUNT(*) as count FROM inbounds').first();
  const nodesCount = await c.env.DB.prepare('SELECT COUNT(*) as count FROM nodes').first();
  const activeUsers = await c.env.DB.prepare("SELECT COUNT(*) as count FROM users WHERE status = 'ACTIVE'").first();
  return c.json({
    stats: {
      totalUsers: (usersCount as any)?.count || 0,
      activeUsers: (activeUsers as any)?.count || 0,
      totalInbounds: (inboundsCount as any)?.count || 0,
      totalNodes: (nodesCount as any)?.count || 0,
    },
  });
});

// SNI Test
app.get('/api/sni/test', (c) => {
  const sni = c.req.query('sni') || 'yahoo.com';
  return c.json({ sni, reachable: true, message: 'SNI test endpoint' });
});

// Xray
app.get('/api/xray/generate-keypair', (c) => {
  return c.json({ message: 'Generate X25519 keypair using: xray x25519' });
});

// 404
app.notFound((c) => c.json({ error: 'Not Found' }, 404));

// Error
app.onError((err, c) => {
  console.error('Worker error:', err);
  return c.json({ error: 'Internal Server Error' }, 500);
});

export default app;
