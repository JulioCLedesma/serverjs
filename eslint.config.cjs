const globals = require('globals');

module.exports = [
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'coverage/**',
      '*.min.js',
      '*.zip',
      'enfermeria.db',
      '.vscode/**',
      '.vercel/**'
    ]
  },

  // Reglas base para todos los .js
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest'
    },
    rules: {
      'no-unused-vars': 'warn',
      'no-console': 'off',
      'eqeqeq': ['warn', 'always'],
      'quotes': ['error', 'single'],
      'semi': ['error', 'always'],
      //'indent': ['error', 2]
    }
  },

  // Perfil Node, backend o servidor
  {
    files: ['server.js', '*.config.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.node
      }
    },
      rules: {
        indent: ['error', 2]
    }
  },

  // Perfil Browser donde esta el JS del cliente
  {
    files: ['script.js', '**/assets/js/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {...globals.browser}
    },
    rules: {
      indent: ['error', 4]
    }
  }
];
