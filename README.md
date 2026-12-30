# Session changes

A DeepSeek Harness plugin that collects the files this conversation changed across all recorded turns and shows them in the right Sidebar as Git-style unified diffs.

## Install

Requires DSH `^0.4.0-rc.1`.

Use the repository as a plugin index: enable the experimental **Custom plugin index** bundle under **Plugins → Experimental plugins**, then open **Discover → Add index source** and add `https://github.com/erwaFu/dsh-session-changes` (its `index.json` lists this plugin). Alternatively, install the GitHub repository directly and pin a commit:

```sh
dsh plugin add github:erwaFu/dsh-session-changes#<commit>
```

## Open it

1. Expand the right Sidebar.
2. Open its **Start** tab (the guide; labeled **开始** in Chinese).
3. Choose **Session changes** (**会话修改** in Chinese).

## What it shows

- Files changed by any recorded turn of the current conversation, sorted by their displayed path.
- Files are identified by their recorded working directory and path, so same-named files in different repositories or worktrees stay separate.
- Each file's occurrences across turns, with the turn number and per-turn added/deleted counts.
- Unified diffs with old/new line numbers, `+` and `-` markers, hunk headers, and colored added/deleted lines.
- A cumulative added/deleted count per file, covering the per-turn comparisons listed below it.
- A missing-record notice when an earlier turn's comparison is no longer served, and a per-turn failure count with Retry when a summary read fails.

The panel updates as new turns finish because it reads the current Session's change history.

## Data and limits

The diffs come from the shipped `workspace-changes` recorder and the existing change routes; this plugin only adds the session-wide view over those records. It does not compare the current worktree with `HEAD`, so changes that existed before this conversation are not included. The recorder keeps summaries and comparison sources only until the Session is disposed, so after an app restart earlier turns may be listed as unavailable; the current turn's changes still appear normally. Files changed only by shell commands outside the recorder's coverage are not listed, as documented by `workspace-changes`.

The per-file counts are sums of each displayed turn's counts, not a net diff count against a single baseline.
