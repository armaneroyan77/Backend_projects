import { log } from "./utils";
module.exports = function greet(name) {
    log(`Hello ${name}! (from a CommonJS module)`);
}