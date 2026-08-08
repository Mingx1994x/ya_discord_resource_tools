import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { convert } from 'openapi-to-postmanv2';
import { buildOpenApiDocument } from '../openapi/document.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// openapi-to-postmanv2 把 `in: cookie` 的 apiKey security scheme 轉成 Postman
// 的 apikey auth（in: header），送出的是一個叫 token 的 header，不是 Cookie。
// requireAuth 中介層只認 Cookie（req.cookies.token），所以這裡拔掉每個 request
// 自動產生、送不出正確驗證的 auth 設定，改用 collection 層級的 pre-request script
// 透過 pm.cookies.jar() 把 {{token}} 變數設成 baseUrl 底下的 token cookie。
function stripBrokenApiKeyAuth(items) {
  for (const item of items) {
    if (item.item) {
      stripBrokenApiKeyAuth(item.item);
    } else if (item.request && item.request.auth && item.request.auth.type === 'apikey') {
      item.request.auth = { type: 'noauth' };
    }
  }
}

function main() {
  const document = buildOpenApiDocument();
  document.servers = [{ url: '{{baseUrl}}' }];

  convert({ type: 'json', data: document }, {}, function (err, result) {
    if (err || !result.result) {
      console.error('Postman collection conversion failed:', err || result.reason);
      process.exitCode = 1;
      return;
    }

    const collection = result.output[0].data;
    stripBrokenApiKeyAuth(collection.item);
    collection.auth = { type: 'noauth' };
    collection.event = [
      {
        listen: 'prerequest',
        script: {
          type: 'text/javascript',
          exec: [
            "const token = pm.environment.get('token');",
            "if (token) {",
            "  pm.cookies.jar().set(pm.variables.replaceIn('{{baseUrl}}'), 'token', token, function () {});",
            '}'
          ]
        }
      }
    ];

    const outputPath = path.join(__dirname, '../postman/collection.json');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(collection, null, 2) + '\n');
    console.log('Postman collection written to ' + outputPath);
  });
}

main();
