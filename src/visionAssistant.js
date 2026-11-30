const endpoint = process.env.EXPO_PUBLIC_VISION_API_URL || '';

export const isVisionAssistantConfigured = () => Boolean(endpoint);

export async function analyzeScreen({ image, question, language }) {
  if (!endpoint) return null;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image, question, language }),
  });
  if (!response.ok) throw new Error(`Screen analysis failed (${response.status}).`);
  const result = await response.json();
  return result.answer || result.message || null;
}
