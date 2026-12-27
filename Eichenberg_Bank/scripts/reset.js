import { initialize, reset, dataDir } from "../server/store.js";
initialize();
reset();
console.log("Synthetic database reset:", dataDir);
