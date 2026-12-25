const {readWord} = require('./readFile.js');
const {saveWords} = require('./saveFile');

exports.pushWord = async (word) => {
    const data = await readWord();
    if(typeof word !== 'object' || word === null || Array.isArray(word)) {
        throw new Error("Word must be an object");
    }
    word.id = data.nextid++;
    data.words.push(word);
    await saveWords(data);
    return word;
}
