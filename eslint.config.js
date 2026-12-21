import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

const restrictedPaths = [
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
]

const antdMessage = 'Ant Design is removed: use the Tailwind kit in @/components/ui (see docs/design-system.md, "Tailwind kit").'
const antdPaths = [{ name: 'antd', message: antdMessage }]
const antdPatterns = [
  { group: ['antd/*'], message: antdMessage },
  { group: ['@ant-design/*'], message: 'Use lucide-react icons (or @/shared/icons while it exists) instead of @ant-design/*.' },
]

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
      'no-restricted-syntax': ['error', {
        selector: 'ImportExpression[source.value=/^(antd($|\\/)|@ant-design\\/)/]',
        message: antdMessage,
      }],
      'no-restricted-imports': ['error', { paths: [...restrictedPaths, ...antdPaths], patterns: antdPatterns }],
    },
  },
])
