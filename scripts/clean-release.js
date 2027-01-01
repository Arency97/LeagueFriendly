const fs = require('fs');
const path = require('path');

const releaseDir = path.join(__dirname, '..', 'release');
if (!fs.existsSync(releaseDir)) {
  process.exit(0);
}

for (const name of fs.readdirSync(releaseDir)) {
  if (name.endsWith('.exe') || name.endsWith('.blockmap')) {
    const full = path.join(releaseDir, name);
    try {
      fs.unlinkSync(full);
      console.log(`Removed old release artifact: ${name}`);
    } catch (err) {
      console.warn(`Could not remove ${name}: ${err.message}`);
    }
  }
}
