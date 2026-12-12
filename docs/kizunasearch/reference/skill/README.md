# KizunaSearch agent skill starter

This planning draft describes future capabilities. Use the [current skill](../../../../skills/kizunasearch/SKILL.md) for the alpha. This folder contains the draft and four references for [kizunasync/search](https://github.com/kizunasync/search). The planned documentation site is `https://search.kizunasync.com/`. The KizunaSearch CLI, SDK and database installer are proposed interfaces.

Copy `skills/kizunasearch/` into the repository with its `skills/` parent. Verify the references against the matching release. While the repository is private, contributors need access to install from GitHub. To test this starter before it ships, run `npx skills add . --list` from the extracted folder.

## README badge

Add this HTML to the README badge row after confirming the public listing.

```html
<a href="https://skills.sh/kizunasync/search"><img src="https://skills.sh/b/kizunasync/search" alt="KizunaSearch installs on skills.sh" /></a>
```

## Install the agent skill

Review the [KizunaSearch skill](skills/kizunasearch/SKILL.example.md) and its [setup guide](skills/kizunasearch/references/setup.md). Once the skill is available in the repository, run [Vercel's skills CLI](https://skills.sh/docs/cli) from the application directory.

```sh
npx skills add kizunasync/search --skill kizunasearch
```

The skill gives the agent instructions. KizunaSearch packages and database setup require separate steps.

## Prompt for coding agents

> Use the KizunaSearch skill for this project. If it is missing and project installs are allowed, review the source and run `npx skills add kizunasync/search --skill kizunasearch` through Vercel’s skills CLI. If you cannot install the skill, follow the Markdown guide at `https://search.kizunasync.com/agents/start.md`. Inspect the project and show the proposed search configuration and SQL before applying changes.

Include the command and guide links in the website's agent quickstart, `llms.txt`, the playground prompt, CLI help and the MCP setup resource.

## Verify discovery

The local discovery check should find `kizunasearch`. From a clean consumer project, check `npx skills list --agent codex --json` after a project install for Codex. Verify each reference from the installed folder. Confirm the public listing separately using the [skills.sh FAQ](https://skills.sh/docs/faq).
