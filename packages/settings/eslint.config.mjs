import { base, client, test } from '../../eslint.config.mjs';

export default [...base, ...client(['src/**/*.{ts,tsx}']), ...test(['src/**/__tests__/**/*.{ts,tsx}'])];
