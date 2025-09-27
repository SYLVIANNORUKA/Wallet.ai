const sendErrorResponse = (res, statusCode, message, status = false) => {
  return res.status(statusCode).json({ message, status });
};

const sendSuccessResponse = (res, message, data = null, status = true) => {
  const response = { message, status };
  if (data) response.data = data;
  return res.status(200).json(response);
};

module.exports = {
  sendErrorResponse,
  sendSuccessResponse,
};
