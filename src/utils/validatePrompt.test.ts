import { describe, it, expect } from 'vitest';
import { validatePrompt, MAX_PROMPT_LENGTH } from './validatePrompt';

describe('validatePrompt', () => {
  it('정확히 500자이면 유효하다', () => {
    const result = validatePrompt('가'.repeat(MAX_PROMPT_LENGTH));
    expect(result.valid).toBe(true);
    expect(result.length).toBe(500);
    expect(result.error).toBeUndefined();
  });

  it('501자이면 유효하지 않고 에러 메시지를 반환한다', () => {
    const result = validatePrompt('가'.repeat(MAX_PROMPT_LENGTH + 1));
    expect(result.valid).toBe(false);
    expect(result.length).toBe(501);
    expect(result.error).toBe('프롬프트는 500자 이하로 입력해주세요.');
  });

  it('앞뒤 공백은 길이에서 제외한다', () => {
    const result = validatePrompt(`  ${'가'.repeat(MAX_PROMPT_LENGTH)}  `);
    expect(result.valid).toBe(true);
    expect(result.length).toBe(500);
  });
});
