// 줄 단위 JSON(NDJSON) 스트림을 청크 단위로 파싱한다. 줄이 청크 경계에 걸리면 버퍼링한다.
export function createNdjsonParser(): (chunk: string) => unknown[] {
  let buffer = '';

  return (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    return lines.filter((line) => line.trim()).map((line) => JSON.parse(line));
  };
}
