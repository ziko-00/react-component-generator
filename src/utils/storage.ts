/** localStorage에서 JSON 값을 읽는다. 값이 없거나 깨졌거나 revive가 실패하면 fallback을 반환한다. */
export function loadFromStorage<T>(
  key: string,
  fallback: T,
  revive?: (raw: unknown) => T,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return revive ? revive(parsed) : (parsed as T);
  } catch {
    return fallback;
  }
}

/** localStorage에 JSON으로 저장한다. 용량 초과 등으로 실패해도 앱을 멈추지 않는다. */
export function saveToStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 실패는 무시한다. 상태는 메모리에서 계속 동작한다.
  }
}
