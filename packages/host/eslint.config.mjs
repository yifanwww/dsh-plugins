import { base, host, test } from '../../eslint.base.config.mjs';

export default [...base, ...host(['src/**/*.{ts,tsx}']), ...test(['src/**/__tests__/**/*.{ts,tsx}'])];
