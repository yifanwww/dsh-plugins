import { base, host, test } from '../../eslint.config.mjs';

export default [...base, ...host(['src/**/*.{ts,tsx}']), ...test(['src/**/__tests__/**/*.{ts,tsx}'])];
