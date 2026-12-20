import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['build', 'dist', 'src/shared/api/generated', 'playwright-report', 'test-results']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'antd-style',
              message: 'Use CSS Modules with --lm-* design tokens instead of antd-style.',
            },
            {
              name: 'axios',
              message: 'Use RTK Query (baseApi / generatedApi) instead of axios.',
            },
            {
              name: 'zustand',
              message: 'Use Redux Toolkit / React state instead of adding a parallel store.',
            },
            {
              name: 'redux-persist',
              message: 'Do not use redux-persist; keep auth tokens in memory and UI preferences in targeted storage helpers.',
            },
            {
              name: 'antd',
              importNames: ['Table'],
              message: 'Import Table from @/components/tables/Table, which pins the header row by default.',
            },
          ],
        },
      ],
    },
  },
])
