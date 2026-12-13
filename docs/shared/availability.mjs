const preview = new Set(['kotlin', 'dart', 'python', 'csharp'])

export function sdkNotice(platform) {
  return preview.has(platform) ? 'This SDK is in preview. Use Supabase RPC today.' : ''
}
