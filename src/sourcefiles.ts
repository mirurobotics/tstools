const CODE_EXTENSIONS = "{cjs,cts,js,jsx,mjs,mts,ts,tsx}";

export const CODE_FILES = `**/*.${CODE_EXTENSIONS}`;

export const TEST_FILES = [
  `**/*.{test,spec}.${CODE_EXTENSIONS}`,
  "**/test/**",
  "**/tests/**",
  "**/__tests__/**",
];
