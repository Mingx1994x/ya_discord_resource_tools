import { z } from 'zod';
import { registry } from './registry.js';

const SuccessStatusSchema = z.literal('success');

function successResponseSchema(name, dataSchema) {
  return registry.register(name, z.object({
    status: SuccessStatusSchema,
    data: dataSchema
  }));
}

const NoDataSuccessResponseSchema = registry.register('NoDataSuccessResponse', z.object({
  status: SuccessStatusSchema
}));

const FailedResponseSchema = registry.register('FailedResponse', z.object({
  status: z.literal('failed'),
  message: z.string().openapi({ example: 'name is required' })
}));

const ErrorResponseSchema = registry.register('ErrorResponse', z.object({
  status: z.literal('error'),
  message: z.string().openapi({ example: 'Internal Server Error' })
}));

const UserSchema = registry.register('User', z.object({
  id: z.uuid(),
  discordId: z.string().openapi({ example: '123456789012345678' }),
  username: z.string(),
  discriminator: z.string().nullable(),
  globalName: z.string().nullable(),
  avatar: z.string().nullable(),
  email: z.string().nullable(),
  role: z.string().openapi({ example: 'user' }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
}));

const GifSchema = registry.register('Gif', z.object({
  id: z.uuid(),
  name: z.string(),
  gifUrl: z.string(),
  isPublished: z.boolean(),
  isBlocked: z.boolean(),
  creatorId: z.uuid(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
}));

const CategorySchema = registry.register('Category', z.object({
  id: z.uuid(),
  name: z.string(),
  userId: z.uuid(),
  isDefault: z.boolean(),
  createdAt: z.iso.datetime()
}));

const GifFavoriteSchema = registry.register('GifFavorite', z.object({
  id: z.uuid(),
  userId: z.uuid(),
  gifId: z.uuid(),
  addedAt: z.iso.datetime(),
  gif: GifSchema,
  categories: z.array(CategorySchema)
}));

const UserSuccessResponseSchema = successResponseSchema('UserSuccessResponse', z.object({ user: UserSchema }));
const GifFavoriteSuccessResponseSchema = successResponseSchema('GifFavoriteSuccessResponse', z.object({ favorite: GifFavoriteSchema }));
const GifFavoriteListSuccessResponseSchema = successResponseSchema('GifFavoriteListSuccessResponse', z.object({ favorites: z.array(GifFavoriteSchema) }));
const CategoryListSuccessResponseSchema = successResponseSchema('CategoryListSuccessResponse', z.object({ categories: z.array(CategorySchema) }));
const CategorySuccessResponseSchema = successResponseSchema('CategorySuccessResponse', z.object({ category: CategorySchema }));

export {
  NoDataSuccessResponseSchema,
  FailedResponseSchema,
  ErrorResponseSchema,
  UserSchema,
  GifSchema,
  CategorySchema,
  GifFavoriteSchema,
  UserSuccessResponseSchema,
  GifFavoriteSuccessResponseSchema,
  GifFavoriteListSuccessResponseSchema,
  CategoryListSuccessResponseSchema,
  CategorySuccessResponseSchema
};
