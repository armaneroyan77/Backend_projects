const {Router} = require('express');
const {validateWord} = require('../middleware/validateWord.js');
const {readWord} = require('../WorkWithFile/readFile.js');
const {pushWord} = require('..//WorkWithFile/pushWords.js');

const wordsRouter = Router();

wordsRouter.get('/', async (req, res) => {    
    const data = await readWord();    
    return res.json(data.words);
})

wordsRouter.post('/', validateWord, async (req, res) => {
    console.log("hello im am here!");
    const {w, tr, ctx, book} = req.body;
    const createAt = new Date().toISOString();

    const word = {
        w: w.trim(),
        tr: tr.trim(),
        ctx: (typeof ctx === 'string')? ctx.trim(): '',
        book: (typeof book === 'string')? book.trim(): '',
        createAt: createAt
    }

    await pushWord(word);
    return res.status(201).json(word);

})

exports.wordsRouter = wordsRouter;