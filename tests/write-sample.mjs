// Writes the converted sample drawing, for tests/audit_dxf.py. Usage: node tests/write-sample.mjs out.dxf
import { writeFileSync } from 'node:fs';
import { convertSample } from './helpers.mjs';

writeFileSync(process.argv[2], (await convertSample()).dxf);
