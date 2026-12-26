import { base, test } from '../../eslint.config.mjs';

export default [...base, ...test(['src/**/*.{ts,tsx}'])];
