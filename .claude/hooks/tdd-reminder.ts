// PreToolUse 훅: .ts/.tsx 파일을 생성·수정하기 직전에 TDD 규칙(.claude/rules/tdd.md) 준수 여부를 에이전트에게 다시 확인시킨다.
// 차단하지 않고(exit 0) additionalContext로 리마인더 프롬프트만 주입한다. 실행: bun .claude/hooks/tdd-reminder.ts

export function isTsFile(filePath: string): boolean {
  return /\.(ts|tsx)$/i.test(filePath)
}

export function isTestFile(filePath: string): boolean {
  return /\.test\.(ts|tsx)$/i.test(filePath)
}

export function buildReminder(filePath: string): string {
  const target = isTestFile(filePath) ? '테스트 파일' : '프로덕션 코드'
  return [
    `[TDD 리마인더] ${filePath} (${target})을(를) 작성/수정하려 합니다. .claude/rules/tdd.md 규칙을 지키고 있는지 먼저 확인하세요.`,
    '1. 이 변경은 TDD 적용 대상입니까? (비즈니스 로직, API, 유틸/순수 함수, 버그 수정은 필수 / 타입·설정·순수 UI는 불필요 / 모호하면 적용)',
    '2. RED: 이 동작을 검증하는 실패 테스트를 먼저 작성하고, "기능 미구현"으로 실패하는 것을 실제로 실행해 확인했습니까?',
    '3. GREEN: 테스트를 통과시키는 최소한의 코드만 작성합니까? (YAGNI, 전체 테스트 실행)',
    '4. REFACTOR: 새 동작 추가 없이 모든 테스트가 green인 상태에서만 정리합니까?',
    '5. 테스트보다 프로덕션 코드를 먼저 작성했다면 그 코드를 삭제하고 RED부터 다시 시작하세요.',
  ].join('\n')
}

async function main() {
  let filePath = ''
  try {
    const input = JSON.parse(await Bun.stdin.text())
    filePath = String(input?.tool_input?.file_path ?? '')
  } catch {
    process.exit(0)
  }

  if (!isTsFile(filePath)) process.exit(0)

  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        additionalContext: buildReminder(filePath),
      },
    }),
  )
}

if (import.meta.main) await main()
