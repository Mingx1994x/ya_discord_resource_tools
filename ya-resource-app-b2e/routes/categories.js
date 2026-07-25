import express from 'express';
import createError from 'http-errors';
import { z } from 'zod';
import requireAuth from '../middlewares/requireAuth.js';
import { validateParams } from '../middlewares/zodValidate.js';
import prisma from '../lib/prisma.js';
import { sendSuccess } from '../lib/response.js';

const router = express.Router();

const idParamsSchema = z.object({ id: z.uuid() });

// 列出目前使用者名下所有分類（供前端下拉/自動完成既有分類名稱使用）
router.get('/', requireAuth, function (req, res, next) {
  const userId = req.user.sub;

  prisma.category.findMany({
    where: { userId: userId },
    orderBy: { name: 'asc' }
  }).then(function (categories) {
    sendSuccess(res, { categories: categories });
  }).catch(next);
});

// 把指定分類設為目前使用者的預設分類（新增/編輯 GIF 沒帶分類時的 fallback）。
// 一個使用者同時間只會有一個預設分類，設定新的會自動取消原本那筆。
router.patch('/:id/default', requireAuth, validateParams(idParamsSchema), function (req, res, next) {
  const userId = req.user.sub;
  const categoryId = req.params.id;

  prisma.category.findUnique({ where: { id: categoryId } })
    .then(function (category) {
      if (!category) return next(createError(404, 'Category not found'));
      if (category.userId !== userId) return next(createError(403, 'Not the owner of this category'));

      return prisma.$transaction(function (tx) {
        return tx.category.updateMany({
          where: { userId: userId, isDefault: true },
          data: { isDefault: false }
        }).then(function () {
          return tx.category.update({
            where: { id: categoryId },
            data: { isDefault: true }
          });
        });
      }).then(function (updatedCategory) {
        sendSuccess(res, { category: updatedCategory });
      });
    })
    .catch(next);
});

export default router;
