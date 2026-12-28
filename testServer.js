const http = require('node:http');
const process = require('node:process');

process.loadEnvFile();

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

const notes = [
    {id:1, text: "hello evrybody!"},
    {id:2, text: "how are you?"}
]

let nextid = 3;

function sendJson(res, status, data){
    const body = JSON.stringify(data);

    res.writeHead(status, {
        'Content-Type': 'application/json',
        'Content-length': Buffer.byteLength(body)
    })  
    
    res.end(body);
}

async function readBody(req) {
    let body = '';

    for await(const chunk of req){
        body += chunk;
    }


    if (!body) {
        throw new Error('Empty request body');
    }
    
    return JSON.parse(body);   
}


async function handler(req, res) {
    const url = new URL(req.url, `http://${req.headers.host}`);

    const {method} = req;
    const {pathname} = url;

    try{
        if(method === 'GET' && pathname === '/'){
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
                'Content-Type': 'text/html charset=utf-8'
            })

            return res.end(html);
        }

        if(method === 'GET' && pathname === '/health'){
            return sendJson(res, 200, {
                status: "ok",
                uptime: process.uptime()
            })
        }

        if(method === 'GET' && pathname === "/api/notes"){
            return sendJson(res, 200, notes);
        }

        if(method === 'POST' && pathname === '/api/notes'){
            let data;
            try{
                data = await readBody(req);
            }catch{
                return sendJson(res, 400, {
                    error: "INVALID JSON"
                })
            }

            if(
                !data ||
                typeof data.text !== 'string' ||
                !data.text.trim()
            ){
                return sendJson(res, 400, {
                    error: 'Missing or invalid text filed!'
                })
            }
            
            const note = {
                id:nextid++,
                text:data.text.trim()
            }

            notes.push(note);
            return sendJson(res, 201, note);
        }

        const match = pathname.match(/^\/api\/notes\/(\d+)$/);

        if(match){
            const id = Number(match[1]);
            const index = notes.findIndex(note => note.id === id);

            if(index === -1){
                return sendJson(res, 404, {
                    error: "Note not found"
                })
            }

            if(method === 'GET'){
                return sendJson(res, 200, notes[index]);
            }

            if(method === 'DELETE'){
                notes.splice(index, 1);

                res.writeHead(204);

                return res.end();
            }
        }
        
    return sendJson(res, 404, {
        error:"Not found"
    })
        
    }catch(error){
        console.error(error.message);
        
        return sendJson(res, 500, {
            error: "Internal Server Error!"
        })
    };
}

const server = http.createServer(handler);

server.listen(PORT, HOST, () => {
    console.log(`Server Running at http:/localhost:${PORT}`);
})

