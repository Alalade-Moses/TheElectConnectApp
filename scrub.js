const fs = require('fs');
const path = require('path');

const root = 'c:\\Users\\asus\\Desktop\\Chating App';
const files = [
  'server/server.js',
  'server/routes/auth.js',
  'client/app.js',
  'client/api.js',
  'client/call.js'
];

files.forEach(file => {
  const p = path.join(root, file);
  if (fs.existsSync(p)) {
    let content = fs.readFileSync(p, 'utf8');
    // Remove "// ───..." comments
    content = content.replace(/\/\/ ───.*$/gm, '');
    // Remove "/* === ... === */" comments
    content = content.replace(/\/\* ===.*=== \*\//gm, '');
    // Clean up excessive empty lines left behind
    content = content.replace(/\n\s*\n\s*\n/g, '\n\n');
    fs.writeFileSync(p, content);
    console.log(`Scrubbed ${file}`);
  }
});
