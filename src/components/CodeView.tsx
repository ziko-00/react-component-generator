import { useEffect, useRef, useState } from 'react';

interface CodeViewProps {
  code: string;
  streaming?: boolean;
}

export function CodeView({ code, streaming = false }: CodeViewProps) {
  const [copied, setCopied] = useState(false);
  const blockRef = useRef<HTMLPreElement>(null);

  // 스트리밍 중에는 새로 생성되는 코드가 보이도록 맨 아래로 따라간다.
  useEffect(() => {
    if (streaming && blockRef.current) {
      blockRef.current.scrollTop = blockRef.current.scrollHeight;
    }
  }, [code, streaming]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="code-panel">
      <div className="panel-header">
        <h3>{streaming ? '코드 생성 중...' : '코드'}</h3>
        <button className="btn-copy" onClick={handleCopy} disabled={streaming}>
          {copied ? '복사됨!' : '복사'}
        </button>
      </div>
      <pre className="code-block" ref={blockRef}>
        <code>{code}</code>
        {streaming && <span className="stream-cursor" aria-hidden="true" />}
      </pre>
    </div>
  );
}
