import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        maxWorkers: 1,
        setupFiles: ['src/configuracion/db-node.ts'],
        include: ['tests/*.test.ts'],
        exclude: [
            '**/node_modules/**',
            '**/dist/**',
            './temp/**',
        ],
    },
})
