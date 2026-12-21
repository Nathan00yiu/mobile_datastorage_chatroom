import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import boundaries from 'eslint-plugin-boundaries';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      boundaries,
    },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app/*' },
        { type: 'features', pattern: 'src/features/*', capture: ['feature'] },
        { type: 'ui', pattern: 'src/components/ui/*' },
        { type: 'data', pattern: 'src/data/*' },
        { type: 'domain', pattern: 'src/domain/*' },
        { type: 'workers', pattern: 'src/workers/*' },
        { type: 'utils', pattern: 'src/utils/*' },
        { type: 'styles', pattern: 'src/styles/*' },
      ],
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'boundaries/element-types': [
        'error',
        {
          default: 'allow',
          rules: [
            {
              from: ['domain'],
              disallow: ['app', 'features', 'ui', 'data', 'workers', 'styles'],
              message: 'domain/ must remain pure TypeScript with zero UI or persistence imports.',
            },
            {
              from: ['data'],
              disallow: ['app', 'features', 'ui', 'styles'],
              message: 'data/ cannot import from UI or feature layers.',
            },
            {
              from: ['ui'],
              disallow: ['app', 'features', 'data'],
              message: 'components/ui/ must remain domain-agnostic.',
            },
          ],
        },
      ],
    },
  },
);
