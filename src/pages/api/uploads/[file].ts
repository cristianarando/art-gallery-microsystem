import fs from 'node:fs/promises';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { getUploadsDir } from '../../../lib/db';

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

export const GET: APIRoute = async ({ params }) => {
  const rawName = params.file || '';
  const safeName = path.basename(rawName);
  if (!safeName || safeName !== rawName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return new Response('Invalid filename', { status: 400 });
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return new Response('Unsupported file type', { status: 400 });
  }

  const filePath = path.join(getUploadsDir(), safeName);
  try {
    const data = await fs.readFile(filePath);
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Resource-Policy': 'cross-origin'
      }
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
};
