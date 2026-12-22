/**
 * The API answers every error with `{ statusCode, code, message, details? }`.
 * `code` is the stable identifier the interface branches on; `message` is
 * written for people, in English.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** The field-by-field messages of a rejected request body. */
  get fieldErrors(): string[] {
    return Array.isArray(this.details)
      ? this.details.filter((d): d is string => typeof d === 'string')
      : [];
  }
}

/** The request never reached the API, or the answer was not readable. */
export class NetworkError extends Error {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'NetworkError';
    this.cause = cause;
  }
}

const MESSAGES: Record<string, string> = {
  // Validation and generic failures
  BAD_REQUEST: '请求内容有误，请检查后重试',
  UNAUTHORIZED: '登录状态已失效，请重新登录',
  FORBIDDEN: '没有权限执行该操作',
  NOT_FOUND: '没有找到对应的内容',
  CONFLICT: '操作与当前状态冲突',
  PAYLOAD_TOO_LARGE: '文件太大，请压缩后再试',
  UNSUPPORTED_MEDIA_TYPE: '文件格式不支持',
  UNPROCESSABLE_ENTITY: '请求内容无法处理',
  TOO_MANY_REQUESTS: '操作太频繁，请稍后再试',
  INTERNAL_ERROR: '服务器出错了，请稍后再试',
  BAD_GATEWAY: '服务暂时不可用，请稍后再试',
  SERVICE_UNAVAILABLE: '服务暂时不可用，请稍后再试',
  GATEWAY_TIMEOUT: '服务响应超时，请稍后再试',

  // Auth
  INVALID_CREDENTIALS: '邮箱或密码不正确',
  EMAIL_TAKEN: '该邮箱已经注册过了',
  USER_NOT_FOUND: '账号不存在',

  // The database
  UNIQUE_VIOLATION: '已经有同样的记录了',
  FOREIGN_KEY_VIOLATION: '引用的记录不存在',
  DATABASE_ERROR: '数据库出错了，请稍后再试',

  // Grammar items
  GRAMMAR_ITEM_NOT_FOUND: '语法条目不存在',
  IMPORT_INVALID_JSON: '文件不是合法的 JSON',
  IMPORT_INVALID_CSV: '文件不是合法的 CSV',
  IMPORT_TOO_LARGE: '一次导入的条目太多',

  // Review
  CARD_NOT_FOUND: '复习卡片不存在',
  CARD_STAGE_CHANGED: '这张卡片已经复习过了，请刷新后重试',

  // Exercises
  EXERCISE_NOT_FOUND: '练习题不存在',

  // Mistakes
  MISTAKE_NOT_FOUND: '错题不存在',

  // AI
  AI_NOT_CONFIGURED: '大模型还没有配置，暂时无法使用',
  AI_INVALID_OUTPUT: '模型返回的内容无法使用，请重试',
  AI_AUTH_FAILED: '模型服务拒绝了 API Key，请检查配置',
  AI_RATE_LIMITED: '模型服务正在限流，请一分钟后重试',
  AI_UNAVAILABLE: '模型服务暂时不可用，请稍后再试',
  AI_MISCONFIGURED: '模型服务配置有误',
};

/** The request was cancelled by the learner, which is not a failure. */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

/** The Chinese wording for an error, falling back to the API's own message. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return MESSAGES[error.code] ?? error.message;
  }
  if (error instanceof NetworkError) {
    return '无法连接服务器，请检查网络后重试';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return '出了点问题，请稍后再试';
}

/** The messages of the fields a rejected body named, keyed by field name. */
export function fieldErrorMap(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) {
    return {};
  }
  const map: Record<string, string> = {};
  for (const detail of error.details) {
    if (typeof detail !== 'string') continue;
    // The validation pipe names the field before the message: "email: Invalid email".
    const match = /^([A-Za-z][\w.]*)\s*[:：]\s*(.+)$/.exec(detail);
    if (match?.[1] && match[2]) {
      map[match[1]] = match[2];
    }
  }
  return map;
}
