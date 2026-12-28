// const { printReport } = require("./report")
// const {add, subtract, average, log, getCount} = require("./utils");
// const config = require("./config.json");

// log(`${config.appName} ${config.version}`);
// log(`add(2, 3) = ${add(2, 3)}`);
// log(`subtract(10, 4) = ${subtract(10, 4)}`);
// log(`average([80, 90, 100]) = ${average([80, 90, 100])}`);
// printReport([80, 90, 100]);
// console.log(`some count for logger": ${getCount() === 5}`);
// console.log(`total log calls = ${getCount()}`);

const {stat} = require('node:fs');

console.log(stat('./report.js', (err, stats) => {
    if(err){
        console.error(err.message);
        return;
    }

    console.log('isFile:', stats.isFile());
    console.log('isDirectory:', stats.isDirectory());
    console.log('size:', stats.size);

}))
