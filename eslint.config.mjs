import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// Lint focuses on real correctness issues (notably the Rules of Hooks).
// Stylistic concerns are handled by Prettier and TypeScript's strict settings,
// so several noisy rules are relaxed here.
export default tseslint.config(
  { ignores: ['dist', 'dist-electron', 'release', 'build', 'node_modules', 'electron', 'scripts'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'off',
      // TypeScript's `noUnusedLocals` already covers these, with better accuracy.
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-empty': 'off',
    },
  },
);
