import { copyFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';

const sourceManifest = join(process.cwd(), 'public/manifest.json');
const targetManifest = join(process.cwd(), 'dist/manifest.json');

// Ensure target directory exists
const targetDir = dirname(targetManifest);
if (!existsSync(targetDir)) {
  mkdirSync(targetDir, { recursive: true });
}

// Copy manifest file
copyFileSync(sourceManifest, targetManifest);

console.log('✅ Copied manifest.json to dist/');