// Warty Metin2 – serwer: Express (strona) + Socket.io (zmiany na żywo) + zapis do Postgresa albo pliku JSON
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const KEY = process.env.ACCESS_KEY || '';           // hasło drużyny (zalecane)
const app = express();
const srv = http.createServer(app);
const io = new Server(srv, { maxHttpBufferSize: 1e5 });

const docs = new Map();                              // ścieżka "kolekcja/id" -> dane
let store;

if (process.env.DATABASE_URL) {
  const { Pool } = require('pg');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : false,
  });
  store = {
    kind: 'postgres',
    async init() {
      await pool.query('CREATE TABLE IF NOT EXISTS docs (path text PRIMARY KEY, data jsonb NOT NULL, updated timestamptz DEFAULT now())');
      const r = await pool.query('SELECT path, data FROM docs');
      r.rows.forEach(x => docs.set(x.path, x.data));
    },
    set: (p, d) => pool.query('INSERT INTO docs (path, data) VALUES ($1, $2) ON CONFLICT (path) DO UPDATE SET data = $2, updated = now()', [p, d]),
    del: p => pool.query('DELETE FROM docs WHERE path = $1', [p]),
  };
} else {
  const dir = process.env.DATA_DIR || path.join(__dirname, 'data');
  const file = path.join(dir, 'db.json');
  let timer = null;
  const flush = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(Object.fromEntries(docs)));
      fs.renameSync(file + '.tmp', file);
    }, 300);
  };
  store = {
    kind: 'plik ' + file,
    async init() {
      try { Object.entries(JSON.parse(fs.readFileSync(file, 'utf8'))).forEach(([k, v]) => docs.set(k, v)); } catch (e) { /* brak pliku = pusta baza */ }
    },
    async set() { flush(); },
    async del() { flush(); },
  };
}

const PATH_OK = /^(cfg|avail|subs|swaps|prefs)\/[A-Za-z0-9_.-]{1,80}$/;
const valid = (p, d) => typeof p === 'string' && PATH_OK.test(p) && d && typeof d === 'object' && !Array.isArray(d) && JSON.stringify(d).length <= 20000;

io.use((socket, next) => {
  if (!KEY || (socket.handshake.auth && socket.handshake.auth.key === KEY)) return next();
  next(new Error('auth'));
});

io.on('connection', socket => {
  socket.emit('init', Object.fromEntries(docs));
  socket.on('set', async (msg, ack) => {
    const { path: p, data } = msg || {};
    if (!valid(p, data)) return ack && ack({ error: 'Nieprawidłowe dane' });
    docs.set(p, data);
    try { await store.set(p, data); } catch (e) { console.error('Zapis nieudany', e); return ack && ack({ error: 'Błąd zapisu na serwerze' }); }
    io.emit('change', { path: p, data });
    ack && ack({ ok: true });
  });
  socket.on('del', async (msg, ack) => {
    const p = msg && msg.path;
    if (typeof p !== 'string' || !PATH_OK.test(p)) return ack && ack({ error: 'Nieprawidłowa ścieżka' });
    docs.delete(p);
    try { await store.del(p); } catch (e) { console.error('Usuwanie nieudane', e); return ack && ack({ error: 'Błąd zapisu na serwerze' }); }
    io.emit('change', { path: p, data: null });
    ack && ack({ ok: true });
  });
});

app.get('/health', (req, res) => res.json({ ok: true, docs: docs.size }));
app.use(express.static(path.join(__dirname, 'public')));

(async () => {
  await store.init();
  if (!docs.has('cfg/main')) {                        // pierwsze uruchomienie: dane startowe
    const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed.json'), 'utf8'));
    for (const [p, d] of Object.entries(seed)) { docs.set(p, d); await store.set(p, d); }
    console.log('Wgrano dane startowe');
  }
  srv.listen(PORT, () => console.log(`Warty działa na porcie ${PORT} (zapis: ${store.kind}${KEY ? ', z hasłem' : ', BEZ hasła'})`));
})();
