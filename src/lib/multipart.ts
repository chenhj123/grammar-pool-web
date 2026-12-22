/**
 * The body of a multipart request, built by hand.
 *
 * The browser's `FormData` would do the same, but building the body here
 * keeps the request identical in the browser and in the tests, and lets the
 * file name and the content type be stated exactly.
 */

export interface MultipartField {
  name: string;
  value: string;
}

export interface MultipartFile {
  /** The name of the field the file goes under. */
  field: string;
  filename: string;
  contentType: string;
  data: Uint8Array<ArrayBuffer>;
}

/** A quote in a file name would end the parameter it sits in. */
const safeName = (name: string): string => name.replace(/["\\]/g, '_');

function concat(chunks: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> {
  const length = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const result = new Uint8Array(new ArrayBuffer(length));
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export function buildMultipartBody(
  fields: MultipartField[],
  file?: MultipartFile,
): { body: Uint8Array<ArrayBuffer>; contentType: string } {
  const boundary = `----grammar-pool-${crypto.randomUUID()}`;
  const encoder = new TextEncoder();
  const chunks: Uint8Array<ArrayBuffer>[] = [];

  for (const field of fields) {
    chunks.push(
      encoder.encode(
        `--${boundary}\r\nContent-Disposition: form-data; name="${field.name}"\r\n\r\n${field.value}\r\n`,
      ),
    );
  }

  if (file) {
    chunks.push(
      encoder.encode(
        `--${boundary}\r\nContent-Disposition: form-data; name="${file.field}"; filename="${safeName(file.filename)}"\r\nContent-Type: ${file.contentType || 'application/octet-stream'}\r\n\r\n`,
      ),
    );
    chunks.push(file.data);
    chunks.push(encoder.encode('\r\n'));
  }

  chunks.push(encoder.encode(`--${boundary}--\r\n`));

  return {
    body: concat(chunks),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}
