// PreToolUse 훅: `git commit` 실행 전에 전체 테스트를 돌리고, 하나라도 실패하면 exit 2로 도구 호출을 차단한다.
// stdin으로 훅 입력(JSON)을 받는다. 실행: bun .claude/hooks/pre-commit-test.ts

export function isGitCommit(command: string): boolean {
  return /(^|[\s;&|(])git\s+(?:-[^\s]+\s+)*commit(\s|$)/.test(command)
}

async function main() {
  let command = ''
  try {
    const input = JSON.parse(await Bun.stdin.text())
    command = String(input?.tool_input?.command ?? '')
  } catch {
    process.exit(0) // 입력을 해석할 수 없으면 커밋과 무관한 호출로 본다
  }

  if (!isGitCommit(command)) process.exit(0)

  const result = Bun.spawnSync(['bun', 'run', 'test'], {
    cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
    stdout: 'pipe',
    stderr: 'pipe',
  })

  if (result.exitCode === 0) process.exit(0)

  const output = `${result.stdout}\n${result.stderr}`.split('\n').slice(-40).join('\n')
  console.error(
    `🚫 테스트가 실패하여 커밋을 차단했습니다. 모든 테스트를 통과시킨 뒤 다시 커밋하세요.\n\n${output}`,
  )
  process.exit(2)
}

if (import.meta.main) await main()
