import express from 'express';
import createError from 'http-errors';
import requireAuth from '../middlewares/requireAuth.js';
import { validateParams } from '../middlewares/zodValidate.js';
import prisma from '../lib/prisma.js';
import { sendSuccess } from '../lib/response.js';
import { idParamsSchema } from '../lib/schemas.js';
import { registry } from '../openapi/registry.js';
import { CategoryListSuccessResponseSchema, CategorySuccessResponseSchema, FailedResponseSchema } from '../openapi/schemas.js';

const router = express.Router();

registry.registerPath({
  method: 'get',
  path: '/categories',
  tags: ['Categories'],
  summary: '列出目前使用者名下所有分類（供前端下拉/自動完成既有分類名稱使用）',
  description: '預設分類（isDefault: true）排在最前面，其餘依名稱字母排序',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: '成功', content: { 'application/json': { schema: CategoryListSuccessResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
});

// 列出目前使用者名下所有分類（供前端下拉/自動完成既有分類名稱使用）
// 預設分類（isDefault）排在最前面，其餘依名稱字母排序
router.get('/', requireAuth, function (req, res, next) {
  const userId = req.user.sub;

  prisma.category.findMany({
    where: { userId: userId },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }]
  }).then(function (categories) {
    sendSuccess(res, { categories: categories });
  }).catch(next);
});

registry.registerPath({
  method: 'patch',
  path: '/categories/{id}/default',
  tags: ['Categories'],
  summary: '把指定分類設為目前使用者的預設分類（新增/編輯 GIF 沒帶分類時的 fallback）',
  description: '一個使用者同時間只會有一個預設分類，設定新的會自動取消原本那筆',
  security: [{ cookieAuth: [] }],
  request: { params: idParamsSchema },
  responses: {
    200: { description: '設定成功', content: { 'application/json': { schema: CategorySuccessResponseSchema } } },
    400: { description: ':id 非合法 UUID', content: { 'application/json': { schema: FailedResponseSchema } } },
    401: { description: '未登入', content: { 'application/json': { schema: FailedResponseSchema } } },
    403: { description: '不是這個分類的擁有者', content: { 'application/json': { schema: FailedResponseSchema } } },
    404: { description: '分類不存在', content: { 'application/json': { schema: FailedResponseSchema } } }
  }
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
