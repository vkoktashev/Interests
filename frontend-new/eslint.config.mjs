import {readdirSync} from 'node:fs';

import react from '@eslint-react/eslint-plugin';
import {fixupPluginRules} from '@eslint/compat';
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import importX from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import {defineConfig, globalIgnores} from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const sourceFolders = readdirSync(new URL('./src/', import.meta.url), {withFileTypes: true})
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

export default defineConfig([
    globalIgnores(['public/**', 'build/**', 'coverage/**']),
    {
        files: ['vite.config.mjs', 'eslint.config.mjs'],
        extends: [js.configs.recommended],
        languageOptions: {globals: globals.node},
    },
    {
        files: ['src/**/*.{js,jsx,ts,tsx}'],
        extends: [js.configs.recommended],
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.node,
                __: 'readonly',
            },
            parserOptions: {ecmaFeatures: {jsx: true}},
        },
        plugins: {
            '@stylistic': stylistic,
            'import-x': importX,
            'react-hooks': reactHooks,
        },
        settings: {
            'import-x/internal-regex': `^(?:${sourceFolders.join('|')})(?:/|$)`,
        },
        rules: {
            curly: ['warn', 'all'],
            'import-x/no-duplicates': 'warn',
            'import-x/order': ['warn', {
                groups: ['builtin', 'external', 'internal', ['parent', 'sibling'], 'index', 'object', 'type'],
                pathGroups: [{pattern: '**/*.{css,scss}', group: 'index', position: 'after'}],
                pathGroupsExcludedImportTypes: ['builtin'],
                'newlines-between': 'always',
                alphabetize: {order: 'asc', caseInsensitive: false},
                warnOnUnassignedImports: true,
            }],
            'no-console': ['error', {allow: ['error', 'warn', 'info']}],
            'no-inline-comments': 'warn',
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': ['warn', {
                additionalHooks: '^use(Async|AsyncFn|AsyncRetry|Debounce|UpdateEffect|IsomorphicLayoutEffect|DeepCompareEffect|ShallowCompareEffect)$',
            }],
            '@stylistic/jsx-quotes': ['warn', 'prefer-single'],
            '@stylistic/list-style': ['warn', {
                overrides: {
                    '()': 'off',
                    '[]': 'off',
                    '<>': 'off',
                    '{}': {singleLine: {spacing: 'never'}},
                    ObjectExpression: {singleLine: {maxItems: 1}},
                },
            }],
            '@stylistic/max-len': ['warn', {code: 150, tabWidth: 4}],
            '@stylistic/multiline-ternary': ['warn', 'always-multiline'],
            '@stylistic/newline-per-chained-call': ['warn', {ignoreChainWithDepth: 1}],
            '@stylistic/quotes': ['warn', 'single', {avoidEscape: true, allowTemplateLiterals: 'always'}],
        },
    },
    {
        files: ['src/**/*.{ts,tsx}'],
        extends: [tseslint.configs.recommended],
        rules: {
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-shadow': 'error',
            '@typescript-eslint/no-unused-vars': 'off',
            '@typescript-eslint/no-use-before-define': 'error',
            '@stylistic/member-delimiter-style': ['warn', {
                multiline: {delimiter: 'comma', requireLast: true},
                singleline: {delimiter: 'comma', requireLast: false},
            }],
        },
    },
    {
        files: ['src/**/*.{jsx,tsx}'],
        plugins: {
            '@eslint-react': react,
            'jsx-a11y': fixupPluginRules(jsxA11y),
        },
        rules: {
            ...jsxA11y.flatConfigs.recommended.rules,
            'jsx-a11y/anchor-is-valid': 'off',
            '@eslint-react/no-missing-key': 'error',
            '@eslint-react/no-duplicate-key': 'error',
            '@eslint-react/jsx-no-children-prop': 'error',
            '@eslint-react/jsx-no-comment-textnodes': 'error',
            '@eslint-react/jsx-no-namespace': 'error',
            '@eslint-react/no-direct-mutation-state': 'error',
            '@stylistic/jsx-max-props-per-line': ['warn', {when: 'always'}],
        },
    },
]);
