import express from 'express';
import createError from 'http-errors';
import requireAuth from '../middlewares/requireAuth.js';
import { validateBody, validateParams } from '../middlewares/zodValidate.js';
import prisma from '../lib/prisma.js';
import { sendSuccess } from '../lib/response.js';
import { DEFAULT_CATEGORY_NAME } from '../lib/constants.js';
import { idParamsSchema, createGifBodySchema, updateGifBodySchema } from '../lib/schemas.js';
import { registry } from '../openapi/registry.js';
import {
  GifFavoriteSuccessResponseSchema,
  GifFavoriteListSuccessResponseSchema,
  NoDataSuccessResponseSchema,
  FailedResponseSchema
} from '../openapi/schemas.js';

const router = express.Router();

function normalizeCategoryNames(rawCategories) {
  const list = Array.isArray(rawCategories) ? rawCategories : [];
  const cleaned = list
    .filter(function (name) {
      return typeof name === 'string' && name.trim().length > 0;
    })
    .map(function (name) {
      return name.trim();
    });

  return Array.from(new Set(cleaned));
}

// 沒有帶分類，或帶的分類清理完後變成空陣列，改用使用者自訂的預設分類（Category.isDefault），
// 讓新增/編輯 GIF 可以完全不填分類就送出，且每支 GIF 至少會有一個分類。
// 找不到預設分類（理論上登入時就會自動補上，這裡是防禦性 fallback）時退回「未分類」這個名稱。
function resolveCategoryNames(tx, userId, rawCategories) {
  const categoryNames = normalizeCategoryNames(rawCategories);
  if (categoryNames.length > 0) {
    return Promise.resolve(categoryNames);
  }

  return tx.category.findFirst({ where: { userId: userId, isDefault: true } })
    .then(function (defaultCategory) {
      return [defaultCategory ? defaultCategory.name : DEFAULT_CATEGORY_NAME];
    });
}

function upsertCategories(tx, userId, categoryNames) {
  return Promise.all(categoryNames.map(function (categoryName) {
    return tx.category.upsert({
      where: { userId_name: { userId: userId, name: categoryName } },
      update: {},
      create: { userId: userId, name: categoryName }
    });
  }));
}

// registerPath 的 path 用 OpenAPI 的 {id} 語法，不是 Express 的 :id，兩者需手動保持一致
registry.registerPath({
  method: 'post',
  path: '/gifs',
  tags: ['Gifs'],
  summary: '建立一支 GIF，並在同一 transaction 內加入目前使用者的收藏庫',
  security: [{ cookieAuth: [] }],
  request: {
    body: { content: { 'application/json': { schema: createGifBodySchema } } }
  },
  responses: {
    201: { description: '建立成功', content: { 'application/json': { schema: GifFavoriteSuccessResponseSchema } } },
    400: { description: 'name/gifUrl 缺漏或空白，或 categories 陣列含非法元素', content: { 'application/json': { schema: FailedResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
});

// 建立一隻 GIF，並在同一個 transaction 內自動生成建立者自己的 GifFavorite（含初始分類）
router.post('/', requireAuth, validateBody(createGifBodySchema), function (req, res, next) {
  const userId = req.user.sub;
  const name = req.body.name;
  const gifUrl = req.body.gifUrl;

  prisma.$transaction(function (tx) {
    return resolveCategoryNames(tx, userId, req.body.categories).then(function (categoryNames) {
      return tx.gif.create({
        data: { name: name, gifUrl: gifUrl, creatorId: userId }
      }).then(function (gif) {
        return upsertCategories(tx, userId, categoryNames).then(function (categories) {
          return tx.gifFavorite.create({
            data: {
              userId: userId,
              gifId: gif.id,
              categories: {
                connect: categories.map(function (category) { return { id: category.id }; })
              }
            },
            include: { gif: true, categories: true }
          });
        });
      });
    });
  }).then(function (favorite) {
    sendSuccess(res, { favorite: favorite }, 201);
  }).catch(next);
});

registry.registerPath({
  method: 'get',
  path: '/gifs',
  tags: ['Gifs'],
  summary: '列出目前使用者的收藏庫',
  description: '可用 ?category=<name> 依分類名稱篩選（此查詢參數目前未經 Zod 驗證，原樣傳入 Prisma where 條件）',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: '成功', content: { 'application/json': { schema: GifFavoriteListSuccessResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
});

// 列出目前使用者的收藏庫，可用 ?category=<name> 篩選
router.get('/', requireAuth, function (req, res, next) {
  const userId = req.user.sub;
  const categoryName = req.query.category;

  const where = { userId: userId };
  if (categoryName) {
    where.categories = { some: { userId: userId, name: categoryName } };
  }

  prisma.gifFavorite.findMany({
    where: where,
    include: { gif: true, categories: true },
    orderBy: { addedAt: 'desc' }
  }).then(function (favorites) {
    sendSuccess(res, { favorites: favorites });
  }).catch(next);
});

registry.registerPath({
  method: 'get',
  path: '/gifs/{id}',
  tags: ['Gifs'],
  summary: '取得單一 GIF（僅限目前使用者收藏庫內的項目）',
  security: [{ cookieAuth: [] }],
  request: { params: idParamsSchema },
  responses: {
    200: { description: '取得成功', content: { 'application/json': { schema: GifFavoriteSuccessResponseSchema } } },
    400: { description: ':id 非合法 UUID', content: { 'application/json': { schema: FailedResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } },
    404: { description: '不存在或不屬於目前使用者', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
});

// 取得單一 GIF（僅限目前使用者收藏庫內的項目）
router.get('/:id', requireAuth, validateParams(idParamsSchema), function (req, res, next) {
  const userId = req.user.sub;
  const gifId = req.params.id;

  prisma.gifFavorite.findUnique({
    where: { userId_gifId: { userId: userId, gifId: gifId } },
    include: { gif: true, categories: true }
  }).then(function (favorite) {
    if (!favorite) return next(createError(404, 'Gif not found'));
    sendSuccess(res, { favorite: favorite });
  }).catch(next);
});

registry.registerPath({
  method: 'patch',
  path: '/gifs/{id}',
  tags: ['Gifs'],
  summary: '更新 name/gifUrl/isPublished；若帶 categories 則整批取代（非增量新增/移除）',
  description: 'isBlocked 刻意不在可寫欄位清單中：管理者專用，Phase 1 沒有任何端點可以改動它',
  security: [{ cookieAuth: [] }],
  request: {
    params: idParamsSchema,
    body: { content: { 'application/json': { schema: updateGifBodySchema } } }
  },
  responses: {
    200: { description: '更新成功', content: { 'application/json': { schema: GifFavoriteSuccessResponseSchema } } },
    400: { description: ':id 非合法 UUID，或 body 欄位不合法', content: { 'application/json': { schema: FailedResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } },
    403: { description: '不是這支 GIF 的建立者', content: { 'application/json': { schema: FailedResponseSchema } } },
    404: { description: 'GIF 不存在', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
});

// 更新 name/gifUrl/isPublished；若帶 categories 則整批取代（非增量新增/移除）
// isBlocked 刻意不在可寫欄位清單中：管理者專用，Phase 1 沒有任何端點可以改動它
router.patch('/:id', requireAuth, validateParams(idParamsSchema), validateBody(updateGifBodySchema), function (req, res, next) {
  const userId = req.user.sub;
  const gifId = req.params.id;
  const categoryNames = req.body.categories;

  prisma.gif.findUnique({ where: { id: gifId } })
    .then(function (gif) {
      if (!gif) return next(createError(404, 'Gif not found'));
      if (gif.creatorId !== userId) return next(createError(403, 'Not the creator of this gif'));

      const gifData = {};
      if (req.body.name !== undefined) gifData.name = req.body.name;
      if (req.body.gifUrl !== undefined) gifData.gifUrl = req.body.gifUrl;
      if (req.body.isPublished !== undefined) gifData.isPublished = req.body.isPublished;

      return prisma.$transaction(function (tx) {
        const gifUpdate = tx.gif.update({ where: { id: gifId }, data: gifData });

        if (categoryNames === undefined) {
          return gifUpdate.then(function () {
            return tx.gifFavorite.findUnique({
              where: { userId_gifId: { userId: userId, gifId: gifId } },
              include: { gif: true, categories: true }
            });
          });
        }

        return gifUpdate.then(function () {
          return resolveCategoryNames(tx, userId, categoryNames);
        }).then(function (resolvedNames) {
          return upsertCategories(tx, userId, resolvedNames);
        }).then(function (categories) {
          return tx.gifFavorite.update({
            where: { userId_gifId: { userId: userId, gifId: gifId } },
            data: {
              categories: {
                set: categories.map(function (category) { return { id: category.id }; })
              }
            },
            include: { gif: true, categories: true }
          });
        });
      }).then(function (favorite) {
        sendSuccess(res, { favorite: favorite });
      });
    })
    .catch(next);
});

registry.registerPath({
  method: 'delete',
  path: '/gifs/{id}',
  tags: ['Gifs'],
  summary: '刪除 GIF（僅建立者可操作），cascade 刪除 GifFavorite 與分類關聯（Category 本身保留）',
  security: [{ cookieAuth: [] }],
  request: { params: idParamsSchema },
  responses: {
    200: { description: '刪除成功（無回傳資料）', content: { 'application/json': { schema: NoDataSuccessResponseSchema } } },
    400: { description: ':id 非合法 UUID', content: { 'application/json': { schema: FailedResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } },
    403: { description: '不是這支 GIF 的建立者', content: { 'application/json': { schema: FailedResponseSchema } } },
    404: { description: 'GIF 不存在', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
});

// 刪除 GIF（僅建立者可操作），cascade 刪除 GifFavorite 與分類關聯（Category 本身保留）
router.delete('/:id', requireAuth, validateParams(idParamsSchema), function (req, res, next) {
  const userId = req.user.sub;
  const gifId = req.params.id;

  prisma.gif.findUnique({ where: { id: gifId } })
    .then(function (gif) {
      if (!gif) return next(createError(404, 'Gif not found'));
      if (gif.creatorId !== userId) return next(createError(403, 'Not the creator of this gif'));

      return prisma.gif.delete({ where: { id: gifId } }).then(function () {
        sendSuccess(res);
      });
    })
    .catch(next);
});

export default router;
