import { base, test } from '../../eslint.base.config.mjs';

export default [...base, ...test(['src/**/*.{ts,tsx}'])];
