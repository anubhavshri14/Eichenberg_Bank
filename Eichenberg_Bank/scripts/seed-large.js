import {initialize} from "../server/store.js";
import {seedHistory} from "../server/p1.js";
initialize();
const pairs=process.argv[2]===undefined?1000:Number(process.argv[2]);
const seed=process.argv[3]===undefined?42:Number(process.argv[3]);
console.log(JSON.stringify(seedHistory(pairs,seed)));
