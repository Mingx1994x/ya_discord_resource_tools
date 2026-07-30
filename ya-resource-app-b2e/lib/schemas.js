import '../openapi/registry.js';
import { z } from 'zod';

const idParamsSchema = z.object({
  id: z.uuid().openapi({
    param: { name: 'id', in: 'path' },
    description: '資源 ID（UUID v4）'
  })
});

// categories 陣列採嚴格驗證：任一元素不是 trim 後非空字串就整個請求 400，
// 不再由 normalizeCategoryNames 靜默過濾髒資料（去重仍留在那邊處理）。
const createGifBodySchema = z.object({
  name: z.string().trim().min(1, 'name is required'),
  gifUrl: z.string().trim().min(1, 'gifUrl is required'),
  categories: z.array(z.string().trim().min(1, 'category name must not be blank')).optional()
}).openapi('CreateGifBody');

const updateGifBodySchema = z.object({
  name: z.string().trim().min(1, 'name must not be empty').optional(),
  gifUrl: z.string().trim().min(1, 'gifUrl must not be empty').optional(),
  isPublished: z.boolean().optional(),
  categories: z.array(z.string().trim().min(1, 'category name must not be blank')).optional()
}).openapi('UpdateGifBody');

export { idParamsSchema, createGifBodySchema, updateGifBodySchema };
