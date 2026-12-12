import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { requireAdmin } from '../../lib/auth';
import { getUploadsDir, isVercelRuntime } from '../../lib/db';

const VERCEL_MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB on Vercel (under 4.5 MB body limit)
const PERSISTENT_MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB local / VPS

function detectImageExtension(buf: Uint8Array, mime: string): string | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }

  // Fallback check if browser sent mime (only allow safe raster formats)
  if (mime === 'image/jpeg' && buf[0] === 0xff) return 'jpg';
  return null;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return new Response(JSON.stringify({ error: 'Multipart form data expected.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return new Response(JSON.stringify({ error: 'No image file provided.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const isVercel = isVercelRuntime();
  const maxFileBytes = isVercel ? VERCEL_MAX_FILE_BYTES : PERSISTENT_MAX_FILE_BYTES;
  if (file.size <= 0 || file.size > maxFileBytes) {
    return new Response(
      JSON.stringify({
        error: `Image must be between 1 byte and ${isVercel ? 4 : 8} MB.`
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowedMimes.has(file.type)) {
    return new Response(
      JSON.stringify({ error: 'Only JPEG, PNG, and WebP artwork images are supported.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const ext = detectImageExtension(buffer, file.type);
  if (!ext) {
    return new Response(
      JSON.stringify({ error: 'Uploaded file signature is not a valid JPEG, PNG, or WebP.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  const uploadsDir = getUploadsDir();
  await fs.mkdir(uploadsDir, { recursive: true });

  const fileName = `artwork-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const targetPath = path.join(uploadsDir, fileName);
  await fs.writeFile(targetPath, buffer);

  return new Response(
    JSON.stringify({
      url: `/api/uploads/${fileName}`,
      fileName,
      bytes: buffer.byteLength
    }),
    {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    }
  );
};
