# CLAUDE.md

この repo で作業するときの指針。

## タスクの管理

タスクは furrow の board（[projects](https://github.com/akira-toriyama/projects) repo）で管理し、GitHub の issue は使わない。

## 見た目（DESIGN.md）

viewer の見た目（色、タイポグラフィ、余白、角丸）を変えるときは、[`packages/viewer/DESIGN.md`](packages/viewer/DESIGN.md) に従う。これは `packages/viewer/src/styles.css` を写し取った、見た目の正本である。**この viewer が生成するすべての用語集サイト**に等しく効く（サイトの一覧は README にある）。

- token を変えるときは、`styles.css` と `DESIGN.md` を**同じ pull request で**更新する。
- 更新したら `npx @google/design.md lint packages/viewer/DESIGN.md` を通す。
- 新しいデザインは発明せず、既存の見た目を保つ。
