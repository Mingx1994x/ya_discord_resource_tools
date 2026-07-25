import express from 'express';
import createError from 'http-errors';
import { z } from 'zod';
import requireAuth from '../middlewares/requireAuth.js';
import { validateBody, validateParams } from '../middlewares/zodValidate.js';
import prisma from '../lib/prisma.js';
import { sendSuccess } from '../lib/response.js';
import { DEFAULT_CATEGORY_NAME } from '../lib/constants.js';

const router = express.Router();

const idParamsSchema = z.object({ id: z.uuid() });

// categories 陣列採嚴格驗證：任一元素不是 trim 後非空字串就整個請求 400，
// 不再由 normalizeCategoryNames 靜默過濾髒資料（去重仍留在那邊處理）。
const createGifBodySchema = z.object({
  name: z.string().trim().min(1, 'name is required'),
  gifUrl: z.string().trim().min(1, 'gifUrl is required'),
  categories: z.array(z.string().trim().min(1, 'category name must not be blank')).optional()
});

const updateGifBodySchema = z.object({
  name: z.string().trim().min(1, 'name must not be empty').optional(),
  gifUrl: z.string().trim().min(1, 'gifUrl must not be empty').optional(),
  isPublished: z.boolean().optional(),
  categories: z.array(z.string().trim().min(1, 'category name must not be blank')).optional()
});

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
