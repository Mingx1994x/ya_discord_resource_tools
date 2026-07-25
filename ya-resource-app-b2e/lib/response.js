// 統一成功回應 envelope：{ status: 'success' }，若有 data 則帶上 data 欄位。
// data 一律巢狀在原本的資源鍵下（例如 { favorite } 而非攤平），維持既有慣例。
function sendSuccess(res, data, statusCode = 200) {
  const body = { status: 'success' };
  if (data !== undefined) {
    body.data = data;
  }
  res.status(statusCode).json(body);
}

export { sendSuccess };
