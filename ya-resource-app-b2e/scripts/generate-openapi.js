import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildOpenApiDocument } from '../openapi/document.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function main() {
  const document = buildOpenApiDocument();
  const outputPath = path.join(__dirname, '../openapi.json');
  fs.writeFileSync(outputPath, JSON.stringify(document, null, 2) + '\n');
  console.log('OpenAPI document written to ' + outputPath);
}

main();
