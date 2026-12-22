---
name: create-pr
description: 현재 브랜치의 커밋을 분석해 프로젝트 언어(en/kr)에 맞는 템플릿으로 GitHub Pull Request를 만든다. 서브 에이전트(fork)에서 실행된다. "PR 만들어줘", "풀리퀘 올려줘", "PR 생성", "create a pull request", "open a PR" 요청이나 작업을 마치고 리뷰를 요청하려는 맥락에서는 명시적으로 PR이라고 하지 않아도 이 스킬을 사용한다.
context: fork
---

# create-pr

현재 브랜치의 변경을 분석해 PR 템플릿을 채우고 `gh`로 Pull Request를 만든다. 이 스킬은 `context: fork`로 실행되므로 서브 에이전트가 끝까지 혼자 수행하고, 마지막에 PR URL과 요약만 메인 대화에 돌려준다. 중간에 사용자에게 되물을 수 없으니 판단이 필요한 지점은 아래 규칙으로 정했다.

## 템플릿 언어 설정

**현재 프로젝트의 템플릿 언어: `kr`**

| 값 | 용도 | 템플릿 경로 |
|----|------|-------------|
| `en` | 해외 오픈소스 등 영어를 쓰는 프로젝트 | `references/en/pull_request_template.md` |
| `kr` | 한국어를 쓰는 프로젝트 | `references/kr/pull_request_template.md` |

프로젝트가 바뀌면 위 "현재 프로젝트의 템플릿 언어" 값만 `en` 또는 `kr`로 고친다. 선택된 언어의 템플릿만 읽는다(다른 언어 파일은 열지 않는다). PR 제목과 본문 전체를 그 언어로 쓴다.

## 절차

### 1. 사전 확인
- `gh auth status`로 GitHub 로그인을 확인한다. 안 되어 있으면 중단하고 `gh auth login`이 필요하다고 보고한다.
- `git remote -v`로 원격이 있는지 확인한다. 없으면 중단하고 보고한다.
- `git status --short`에 커밋되지 않은 변경이 있으면 중단하고 먼저 커밋(`/commit`)이 필요하다고 보고한다. PR은 커밋된 내용만 담기 때문에, 조용히 빠뜨리면 리뷰어가 불완전한 변경을 보게 된다.
- 기본 브랜치를 `gh repo view --json defaultBranchRef -q .defaultBranchRef.name`로 얻는다.

### 2. 브랜치 정리
- 현재 브랜치가 기본 브랜치와 같으면 PR을 만들 수 없다. 변경 내용에서 이름을 따서 새 브랜치(`feat/…`, `fix/…`, `chore/…`, 소문자 영문과 하이픈)를 만들어 전환한다. 이때 기본 브랜치에만 있는 새 커밋이 대상이다.
- 이미 PR이 열려 있는지 `gh pr list --head <브랜치> --state open`으로 확인한다. 있으면 새로 만들지 말고 그 URL을 보고한다.

### 3. 변경 분석
- `git log <기본브랜치>..HEAD --oneline`과 `git diff <기본브랜치>...HEAD --stat`으로 범위를 파악하고, 핵심 파일은 diff를 읽는다.
- 무엇을 바꿨는지보다 **왜 바꿨고 리뷰어가 무엇을 봐야 하는지**를 정리한다.
- 테스트가 있으면 실제로 실행해 결과를 확인한다(이 프로젝트는 `bun run test`). 실행하지 않은 검증을 본문에 체크된 항목으로 적지 않는다.

### 4. 템플릿 채우기
- 위에서 정한 언어의 템플릿을 읽고 모든 섹션을 채운다. 해당 없는 섹션은 지우지 말고 "N/A"(en) 또는 "해당 없음"(kr)으로 둔다.
- 제목은 70자 이내, 커밋 컨벤션과 같은 `feat|fix|refactor|chore: 요약` 형식으로 쓴다(요약은 템플릿 언어로).
- 관련 이슈 번호를 커밋 메시지나 브랜치명에서 찾을 수 있을 때만 `Closes #N`을 쓴다. 추측하지 않는다.
- 본문 맨 끝에 다음 한 줄을 붙인다.

  ```
  🤖 Generated with [Claude Code](https://claude.com/claude-code)
  ```

### 5. 푸시와 PR 생성
1. `git push -u origin <브랜치>` (force push 금지).
2. 본문을 임시 파일에 쓰고 `gh pr create --base <기본브랜치> --head <브랜치> --title "<제목>" --body-file <파일>`로 만든다. 여러 줄 본문을 인라인 인자로 넘기면 따옴표가 깨지기 쉬워서 파일을 쓴다.
3. 임시 파일은 지운다.

### 6. 보고
메인 대화로 아래만 돌려준다.
- PR URL
- 제목과 base ← head 브랜치
- 실행한 검증(테스트 결과)과 실행하지 못한 것
- 중단했거나 건너뛴 단계가 있으면 이유

## 하지 말 것
- PR 병합(`gh pr merge`), 기존 PR 닫기, force push
- 커밋되지 않은 변경을 임의로 커밋하거나 stash하기
- 템플릿에 없는 사실(실행하지 않은 테스트, 존재하지 않는 이슈 번호) 적기
