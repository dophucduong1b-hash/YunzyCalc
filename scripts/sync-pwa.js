const fs = require('fs');
const path = require('path');

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function main() {
  const rootDir = path.resolve(__dirname, '..');
  const wwwDir = path.join(rootDir, 'www');
  const pwaDir = path.join(rootDir, 'pwa');

  if (fs.existsSync(pwaDir)) {
    fs.rmSync(pwaDir, { recursive: true, force: true });
  }
  copyRecursive(wwwDir, pwaDir);
  console.log('Synced www/ -> pwa/ successfully.');
}

main();
