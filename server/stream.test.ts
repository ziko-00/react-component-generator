import { describe, it, expect } from 'vitest';
import { createSSEParser, anthropicDelta, googleDelta } from './stream';

describe('createSSEParser', () => {
  it('완성된 이벤트의 data 페이로드를 반환한다', () => {
    const parse = createSSEParser();
    expect(parse('data: {"a":1}\n\ndata: {"a":2}\n\n')).toEqual(['{"a":1}', '{"a":2}']);
  });

  it('청크 경계에 걸친 이벤트는 완성될 때까지 버퍼링한다', () => {
    const parse = createSSEParser();
    expect(parse('data: {"a"')).toEqual([]);
    expect(parse(':1}\n\n')).toEqual(['{"a":1}']);
  });

  it('CRLF 구분자와 event: 줄을 처리한다', () => {
    const parse = createSSEParser();
    expect(parse('event: content_block_delta\r\ndata: x\r\n\r\n')).toEqual(['x']);
  });
});

describe('createSSEParser 경계 처리', () => {
  it('\\r과 \\n이 청크 경계에서 갈라져도 이벤트를 놓치지 않는다', () => {
    const parse = createSSEParser();
    expect(parse('data: a\r\n\r')).toEqual([]);
    expect(parse('\ndata: b\r\n\r\n')).toEqual(['a', 'b']);
  });
});

describe('anthropicDelta', () => {
  it('text_delta 이벤트에서 텍스트를 꺼낸다', () => {
    const data = JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'const' } });
    expect(anthropicDelta(data)).toBe('const');
  });

  it('텍스트가 없는 이벤트는 빈 문자열을 반환한다', () => {
    expect(anthropicDelta(JSON.stringify({ type: 'message_start' }))).toBe('');
  });

  it('overloaded_error는 503 안내로 매핑될 수 있게 503을 포함해 던진다', () => {
    const data = JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    expect(() => anthropicDelta(data)).toThrow('503');
  });

  it('알 수 없는 error 이벤트는 업스트림 원문 대신 고정 안내 문구를 던진다', () => {
    const data = JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'internal detail xyz' } });
    expect(() => anthropicDelta(data)).toThrow('모델 응답 중 오류가 발생했습니다');
    expect(() => anthropicDelta(data)).not.toThrow(/xyz/);
  });

  it('stop_reason이 max_tokens면 잘림 에러를 던진다', () => {
    const data = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } });
    expect(() => anthropicDelta(data)).toThrow('너무 길어');
  });

  it('정상 종료 stop_reason은 빈 문자열을 반환한다', () => {
    const data = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn' } });
    expect(anthropicDelta(data)).toBe('');
  });
});

describe('googleDelta', () => {
  it('candidates의 parts 텍스트를 이어 붙인다', () => {
    const data = JSON.stringify({ candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }] });
    expect(googleDelta(data)).toBe('ab');
  });

  it('MAX_TOKENS로 끝나면 에러를 던진다', () => {
    const data = JSON.stringify({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'x' }] } }] });
    expect(() => googleDelta(data)).toThrow('너무 길어');
  });
});
