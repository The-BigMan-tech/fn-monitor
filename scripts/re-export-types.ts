import fs from 'node:fs';
import path from 'node:path';
import ansis from "ansis";

const outFile = path.resolve('dist/index.d.ts');

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, "export * from './types/index.ts';\n", 'utf8');
console.log(ansis.green("✓ Generated the re-export entry file"));