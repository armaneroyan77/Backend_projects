import { createApplication } from '../lib/app.js';

const app = createApplication();

// --- middleware (աշխատում է ամեն request-ի համար) ---
app.use((req, res, next) => { req.touched = true; next(); });

// --- սովորական route-եր ---
app.get('/about', (req, res) => res.end('about page'));
app.get('/users/:id', (req, res) => res.end('user=' + req.params.id));
app.get('/posts/:postId/comments/:commentId', (req, res) => res.end(JSON.stringify(req.params)));
app.post('/users', (req, res) => res.end('created'));

// --- սխալ առաջացնող route-եր ---
app.get('/boom', (req, res) => { throw new Error('bad'); });          // sync throw
app.get('/fail', (req, res, next) => next(new Error('oops')));        // next(err)
app.get('/ok', (req, res) => res.end('fine'));                        // սխալ չկա

// --- error handler (ՊԵՏՔ Է ԼԻՆԻ ՎԵՐՋՈՒՄ, 4 արգումենտ) ---
app.use((err, req, res, next) => {
  res.statusCode = 500;
  res.end('ERR: ' + err.message);
});

// --- թեստային շարժիչ ---
let pass = 0, fail = 0;
const server = app.listen(0, async () => {
  const b = `http://127.0.0.1:${server.address().port}`;

  const check = async (method, url, expectStatus, expectBody) => {
    const r = await fetch(b + url, { method });
    const body = await r.text();
    const ok = r.status === expectStatus && (expectBody === undefined || body === expectBody);
    ok ? pass++ : fail++;
    console.log(`${ok ? '✓' : '✗ ՍԽԱԼ'}  ${method} ${url} → ${r.status} ${JSON.stringify(body)}`);
  };

  console.log('--- routing (Քայլ 3-4) ---');
  await check('GET',  '/about',               200, 'about page');
  await check('GET',  '/users/5',             200, 'user=5');
  await check('GET',  '/users/5?x=1',         200, 'user=5');
  await check('GET',  '/posts/10/comments/3', 200, '{"postId":"10","commentId":"3"}');
  await check('GET',  '/users',               404);
  await check('GET',  '/nope',                404);
  await check('POST', '/users',               200, 'created');
  await check('POST', '/about',               404);

  console.log('--- error handling (Քայլ 5) ---');
  await check('GET',  '/ok',                   200, 'fine');       // error handler-ը ՉԻ կանչվում
  await check('GET',  '/boom',                 500, 'ERR: bad');   // throw → error handler
  await check('GET',  '/fail',                 500, 'ERR: oops');  // next(err) → error handler

  console.log(`\nԱրդյունք. ${pass} անցավ, ${fail} ձախողվեց`);

  
  server.close();
});