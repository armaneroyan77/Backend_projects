
import http from 'node:http';

process.loadEnvFile();
const PORT = Number(process.env.PORT) || 3000;
const notes = [
  { id: 1, text: 'Learn Node.js' },
  { id: 2, text: 'Build a REST API' }
];

let nextId = 3;

// Send JSON response
function sendJson(res, status, data) {
  const body = JSON.stringify(data);

  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body)
  });

  res.end(body);
}

// Read request body
async function readBody(req) {
  let body = '';

  for await (const chunk of req) {
    body += chunk;
  }

  return JSON.parse(body);
}

// Main request handler
async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  const { method } = req;
  const { pathname } = url;

  console.log(`${method} ${pathname}`);

  try {
    // GET /
    if (method === 'GET' && pathname === '/') {
      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Notes API</title>
          </head>
          <body>
            <h1>Welcome to Notes API</h1>
            <p>Use /api/notes to manage your notes.</p>
          </body>
        </html>
      `;

      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8'
      });

      return res.end(html);
    }

    // GET /health
    if (method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, {
        status: 'ok',
        uptime: process.uptime()
      });
    }

    // GET /api/notes
    if (method === 'GET' && pathname === '/api/notes') {
      return sendJson(res, 200, notes);
    }

    // POST /api/notes
    if (method === 'POST' && pathname === '/api/notes') {
      let data;

      try {
        data = await readBody(req);
      } catch {
        return sendJson(res, 400, {
          error: 'Invalid JSON'
        });
      }

      if (
        !data ||
        typeof data.text !== 'string' ||
        !data.text.trim()
      ) {
        return sendJson(res, 400, {
          error: 'Missing or invalid text field'
        });
      }

      const note = {
        id: nextId++,
        text: data.text.trim()
      };

      notes.push(note);

      return sendJson(res, 201, note);
    }

    // GET /api/notes/:id
    // DELETE /api/notes/:id
    const match = pathname.match(/^\/api\/notes\/(\d+)$/);

    if (match) {
      const id = Number(match[1]);
      const index = notes.findIndex(note => note.id === id);

      if (index === -1) {
        return sendJson(res, 404, {
          error: 'Note not found'
        });
      }

      if (method === 'GET') {
        return sendJson(res, 200, notes[index]);
      }

      if (method === 'DELETE') {
        notes.splice(index, 1);

        res.writeHead(204);
        return res.end();
      }
    }

    // Unknown route or method
    return sendJson(res, 404, {
      error: 'Not found'
    });

  } catch (error) {
    console.error(error);

    return sendJson(res, 500, {
      error: 'Internal Server Error'
    });
  }
}

// Create HTTP server
const server = http.createServer(handler);

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
