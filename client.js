const net = require("node:net");
const process = require("node:process");
const stream = require('node:stream');
// const fs = require('node:fs')

process.loadEnvFile();
const stdin = new stream.PassThrough();
stdin.pipe(process.stdout);

const client = net.createConnection({
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT) || 3000
});

client.on('connect', () => {
    console.log('connected to server!');
    process.stdin.pipe(client, { end: false });
})

client.pipe(stdin, {end: false});

client.on('end', () => {
    console.log('Server ended connection');
});