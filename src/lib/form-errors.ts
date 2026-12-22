import type { FieldValues, UseFormSetError } from 'react-hook-form';

import { ApiError, errorMessage, fieldErrorMap } from './api-error';

/**
 * Puts the complaints of a rejected request on the form: the message of each
 * field the API named on that field, and the rest on the form itself.
 */
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): void {
  const fields = fieldErrorMap(error);
  let named = 0;
  for (const [name, message] of Object.entries(fields)) {
    setError(name as never, { type: 'server', message });
    named += 1;
  }
  if (named === 0 || !(error instanceof ApiError)) {
    setError('root' as never, { type: 'server', message: errorMessage(error) });
  }
}
