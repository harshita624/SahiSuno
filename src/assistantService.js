const endpoint = process.env.EXPO_PUBLIC_ASSISTANT_API_URL || '';

export const isAssistantConfigured = () => Boolean(endpoint);

export async function askAssistant({ question, language, conversation = [], image }) {
  if (!endpoint) return null;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, language, conversation: conversation.slice(-10), image: image || undefined }),
  });
  if (!response.ok) throw new Error(`Assistant request failed (${response.status}).`);
  const result = await response.json();
  return result.answer || result.message || null;
}
