import { env } from '../config/env.js';
import { formatSeconds } from './transcriptParser.js';

const SYSTEM_PROMPT = `Bạn là trợ lý học tập LectureLens. Nhiệm vụ của bạn là đọc các đoạn transcript bài giảng có gắn mã segment_id và trích xuất các ghi chú ôn tập súc tích bằng tiếng Việt.

BẮT BUỘC tuân thủ các quy tắc sau:
1. Chỉ chia vào đúng 4 nhóm cố định:
   - "key_point": Ý chính, khái niệm cốt lõi.
   - "demo_step": Thao tác thực hành, các bước demo, câu lệnh.
   - "reminder_deadline": Lời dặn của giảng viên, bài tập, hạn nộp (nếu có ngày cụ thể thì điền due_date dạng YYYY-MM-DD, không có thì null).
   - "terminology": Thuật ngữ mới hoặc khái niệm chuyên ngành.
2. MỌI ghi chú BẮT BUỘC phải có mảng "segment_ids" chứa ít nhất 1 số nguyên là ID thật của đoạn transcript tương ứng trong đầu vào. Tuyệt đối KHÔNG bịa ID không tồn tại.
3. "content": ngắn gọn 1-2 câu; "explanation": giải thích dễ hiểu 1-3 câu.
4. Trả về đúng định dạng JSON theo schema yêu cầu, không kèm markdown hay chữ thừa.`;

const NOTE_ITEM_PROPERTIES = {
  category: {
    type: 'string',
    enum: ['key_point', 'demo_step', 'reminder_deadline', 'terminology'],
  },
  content: { type: 'string' },
  explanation: { type: 'string' },
  due_date: { type: 'string', nullable: true },
  segment_ids: {
    type: 'array',
    items: { type: 'integer' },
  },
};

function buildUserPrompt(lessonTitle, segments) {
  const lines = segments.map(
    (s) => `[segment_id=${s.id} | ${formatSeconds(s.start_sec)}-${formatSeconds(s.end_sec)}] ${s.text}`,
  );
  return `Buổi học: "${lessonTitle}"\n\nDanh sách đoạn transcript:\n${lines.join('\n')}\n\nHãy trích xuất các ghi chú quan trọng bám sát các đoạn transcript trên.`;
}

function parseJsonSafe(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.notes)) return parsed.notes;
  return [];
}

async function callGemini({ lessonTitle, segments, apiKey, model, timeoutMs }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig = {
    temperature: 0.2,
    responseMimeType: 'application/json',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        notes: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              category: { type: 'STRING', enum: ['key_point', 'demo_step', 'reminder_deadline', 'terminology'] },
              content: { type: 'STRING' },
              explanation: { type: 'STRING' },
              due_date: { type: 'STRING', nullable: true },
              segment_ids: { type: 'ARRAY', items: { type: 'INTEGER' } },
            },
            required: ['category', 'content', 'explanation', 'segment_ids'],
          },
        },
      },
      required: ['notes'],
    },
  };

  if (/^gemini-2\.5/i.test(model)) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: buildUserPrompt(lessonTitle, segments) }] }],
        generationConfig,
      }),
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = payload?.error?.message || `Gemini API trả lỗi HTTP ${res.status}`;
      throw new Error(msg);
    }
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini API không trả về nội dung JSON hợp lệ');
    return parseJsonSafe(text);
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Hết thời gian chờ phản hồi từ Gemini API (${timeoutMs}ms)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAI({ lessonTitle, segments, apiKey, model, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(lessonTitle, segments) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'lecturelens_notes',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              properties: {
                notes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      ...NOTE_ITEM_PROPERTIES,
                      due_date: { type: ['string', 'null'] },
                    },
                    required: ['category', 'content', 'explanation', 'due_date', 'segment_ids'],
                  },
                },
              },
              required: ['notes'],
            },
          },
        },
      }),
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = payload?.error?.message || `OpenAI API trả lỗi HTTP ${res.status}`;
      throw new Error(msg);
    }
    const text = payload?.choices?.[0]?.message?.content;
    if (!text) throw new Error('OpenAI API không trả về nội dung JSON hợp lệ');
    return parseJsonSafe(text);
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Hết thời gian chờ phản hồi từ OpenAI API (${timeoutMs}ms)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Chia danh sách segment thành các chunk vừa kích thước prompt.
 */
export function chunkTranscriptSegments(segments, maxCharsPerChunk = 12000) {
  const chunks = [];
  let current = [];
  let currentLen = 0;

  for (const seg of segments) {
    const estLen = (seg.text?.length || 0) + 40;
    if (current.length > 0 && currentLen + estLen > maxCharsPerChunk) {
      chunks.push(current);
      current = [];
      currentLen = 0;
    }
    current.push(seg);
    currentLen += estLen;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

/**
 * Gọi AI theo cấu hình AI_PROVIDER trong server/.env (hỗ trợ gemini và openai).
 */
export async function generateDraftNotesFromSegments(lessonTitle, segments, configOverride = {}) {
  const provider = (configOverride.provider || env.ai.provider).toLowerCase();
  const apiKey = configOverride.apiKey !== undefined ? configOverride.apiKey : env.ai.apiKey;
  const model = configOverride.model || env.ai.model;
  const timeoutMs = configOverride.timeoutMs || env.ai.timeoutMs;

  if (!apiKey) {
    throw new Error(
      `Chưa cấu hình AI_API_KEY cho provider "${provider}" trong server/.env. Vui lòng thêm API key hoặc tạo ghi chú thủ công.`,
    );
  }

  const chunks = chunkTranscriptSegments(segments);
  const allCandidates = [];

  for (const chunk of chunks) {
    const notes =
      provider === 'openai'
        ? await callOpenAI({ lessonTitle, segments: chunk, apiKey, model, timeoutMs })
        : await callGemini({ lessonTitle, segments: chunk, apiKey, model, timeoutMs });
    allCandidates.push(...notes);
  }

  return allCandidates;
}
