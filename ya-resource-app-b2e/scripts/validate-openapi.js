import 'dotenv/config';
import SwaggerParser from 'swagger-parser';
import { buildOpenApiDocument } from '../openapi/document.js';

function main() {
  const document = buildOpenApiDocument();
  return SwaggerParser.validate(document).then(function () {
    console.log('OpenAPI document is valid.');
  }).catch(function (err) {
    console.error('OpenAPI document is invalid:');
    console.error(err.message);
    process.exitCode = 1;
  });
}

main();
