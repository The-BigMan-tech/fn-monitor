import { defineConfig } from 'vitest/config'
import { builtinModules } from 'node:module'
import { readFileSync } from 'node:fs';
import dts from 'unplugin-dts/vite'

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'));

export default defineConfig({
    build: {
        target: 'esnext', // Keep the latest syntax
        minify: false,    // Stop the "scattered" / obfuscated look
        lib: {
            entry: 'src/index.ts',
            fileName: 'index',
            formats: ['es'], // Use ES modules to keep it clean and readable
        },
        rollupOptions: {
            external: [
                ...builtinModules, 
                ...builtinModules.map(m => `node:${m}`),
                ...Object.keys(pkg.dependencies || {}),
            ],
            output: {
                // Prevent Rollup from renaming variables to short names
                generatedCode: {
                    symbols: true,
                },
                
                preserveModules: true, //keep files separate instead of one big bundle
                preserveModulesRoot: 'src',
                entryFileNames: '[name].js',// This forces Rollup to keep the original file name and path
                
                // Ensures that even chunks keep their original folder structure
                chunkFileNames: '[name].js',
                assetFileNames: '[name][extname]',
            },
        },
    },
    plugins: [
        dts({
            outDirs:"dist/types",
            entryRoot: 'src',
            include: ['src/**/*'],
        }),
    ],
    test: {
        include: ['tests/**/*.{test,spec}.ts'],
        testTimeout:5000,
        environment: 'happy-dom',//using happy-dom is required for the sval tests to work
        coverage: {
            include: ['src/**/*.ts'],
        }
    },
})
