import 'dotenv/config';

import path from 'path';
import { fileURLToPath } from 'url';
import createError from 'http-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import logger from 'morgan';
import swaggerUi from 'swagger-ui-express';
import passport from './config/passport.js';

import indexRouter from './routes/index.js';
import testRouter from './routes/test.js';
import authRouter from './routes/auth.js';
import gifsRouter from './routes/gifs.js';
import categoriesRouter from './routes/categories.js';
import { openApiDocument } from './openapi/document.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'jade');

const frontendOrigin = new URL(process.env.REDIRECT_URL).origin;

app.use(logger('dev'));
app.use(cors({ origin: frontendOrigin, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(passport.initialize());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', indexRouter);
app.use('/test', testRouter);
app.use('/auth', authRouter);
app.use('/gifs', gifsRouter);
app.use('/categories', categoriesRouter);

app.get('/openapi.json', function (req, res) {
  res.json(openApiDocument);
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404, 'Route not found'));
});

// error handler
app.use(function (err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  const isServerError = status >= 500;

  if (isServerError) {
    console.error(err);
  }

  const message = isServerError && req.app.get('env') !== 'development'
    ? 'Internal Server Error'
    : err.message;

  res.status(status).json({
    status: isServerError ? 'error' : 'failed',
    message: message
  });
});

export default app;
