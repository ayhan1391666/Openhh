import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();
app.use('/api/*', cors());

app.get('/api/health', (c) => {
  return c.json({ status: 'ok', version: '2.4.4-worker', service: 'Nyx Panel Worker' });
});

app.post('/api/auth/login', async (c) => {
  const { username, password } = await c.req.json();
  return c.json({ success: true, token: 'demo-token', username });
});

app.notFound((c) => c.json({ error: 'Not Found' }, 404));
app.onError((err, c) => c.json({ error: 'Internal Server Error' }, 500));

export default { fetch: app.fetch };
