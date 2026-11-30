import { spawnSync } from "node:child_process";

/**
 * Type-checks with `tsconfig.strict.json` and fails on an error in a file of this package.
 * The app compiles upstream's source through its paths, and upstream does not pass these flags,
 * so an error in a file outside this package is not counted.
 */
export function ownErrors(tscOutput: string): string[] {
  return tscOutput
    .split("\n")
    .filter((line) => /: error TS\d+:/.test(line))
    .filter((line) => !line.startsWith("../") && !line.startsWith("/"));
}

if (import.meta.main) {
  const tsc = spawnSync("bunx", ["tsc", "--noEmit", "-p", "tsconfig.strict.json"], {
    encoding: "utf8",
  });
  if (tsc.error) throw tsc.error;
  const errors = ownErrors(tsc.stdout);
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    console.error(`strict types: ${errors.length} errors in this package`);
    process.exit(1);
  }
  if (tsc.status !== 0 && !/: error TS\d+:/.test(tsc.stdout)) {
    console.error(tsc.stdout, tsc.stderr);
    process.exit(1);
  }
  console.log("strict types: 0 errors in this package");
}
