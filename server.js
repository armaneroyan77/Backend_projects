const net = require("node:net");
const process = require("node:process");
const stream = require('node:stream');
// const fs = require('node:fs');

const stdin = new stream.PassThrough();
process.loadEnvFile()
stdin.pipe(process.stdout);

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

const server = net.createServer((socket) => {
    socket.pipe(stdin, { end: false }); 
    process.stdin.pipe(socket, {end: false}); 
    socket.on('error', (err) => {
        console.log(err.message);
    })
    
    socket.on('end', () => {
        console.log('client disconected');  
    })
})

server.listen(PORT, HOST, 1, ()=>{
    console.log(server.address());
    console.log('Server listening on port 3000');
});
