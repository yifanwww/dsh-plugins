import base, { browserRestrictions } from '../../eslint.config.mjs';

export default [...base, browserRestrictions(['src/**/*.{ts,tsx}'])];
