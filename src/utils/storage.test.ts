import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadFromStorage, saveToStorage } from './storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('저장한 값을 JSON으로 다시 읽어온다', () => {
    saveToStorage('k', { a: 1, list: ['x'] });
    expect(loadFromStorage('k', null)).toEqual({ a: 1, list: ['x'] });
  });

  it('저장된 값이 없으면 fallback을 반환한다', () => {
    expect(loadFromStorage('missing', 'default')).toBe('default');
  });

  it('저장된 값이 깨진 JSON이면 fallback을 반환한다', () => {
    localStorage.setItem('k', '{broken');
    expect(loadFromStorage('k', 'default')).toBe('default');
  });

  it('revive 함수로 읽은 값을 변환한다', () => {
    saveToStorage('k', '2026-01-02T03:04:05.000Z');
    const value = loadFromStorage('k', null, (raw) => new Date(raw as string));
    expect(value).toEqual(new Date('2026-01-02T03:04:05.000Z'));
  });

  it('revive가 예외를 던지면 fallback을 반환한다', () => {
    saveToStorage('k', 'not-a-provider');
    const value = loadFromStorage('k', 'google', () => {
      throw new Error('invalid');
    });
    expect(value).toBe('google');
  });

  it('저장 공간이 가득 차 setItem이 실패해도 예외를 던지지 않는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    expect(() => saveToStorage('k', 'v')).not.toThrow();
  });
});
