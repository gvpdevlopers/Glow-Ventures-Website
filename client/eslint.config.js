import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'dist-public', 'dist-dashboard', 'e2e-report', 'e2e-results']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    // Ranking (Glow Hub Phase 1) and CTR Monitor's screens (Phase 4) were moved
    // in from their own apps and run as they did there. These React Compiler
    // advisories are relaxed for them only, so the move changes no behaviour;
    // tidy them when those screens are next edited.
    files: ['src/modules/ranking/**/*.{js,jsx}', 'src/modules/ctr/app/**/*.{js,jsx}'],
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/exhaustive-deps': 'off',
    },
  },
])
