// 업스트림 스트리밍 응답(SSE)을 해석하는 순수 함수들. 부수효과가 없어 단위 테스트가 가능하다.

/**
 * SSE 청크를 받아 완성된 이벤트의 data 페이로드 목록을 돌려주는 파서를 만든다.
 * 청크 경계에 걸친 이벤트는 내부 버퍼에 보관했다가 완성되면 반환한다.
 */
export function createSSEParser(): (chunk: string) => string[] {
  let buffer = '';

  return (chunk) => {
    // 청크 경계에서 \r과 \n이 갈라질 수 있으므로 버퍼 전체를 정규화한다.
    buffer = (buffer + chunk).replace(/\r\n/g, '\n');
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    const payloads: string[] = [];
    for (const event of events) {
      const data = event
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n');
      if (data) payloads.push(data);
    }
    return payloads;
  };
}

/** Anthropic 스트림 이벤트에서 텍스트 조각을 꺼낸다. error 이벤트는 던진다. */
export function anthropicDelta(data: string): string {
  const event = JSON.parse(data) as {
    type: string;
    delta?: { type?: string; text?: string; stop_reason?: string };
    error?: { type?: string; message?: string };
  };

  if (event.type === 'error') {
    // 스트림 도중 에러도 연결 단계와 같은 503/429 안내로 매핑되도록 상태 코드를 담는다.
    if (event.error?.type === 'overloaded_error') throw new Error('Claude API error: 503');
    if (event.error?.type === 'rate_limit_error') throw new Error('Claude API error: 429');
    // 업스트림 원문은 사용자에게 노출하지 않고 서버 로그에만 남긴다.
    console.error('Claude stream error:', event.error?.type, event.error?.message);
    throw new Error('모델 응답 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
  }
  if (event.type === 'message_delta' && event.delta?.stop_reason === 'max_tokens') {
    throw new Error('생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.');
  }
  if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
    return event.delta.text ?? '';
  }
  return '';
}

/** Gemini 스트림 청크에서 텍스트 조각을 꺼낸다. 토큰 한도로 잘리면 던진다. */
export function googleDelta(data: string): string {
  const chunk = JSON.parse(data) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  };

  const candidate = chunk.candidates?.[0];
  if (candidate?.finishReason === 'MAX_TOKENS') {
    throw new Error('생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.');
  }
  return candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
}
