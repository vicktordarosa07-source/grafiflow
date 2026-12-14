import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'build');

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
cpSync(join(root, 'dist'), output, { recursive: true });
cpSync(join(root, 'dist', 'index.html'), join(output, 'app.html'));
cpSync(join(root, 'dist', 'vendas.html'), join(output, 'index.html'));
