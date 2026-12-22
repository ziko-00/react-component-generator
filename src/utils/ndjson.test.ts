import { describe, it, expect } from 'vitest';
import { createNdjsonParser } from './ndjson';

describe('createNdjsonParser', () => {
  it('완성된 줄을 JSON 객체로 반환한다', () => {
    const parse = createNdjsonParser();
    expect(parse('{"a":1}\n{"a":2}\n')).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('청크 경계에 걸친 줄은 다음 청크와 합쳐 파싱한다', () => {
    const parse = createNdjsonParser();
    expect(parse('{"a"')).toEqual([]);
    expect(parse(':1}\n')).toEqual([{ a: 1 }]);
  });
});
