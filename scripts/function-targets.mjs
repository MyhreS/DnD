// Scope Firebase deploys to the functions shipped by this checkout. An
// unfiltered deploy can propose deleting functions maintained elsewhere.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const handlers = require("../functions/lib/index.js");
const entries = Object.entries(handlers);
if (!entries.length || entries.some(([name, handler]) => !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name) || !handler.__endpoint)) {
  throw new Error("Unexpected Cloud Functions exports. Check the deployment targets before releasing.");
}
process.stdout.write(entries.map(([name]) => "functions:" + name).join(","));
