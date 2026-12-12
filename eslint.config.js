import js from "@eslint/js";
import eslintReact from "@eslint-react/eslint-plugin";
import { defineConfig } from "eslint/config";
import globals from "globals";
import { reactRefresh } from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default defineConfig([
  { ignores: ["node_modules", "dist", "build", ".cache"] },

  {
    files: ["client/**/*.{js,jsx,ts,tsx}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.browser },
  },

  {
    files: ["client/**/*.{ts,tsx}"],
    extends: [
      tseslint.configs.recommended,
      eslintReact.configs["recommended-typescript"],
      reactRefresh.configs.vite(),
    ],
    rules: {
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },

  {
    files: [
      "client/__tests__/**/*.{js,jsx,ts,tsx}",
      "client/__mocks__/**/*.{js,jsx,ts,tsx}"
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.jest,
        ...globals.nodeBuiltin,
        afterEach: "readonly",
        beforeEach: "readonly",
        describe: "readonly",
        expect: "readonly",
        jest: "readonly",
        test: "readonly",
        it: "readonly"
      },
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off", // Tests load jest-mocked modules lazily with require
    },
  },

  {
    files: ["server/**/*.js"],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      "no-console": "warn",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },

  {
    files: ["server/**/*.ts"],
    extends: [tseslint.configs.recommended],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    rules: {
      "no-console": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_" },
      ],
    },
  },
]);
