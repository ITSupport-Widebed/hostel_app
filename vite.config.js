import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';

// Runs api/guest.js inside `npm run dev` the way Vercel runs it on the live site
const localApi = () => ({
  name: 'local-api', apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => { if (/^\/tv\/?$/.test(req.url)) req.url = '/tv.html'; next(); });
    server.middlewares.use('/api/guest', (req, res) => {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', async () => {
        req.body = Buffer.concat(chunks).toString('utf8');
        res.status = code => { res.statusCode = code; return res; };
        res.json = obj => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); return res; };
        try { await (await server.ssrLoadModule('/api/guest.js')).default(req, res); }
        catch (e) { res.status(500).json({ error: e.message }); }
      });
    });
  }
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.PMS_ADMIN_JSON) process.env.PMS_ADMIN_JSON ||= env.PMS_ADMIN_JSON;
  return {
    plugins: [vue(), localApi()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { port: 5180, strictPort: true, host: true }   // the PMS looks for this app here in dev
  };
});
