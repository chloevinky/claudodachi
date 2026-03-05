const Anthropic = require('@anthropic-ai/sdk');
const { getSetting } = require('../memory/messages');

let client = null;

function getClient() {
  const apiKey = getSetting('api_key');
  if (!apiKey) throw new Error('API key not configured');
  if (!client || client._apiKey !== apiKey) {
    client = new Anthropic({ apiKey });
    client._apiKey = apiKey;
  }
  return client;
}

async function streamChat(systemPrompt, messages, onChunk) {
  const anthropic = getClient();
  let fullText = '';

  const stream = await anthropic.messages.stream({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 300,
    system: systemPrompt,
    messages: messages.map(m => ({ role: m.role, content: m.content }))
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      fullText += event.delta.text;
      if (onChunk) onChunk(event.delta.text);
    }
  }

  return fullText;
}

async function callApi(systemPrompt, messages) {
  const anthropic = getClient();
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    system: systemPrompt,
    messages: messages.map(m => ({ role: m.role, content: m.content }))
  });
  return response.content[0].text;
}

async function callApiWithImage(systemPrompt, imageBase64, prompt) {
  const anthropic = getClient();
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 200,
    system: systemPrompt,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'image',
          source: { type: 'base64', media_type: 'image/png', data: imageBase64 }
        },
        { type: 'text', text: prompt }
      ]
    }]
  });
  return response.content[0].text;
}

module.exports = { streamChat, callApi, callApiWithImage };
