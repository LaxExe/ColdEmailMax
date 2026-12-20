import { detectConfiguredProvider } from './_ai';
import { handleOptions, jsonResponse } from './_cors';

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptions(request);
}

export async function GET(request: Request): Promise<Response> {
  const aiProvider = detectConfiguredProvider();
  return jsonResponse(request, {
    ok: true,
    aiProvider,
    configured: aiProvider !== null,
  });
}
