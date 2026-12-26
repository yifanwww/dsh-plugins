import { base, client, host, shared, test } from '../../eslint.config.mjs';

export default [
  ...base,
  ...host(['src/host/**/*.{ts,tsx}']),
  ...client(['src/client/**/*.{ts,tsx}']),
  ...shared(['src/shared/**/*.{ts,tsx}']),
  ...test(['src/**/__tests__/**/*.{ts,tsx}']),
];
