# claude-super-powers

This is a repository that contains a subset of agents and skills and a second brain vault

It is also a personal marketplace of plugins for [Claude Code](https://code.claude.com/docs/en/plugin-marketplaces).

All files in this repository are written in English. The agents talk to users in the user's own language.

## Installation

```bash
claude plugin marketplace add AntonioBasileo/claude-super-powers
claude plugin install <plugin-name>@claude-super-powers
```

To try local changes before publishing them, run `claude plugin marketplace add ./` from the repository root.

## Available plugins

### the-fellowship-of-the-ring

| Agent | Role |
| --- | --- |
| `gandalf` | Leader: receives every request and delegates it, never carrying it out himself |
| `aragorn` | Senior Java and Spring/Spring Boot backend developer |
| `boromir` | Writes the tests and checks that the project builds |
| `legolas` | Reviews security and library vulnerabilities before a commit or push, without editing files |
| `gimli` | Describes the changes, then commits and pushes them, always asking first |

```bash
claude plugin install the-fellowship-of-the-ring@claude-super-powers
```

Installing the plugin is not enough to send every request through Gandalf: he must be the session's agent. For a single session:

```bash
claude --agent the-fellowship-of-the-ring:gandalf
```

To make it permanent, add this key to `~/.claude/settings.json` (every project) or to `.claude/settings.json` (one project):

```json
{
  "agent": "the-fellowship-of-the-ring:gandalf"
}
```

#### How a change flows

```
request -> gandalf -> quest: aragorn -> boromir -> legolas -> gimli proposes -> you approve -> gimli commits and pushes
                             ^            |          |
                             +--- fix ----+----------+   (at most 3 rounds)
```

- The `quest` workflow (`workflows/quest.js`) runs the development loop. It needs [dynamic workflows](https://code.claude.com/docs/en/workflows.md), which are off by default on the Pro plan: turn them on in `/config`. Without them, Gandalf runs the same sequence one agent at a time.
- A hook (`hooks/hooks.json`) asks for confirmation whenever Gimli runs `git commit` or `git push`, and blocks both for the other agents of the plugin. It needs `jq`.

## Structure

```
.claude-plugin/marketplace.json     # plugin catalog
plugins/<plugin-name>/
├── .claude-plugin/plugin.json      # plugin manifest
├── skills/<skill-name>/SKILL.md    # optional
├── agents/<agent-name>.md          # optional
├── workflows/<workflow-name>.js    # optional
├── hooks/hooks.json                # optional
└── .mcp.json                       # optional
```

Only `plugin.json` goes inside `.claude-plugin/`: the other folders belong in the plugin root.

## Adding a plugin

1. Create `plugins/<plugin-name>/.claude-plugin/plugin.json`:

   ```json
   {
     "name": "<plugin-name>",
     "description": "What the plugin does",
     "version": "0.1.0",
     "author": { "name": "Antonio Basileo" }
   }
   ```

2. Add skills, agents, workflows, hooks or MCP servers to the plugin folder.

3. Register it in the `plugins` array of `.claude-plugin/marketplace.json`:

   ```json
   {
     "name": "<plugin-name>",
     "source": "./plugins/<plugin-name>",
     "description": "What the plugin does"
   }
   ```

4. Validate, then commit and push:

   ```bash
   claude plugin validate . --strict
   claude plugin validate plugins/<plugin-name> --strict
   ```

## Releasing an update

Increase `version` in `plugin.json` and push: if the version does not change, existing installations do not receive the update. Then run:

```bash
claude plugin marketplace update claude-super-powers
claude plugin update <plugin-name>@claude-super-powers
```
