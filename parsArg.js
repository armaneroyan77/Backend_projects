import { parseArgs } from "node:util";
import { EventEmitter } from "node:events";


let values;

try{
    ({values} = parseArgs({
        options: {
            tick:{
                type: 'boolean',
                short: 't'
            },
        },
        strict:true
    }))
}catch(error){
    console.log(`ERROR: ${error.message}`);
    process.exitCode = 1;
}

const event = new EventEmitter();

event.on('tick', (message) => {
    console.log(message);
    
    setTimeout(() => {
        console.log('tick end!');
    }, 2000);
})
if(values?.tick){
    event.emit("tick", "tick is started!");
}

