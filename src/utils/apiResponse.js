export class ApiResponse {
  /**
   * Send a successful JSON response
   * @param {object} res Express response object
   * @param {string} message Description of the success status
   * @param {object} [data={}] Response data payload
   * @param {number} [statusCode=200] HTTP status code
   */
  static success(res, message, data = {}, statusCode = 200) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
    });
  }

  /**
   * Send an error JSON response
   * @param {object} res Express response object
   * @param {string} message General error message
   * @param {number} [statusCode=500] HTTP status code
   * @param {any} [errors=null] Field validation or detailed error parameters
   */
  static error(res, message, statusCode = 500, errors = null) {
    const responseBody = {
      success: false,
      message,
    };
    if (errors) {
      responseBody.errors = errors;
    }
    return res.status(statusCode).json(responseBody);
  }
}
export default ApiResponse;
