const fs = require('node:fs/promises');
const {readWord} = require('./readFile.js');

const saveWords = async (data) => {
    await fs.writeFile(
        './words.json',
        JSON.stringify(data, null, 2)
    );
}

exports.saveWords = saveWords;