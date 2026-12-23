import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import add from './plugins/add.ts'
import remove from './plugins/remove.ts'
import replace from './plugins/replace.ts'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const plugins = { add, remove, replace }
type Plugin = keyof typeof plugins

const files = fs.readdirSync(path.resolve(__dirname, '../src/evaluate'))

for (const name of files) {
    if (name === "index.ts") { // skip this file intentionally because the current normal evaluator has its custom changes centred in this file
        continue;
    }

    let code = fs.readFileSync(path.resolve(__dirname, '../src/evaluate', name), 'utf-8')
    code = code.replace(/function\*/g, 'function')
        .replace(/:\sIterableIterator<any>/g, ': any')
        .replace(/yield\*\s/g, '')

    code = code.replace(/\/\*<([^>]+?)>\*\/([\s\S]*?)\/\*<\/([^>]+?)>\*\//g,
        (origin, start, content, end) => {
            const params = start.split(' ')
            if (params[0] !== end) return origin
            const props:Record<string,any> = {}
            for (let i = 1; i < params.length; i++) {
                const kv = params[i].split(':=')
                props[kv[0]] = kv[1] || true
            }
            if (plugins[end as Plugin]) {
                console.info(`\x1b[33m[${end.toUpperCase()}]\x1b[0m ${name}`)
                return plugins[end as Plugin](content, props)
            } else {
                return origin
            }
        }
    )

    if (!fs.existsSync(path.resolve(__dirname, '../src/evaluate_n'))) {
        fs.mkdirSync(path.resolve(__dirname, '../src/evaluate_n'))
    }

    fs.writeFileSync(path.resolve(__dirname, '../src/evaluate_n', name), code, 'utf-8')
}