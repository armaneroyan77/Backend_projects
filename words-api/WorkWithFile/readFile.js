const fs = require('node:fs/promises');

exports.readWord = async () => {
    const data = await fs.readFile('./words.json', 'utf-8');
    if (!data.trim()) {
        return {
            words: [],
            nextId: 1
        };
    }
    return JSON.parse(data);
}

