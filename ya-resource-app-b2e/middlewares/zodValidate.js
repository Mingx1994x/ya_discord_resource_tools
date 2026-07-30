import createError from 'http-errors';

// 把 ZodError 的 issues 陣列轉成單一可讀字串，交給 createError(400, ...)，
// 讓驗證失敗跟其他手動 next(createError(400, ...)) 走同一種錯誤形狀
// （目前唯一的錯誤描述欄位是 message，沒有自訂機器可讀錯誤碼）。
function formatIssues(issues) {
  return issues
    .map(function (issue) {
      const path = issue.path.join('.');
      return path ? path + ': ' + issue.message : issue.message;
    })
    .join('; ');
}

function validateBody(schema) {
  return function (req, res, next) {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(createError(400, formatIssues(result.error.issues)));
    }
    req.body = result.data;
    next();
  };
}

function validateParams(schema) {
  return function (req, res, next) {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return next(createError(400, formatIssues(result.error.issues)));
    }
    req.params = result.data;
    next();
  };
}

export { validateBody, validateParams };
