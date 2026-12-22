// 업스트림 SSE를 클라이언트용 NDJSON 이벤트로 변환하는 모듈. Bun.serve 같은 부수효과가 없어 테스트할 수 있다.
import { finalizeCode } from './generator';
import { createSSEParser } from './stream';

export function toErrorResponse(err: unknown): { message: string; status: number } {
  if ((err as { name?: string } | null)?.name === 'TimeoutError') {
    return { message: '모델 응답 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.', status: 504 };
  }

  const message = err instanceof Error ? err.message : 'Unknown error';
  if (message.includes('503')) {
    return { message: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.', status: 503 };
  }
  if (message.includes('429')) {
    return { message: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.', status: 429 };
  }
  return { message, status: 500 };
}

interface NdjsonStreamOptions {
  /** 소비자가 스트림을 취소했을 때 호출한다. 업스트림 fetch를 abort하는 데 쓴다. */
  onCancel?: () => void;
}

/** 업스트림 SSE를 읽어 NDJSON 이벤트(delta / done / error)로 변환한다. */
export function toNdjsonStream(
  upstream: { body: ReadableStream<Uint8Array> | null },
  extractDelta: (data: string) => string,
  { onCancel }: NdjsonStreamOptions = {},
): ReadableStream<Uint8Array> {
  if (!upstream.body) {
    throw new Error('모델 응답 본문이 비어 있습니다. 다시 시도해주세요.');
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();
  let cancelled = false;

  // 업스트림 연결이 열린 채 남지 않도록 어떤 종료 경로에서도 reader를 닫는다.
  const closeUpstream = () => reader.cancel().catch(() => {});

  return new ReadableStream({
    async start(controller) {
      // 클라이언트가 이미 끊었다면 enqueue/close가 던지므로 무시한다.
      const send = (event: object) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          cancelled = true;
        }
      };
      const parse = createSSEParser();
      let text = '';

      try {
        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;

          for (const data of parse(decoder.decode(value, { stream: true }))) {
            const delta = extractDelta(data);
            if (delta) {
              text += delta;
              send({ type: 'delta', text: delta });
            }
          }
        }
        if (!cancelled) send({ type: 'done', code: finalizeCode(text) });
      } catch (err) {
        send({ type: 'error', error: toErrorResponse(err).message });
      } finally {
        await closeUpstream();
        try {
          controller.close();
        } catch {
          // 이미 닫힘
        }
      }
    },
    cancel() {
      cancelled = true;
      onCancel?.();
      // 대기 중인 reader.read()를 즉시 풀어 업스트림 연결을 닫는다.
      return closeUpstream();
    },
  });
}
