import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        maxWorkers: 1,
        include: ['tests/*.test.ts'],
        exclude: [
            '**/node_modules/**',
            '**/dist/**',
            './temp/**',
        ],
    },
})
