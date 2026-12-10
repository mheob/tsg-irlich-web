# SonarQube Cloud

Read this when you touch `sonar-project.properties`, `.github/workflows/sonar.yml`, or a Sonar finding blocks a pull request.

`.github/workflows/sonar.yml` collects the coverage and scans `main`, `next` and every pull request. `SonarCloud Code Analysis` is a required check on `next`. The scan reads `sonar-project.properties`:

- `test-utils/**` counts as test code next to the `*.test.*` and `*.spec.ts` files, so its fakes are neither analysed as production code nor scored for coverage.
- `docs/superpowers/**` is left out of the analysis (`sonar.exclusions`): the HTML mockups next to the design specs are throwaway code nobody ships.
- `scripts/**` at the root is analysed but not scored for coverage (`sonar.coverage.exclusions`). Those scripts (`db:sync`) are run by hand and belong to no workspace, so no Vitest project reaches them, and every change to one failed the gate's 80% on new code (WEB-404). The `scripts` folders of the workspaces are not affected; `apps/studio/scripts` keeps its tests.
- A rule that misfires is switched off in `sonar.issue.ignore.multicriteria`, limited to the files where it misfires, and never through "Accept" or "False positive" in the Sonar UI, which leaves no trace in the repository. Every current entry and why it exists: [`../decisions/sonar-rule-suppressions.md`](../decisions/sonar-rule-suppressions.md).
- Sonar has no local mode, its scanner uploads every analysis. The `pre-push` hook therefore runs the repository's own checks, which cover most of what Sonar reports. Sonar's read-only props rule (`typescript:S6759`) has no oxlint counterpart, so wrap a component's props in `Readonly<…>` the way the existing components do.
- The New Code definition lives in the SonarQube Cloud UI (Administration → New Code), not in `sonar-project.properties`. "Previous version" does not work here: the scan sets no `sonar.projectVersion`, so the baseline never moves.
