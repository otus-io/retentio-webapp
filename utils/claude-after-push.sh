#!/bin/bash

# =============================================================================
# Claude Code PostToolUse hook: after a `git push`, asks the agent to run the
# address-pr-reviews skill (wait for CI and review bots, verify each comment,
# fix the valid ones, reply on the PR). Git itself has no post-push hook.
# Set CLAUDE_SKIP_PR_REVIEWS=1 to turn it off for a session, or prefix one push with it
# (`CLAUDE_SKIP_PR_REVIEWS=1 git push`): the skill does that for its own pushes, so they don't start a second loop.
# =============================================================================

[ "$CLAUDE_SKIP_PR_REVIEWS" = "1" ] && exit 0
command -v jq &> /dev/null || exit 0

COMMAND="$(jq -r '.tool_input.command // empty')"

# Rewrites the command so the regexes below see shell words, without evaluating anything: quote characters are
# dropped, and whitespace or separators inside quotes (or after a backslash) become `_`. A quoted `-C "my dir"`
# then reads as one word, and `echo "; git push"` holds no command boundary.
shell_words() {
    local in="$1" out="" quote="" c i
    for ((i = 0; i < ${#in}; i++)); do
        c="${in:i:1}"
        if [[ "$c" == "\\" && "$quote" != "'" ]]; then
            ((i++))
            c="${in:i:1}"
            [[ "$c" =~ [[:space:]\;\&\|\(\)] ]] && c="_"
            out+="$c"
        elif [ -z "$quote" ] && [[ "$c" == [\'\"] ]]; then
            quote="$c"
        elif [ -n "$quote" ] && [ "$c" = "$quote" ]; then
            quote=""
        elif [ -n "$quote" ] && [[ "$c" =~ [[:space:]\;\&\|\(\)] ]]; then
            out+="_"
        else
            out+="$c"
        fi
    done
    printf '%s' "$out"
}
COMMAND="$(shell_words "$COMMAND")"

# `git push` at the start of a command segment (string start, newline, ; & | a subshell, or after do/then/else),
# optionally after VAR=value prefixes and git global options such as -C <dir>.
SEP=$'(^|[;&|(\n]|[[:space:]](do|then|else))[[:space:]]*'
ENV_VARS='([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*'
GIT_OPTS='(-[Cc][[:space:]]+[^[:space:]]+[[:space:]]+)*'
PUSH_RE="${SEP}${ENV_VARS}git[[:space:]]+${GIT_OPTS}push([[:space:];&|)]|$)"
# Each push segment is judged on its own; one eligible push is enough.
ELIGIBLE=""
REST="$COMMAND"
while [ -z "$ELIGIBLE" ] && [[ "$REST" =~ $PUSH_RE ]]; do
    # Saved now: every later =~ overwrites BASH_REMATCH.
    PUSH_MATCH="${BASH_REMATCH[0]}"
    AFTER="${REST#*"$PUSH_MATCH"}"
    # The push's own arguments, up to the next separator. None when the match already ended at one.
    PUSH_ARGS=""
    if [[ "${PUSH_MATCH: -1}" =~ [[:space:]] ]]; then
        PUSH_ARGS=" ${AFTER%%[;&|$'\n']*}"
        REST="${AFTER#"${PUSH_ARGS# }"}"
    else
        REST=";$AFTER"
    fi
    # Skipped: pushes the caller opted out of, and pushes that publish no reviewable commits.
    [[ "$PUSH_MATCH" =~ CLAUDE_SKIP_PR_REVIEWS=1[[:space:]] ]] && continue
    [[ "$PUSH_ARGS " =~ [[:space:]](--dry-run|--delete|-n|-d)[[:space:]] ]] && continue
    ELIGIBLE=1
done
[ -n "$ELIGIBLE" ] || exit 0

# The command is left out on purpose: the agent knows what it ran, and echoing it back would replay any text in it.
CONTEXT="A git push just ran. If it pushed commits to a branch with an open pull request, run the \
address-pr-reviews skill for each repo it pushed (read .claude/skills/address-pr-reviews/SKILL.md): wait for CI \
and the review bots in the background, verify every review comment against the code, fix the valid ones, and reply \
to each comment with the fix commit link or the reason it was not changed. If the push failed or went to main, do \
nothing."
jq -n --arg ctx "$CONTEXT" '{hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext: $ctx}}'
