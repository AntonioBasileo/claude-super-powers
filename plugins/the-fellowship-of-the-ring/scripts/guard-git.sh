#!/usr/bin/env bash
# PreToolUse hook: gimli needs the user's confirmation to commit or push, the
# other agents of the fellowship cannot do it. Other agents are not affected.
set -uo pipefail

input=$(cat)
plugin='the-fellowship-of-the-ring'

if ! command -v jq >/dev/null 2>&1; then
  # Without jq the input cannot be parsed, so block anything that might match.
  if [[ $input == *"\"$plugin:"* && $input == *git* && $input =~ (commit|push) ]]; then
    echo "The $plugin plugin needs jq to check git commands. Install jq and retry." >&2
    exit 2
  fi
  exit 0
fi

agent=$(jq -r '.agent_type // ""' <<<"$input")
[[ $agent == "$plugin:"* ]] || exit 0

command=$(jq -r '.tool_input.command // ""' <<<"$input")

# Matches "git commit" and "git push", also with global options in between,
# such as "git -C path commit" or "git --no-pager push".
value="(\"[^\"]*\"|'[^']*'|[^[:space:]]+)"
option="[[:space:]]+((-C|-c|--git-dir|--work-tree|--namespace)[[:space:]]+$value|-$value)"
pattern="(^|[^[:alnum:]_-])git($option)*[[:space:]]+(commit|push)([^[:alnum:]_-]|\$)"
grep -Eq -- "$pattern" <<<"$command" || exit 0

if [[ $agent == "$plugin:gimli" ]]; then
  decision='ask'
  reason='Gimli wants to commit or push. Confirm only if you approved this change.'
else
  decision='deny'
  reason='Only gimli can commit or push, after the user approves. Finish your work and report it.'
fi

jq -n --arg decision "$decision" --arg reason "$reason" '{
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    permissionDecision: $decision,
    permissionDecisionReason: $reason
  }
}'
