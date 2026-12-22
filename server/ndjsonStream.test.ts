import { describe, it, expect, vi } from 'vitest';
import { toErrorResponse, toNdjsonStream } from './ndjsonStream';

const encoder = new TextEncoder();
const extract = (data: string) => (JSON.parse(data) as { t: string }).t;
const sse = (t: string) => encoder.encode(`data: ${JSON.stringify({ t })}\n\n`);

function upstreamOf(chunks: Uint8Array[], opts: { close?: boolean; onCancel?: () => void } = {}) {
  const { close = true, onCancel } = opts;
  return {
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        if (close) controller.close();
      },
      cancel() {
        onCancel?.();
      },
    }),
  };
}

async function readEvents(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value);
  }
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

describe('toNdjsonStream', () => {
  it('delta를 순서대로 내보낸 뒤 정규화된 코드로 done을 보낸다', async () => {
    const upstream = upstreamOf([sse('```jsx\nconst Card = () => null;'), sse('\n```')]);

    const events = await readEvents(toNdjsonStream(upstream, extract));

    expect(events).toEqual([
      { type: 'delta', text: '```jsx\nconst Card = () => null;' },
      { type: 'delta', text: '\n```' },
      { type: 'done', code: 'const Card = () => null;\n\nrender(<Card />);' },
    ]);
  });

  it('응답이 비어 있으면 done 대신 error를 보낸다', async () => {
    const events = await readEvents(toNdjsonStream(upstreamOf([]), extract));

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('error');
  });

  it('델타 추출이 던지면 error 이벤트로 매핑하고 업스트림을 취소한다', async () => {
    const onCancel = vi.fn();
    const upstream = upstreamOf([sse('x')], { close: false, onCancel });
    const failing = () => {
      throw new Error('Claude API error: 503');
    };

    const events = await readEvents(toNdjsonStream(upstream, failing));

    expect(events).toEqual([
      { type: 'error', error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.' },
    ]);
    expect(onCancel).toHaveBeenCalled();
  });

  it('소비자가 취소하면 업스트림 reader를 취소하고 onCancel을 호출한다', async () => {
    const upstreamCancel = vi.fn();
    const onCancel = vi.fn();
    const upstream = upstreamOf([sse('x')], { close: false, onCancel: upstreamCancel });
    const stream = toNdjsonStream(upstream, extract, { onCancel });

    const reader = stream.getReader();
    await reader.read();
    await reader.cancel();

    expect(onCancel).toHaveBeenCalled();
    expect(upstreamCancel).toHaveBeenCalled();
  });
});

describe('toNdjsonStream 예외 경로', () => {
  it('업스트림 body가 없으면 내부 TypeError 대신 명시적인 에러를 던진다', () => {
    expect(() => toNdjsonStream({ body: null }, extract)).toThrow('본문이 비어 있습니다');
  });

  it('스트리밍 도중 타임아웃으로 read가 실패하면 시간 초과 안내를 error 이벤트로 보낸다', async () => {
    const upstream = {
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(sse('x'));
        },
        pull(controller) {
          controller.error(new DOMException('The operation timed out.', 'TimeoutError'));
        },
      }),
    };

    const events = await readEvents(toNdjsonStream(upstream, extract));

    expect(events.at(-1)).toEqual({
      type: 'error',
      error: '모델 응답 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.',
    });
  });
});

describe('toErrorResponse', () => {
  it('503이 포함된 메시지는 과부하 안내와 503으로 바꾼다', () => {
    expect(toErrorResponse(new Error('Gemini API error: 503'))).toEqual({
      message: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.',
      status: 503,
    });
  });

  it('429가 포함된 메시지는 요청 과다 안내와 429로 바꾼다', () => {
    expect(toErrorResponse(new Error('Claude API error: 429')).status).toBe(429);
  });

  it('타임아웃은 시간 초과 안내와 504로 바꾼다', () => {
    const err = new DOMException('The operation timed out.', 'TimeoutError');
    expect(toErrorResponse(err)).toEqual({
      message: '모델 응답 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.',
      status: 504,
    });
  });

  it('그 외 에러는 메시지를 그대로 두고 500으로 처리한다', () => {
    expect(toErrorResponse(new Error('boom'))).toEqual({ message: 'boom', status: 500 });
  });
});
