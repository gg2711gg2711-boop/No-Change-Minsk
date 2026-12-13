import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const types = new Map([['/', 'text/html'], ['/style.css', 'text/css'], ['/game.js', 'text/javascript']]);
const address = '127.0.0.1';
const port = 4173;
const server = createServer(async (req, res) => {
  if (req.headers.host !== `${address}:${port}` || req.method !== 'GET' || !types.has(req.url)) {
    res.writeHead(404).end('Нет такой страницы');
    return;
  }
  const path = req.url === '/' ? '/index.html' : req.url;
  try {
    const body = await readFile(new URL(`./client${path}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': `${types.get(req.url)}; charset=utf-8`, 'Cache-Control': 'no-store',
      'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' }).end(body);
  } catch (error) {
    console.error(error);
    res.writeHead(500).end('Пересоберите локальный клиент');
  }
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Порт ${port} уже занят. Закройте другой сервер.` : error);
  process.exitCode = 1;
});
server.listen(port, address, () => console.log(`Откройте http://${address}:${port}/`));
