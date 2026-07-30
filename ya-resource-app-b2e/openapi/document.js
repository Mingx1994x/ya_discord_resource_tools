import { OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { registry } from './registry.js';
import '../routes/auth.js';
import '../routes/gifs.js';
import '../routes/categories.js';

function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.0',
    info: {
      title: 'ya-resource-app API',
      version: '1.0.0',
      description: 'Discord OAuth 登入與 GIF 個人收藏庫 API 文件'
    },
    servers: [{ url: '/' }]
  });
}

const openApiDocument = buildOpenApiDocument();

export { openApiDocument, buildOpenApiDocument };
