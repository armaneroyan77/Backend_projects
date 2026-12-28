import express from "express";
import process from 'node:process'


process.loadEnvFile();
const PORT = Number(process.env.PORT || 3000);
const app = express();

app.use(express.json());

const notes = [
  { id: 1, text: 'Learn Node.js' },
  { id: 2, text: 'Build a REST API' }
];

let nextid = 3;

app.get("/", (req, res) => {
    const html =  `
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
    res.send(html);
})

app.get('/health', (req, res) => {
    res.send({
        status: "ok",
        uptime: process.uptime()
    })
})

app.get('/api/notes', (req, res) =>{
    res.send(notes);
})

function isUniq(id){
    return !notes.some(note => note.id === id);
}

app.post('/api/notes', (req, res) => {
    const {id,text} = req.body;
    
    if(
        !text ||
        typeof text !== 'string' ||
        !text.trim()
    ){
        return res.status(400).json({
            error:"invalid text"
        })
    }

   if(id !== undefined){
        
    if(!Number.isInteger(id) || id <= 0){
        return res.status(400).json({
            error: "Invalid ID!"
        })
    }

    if(!isUniq(id)){
        return res.status(409).json({
            error:"ID already exist!"
        })
    }

   };

    const note = {
        id: id ?? nextid++,
        text: text.trim()
    }

    notes.push(note);
    res.status(201).json(note);
})

app.get('/api/notes/:id', (req, res) => {
    const id = Number(req.params.id);    
    const index = notes.findIndex((note) => note.id === id);
    if(index === -1){
        return res.status(404).json({
            error: 'Note not found!'
        })
    }
    res.send(notes[index]); 
})

app.delete('/api/notes/:id', (req, res) => {
    const id = Number(req.params.id);    
    const index = notes.findIndex((note) => note.id === id);
    
    if(index === -1){
        return res.status(404).json({
            error: 'Note not found!'
        })
    }
    notes.splice(index, 1);
    console.log(`DELETED ${id}!`);
    res.status(204).json({
        status: 'No content'
    });
})


app.use((req, res) => {
    res.status(404).json({
        error:'Not found'
    })
})

app.use((err, req, res, next) => {
    console.log(err.message);
    
    res.status(500).json({
        error: 'Internal Server Error'
    })
})

const server = app.listen(PORT, () => {
    console.log(`server runing at http//:localhost${PORT}`);
})
