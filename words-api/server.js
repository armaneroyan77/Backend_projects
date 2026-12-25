const express = require('express');
const process = require('node:process');
const {logger} = require('./middleware/logger.js')
const {wordsRouter} = require('./routes/words.js');
const {readWord} = require('./WorkWithFile/readFile.js');
const {saveWord} = require('./WorkWithFile/saveFile.js');

process.loadEnvFile();
const PORT = Number(process.env.port) || 3000;
const app = express();

app.use(express.json());
app.use(logger);
app.use('/api/words', wordsRouter);

app.get('/api/healty', (req, res) => {
    res.json({
        status: 'ok',
        uptime: process.uptime()
    })
})

app.get("/api/words/:id", async (req, res) => {
    
    const id = Number(req.params.id);
    
    if(!Number.isInteger(id)){
        return res.status(400).json({
            error: "Invalid ID"
        })
    }
    
    const data = await readWord();
    const words = data.words;
    const index = words.findIndex(word => word.id === id);

    if(index === -1){        
        return res.status(404).json({
            error: "Word Not found"
        })
    }
    return res.json(words[index]);
})

app.patch('/api/words/:id', async (req, res) => {
    const {w, tr, ctx, book} = req.body;
   
    const id = Number(req.params.id);
    if(!Number.isInteger(id) || id < 0){
        return res.status(400).json({
            error: "Invalid ID!"
        })
    }

    const data = await readWord();
    const words = data.words;
    const word = words.find(word => word.id === id);

    if(!word){
        return res.status(404).json({
            error: "Word Not found!"
        })
    }

    if(w !== undefined) word.w = w;
    if(tr !== undefined) word.tr = tr;
    if(ctx !== undefined) word.ctx = ctx;
    if(book !== undefined) word.book = book;

    await saveWord(data);
    return res.status(204).end();
});

app.delete('/api/words/:id', async (req, res) => {
    const id = Number(req.params.id);

    if(!Number.isInteger(id) || id < 0){
        return res.status(400).json({
            error: "Invalid ID!"
        })
    }

    const data = await readWord();
    const index = data.words.findIndex(word => word.id === id);

    if(index === -1){
        return res.status(404).json({
            error: "Word Not Found!"
        })
    }

    data.words.splice(index, 1);
    await saveWord(data);
    return res.status(204).end();
})

app.use((req, res) => {
    return res.status(404).json({
        error: "Not Found!"
    })
});

app.use((err, req, res, next) => {
    console.log(err.message);
    
    const statusCode = (res.statusCode >= 500)? 500: res.statusCode;
    return res.status(statusCode).json({
        error: "Internal Server Error!"
    })

})

app.listen(PORT, () => {
    console.log(`SERVER RUNNING AT http://localhost:${PORT}`);
});