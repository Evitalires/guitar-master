import { Git } from "./git";
import { runCli } from "./status";

const result = runCli(process.argv.slice(2), new Git(process.cwd()));
console.log(result.output);
process.exitCode = result.code;
