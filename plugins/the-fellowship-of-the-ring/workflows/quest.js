export const meta = {
  name: 'quest',
  description: 'Develop a change, test it and review its security, looping back to the developer until it passes',
  phases: [{ title: 'Develop' }, { title: 'Test' }, { title: 'Secure' }],
}

const MAX_ROUNDS = 3
const PLUGIN = 'the-fellowship-of-the-ring'

const strings = { type: 'array', items: { type: 'string' } }

const DEVELOPMENT = {
  type: 'object',
  required: ['status', 'filesChanged', 'summary', 'openQuestions'],
  properties: {
    status: {
      type: 'string',
      enum: ['done', 'no_changes', 'blocked'],
      description: 'no_changes: the request needs no change. blocked: only the user can unblock the work',
    },
    filesChanged: strings,
    summary: { type: 'string' },
    openQuestions: strings,
  },
}

const TESTING = {
  type: 'object',
  required: ['status', 'summary', 'commandsRun', 'defects'],
  properties: {
    status: {
      type: 'string',
      enum: ['passed', 'defects_found', 'blocked'],
      description: 'defects_found: production code must change. blocked: the build or tests could not be run',
    },
    summary: { type: 'string' },
    commandsRun: { ...strings, description: 'Each command with its real outcome' },
    defects: strings,
  },
}

const SECURITY = {
  type: 'object',
  required: ['status', 'summary', 'blockingFindings', 'otherFindings', 'checksNotRun'],
  properties: {
    status: { type: 'string', enum: ['approved', 'changes_required'] },
    summary: { type: 'string' },
    blockingFindings: { ...strings, description: 'Severity, location, problem and remedy of each finding' },
    otherFindings: strings,
    checksNotRun: strings,
  },
}

const input = typeof args === 'string' ? { request: args } : (args ?? {})
if (!input.request) throw new Error('Missing "request" in args')

const context = [
  `User request:\n${input.request}`,
  input.language
    ? `Write your report in ${input.language}.`
    : 'Write your report in the language of the user request.',
].join('\n\n')

const report = { status: 'failed', rounds: 0, development: null, testing: null, security: null }
let feedback = null

for (let round = 1; round <= MAX_ROUNDS; round++) {
  report.rounds = round

  phase('Develop')
  const task = feedback
    ? `Your previous work on this request is in the working tree:\n${report.development.summary}\n\nFix these problems:\n${feedback}`
    : 'Carry out the request.'
  const development = await agent(`${context}\n\n${task}`, {
    agentType: `${PLUGIN}:aragorn`,
    label: `aragorn, round ${round}`,
    phase: 'Develop',
    schema: DEVELOPMENT,
  })
  if (!development) return { ...report, failedAgent: 'aragorn' }
  report.development = development
  if (development.status === 'blocked') return { ...report, status: 'blocked' }
  if (development.status === 'no_changes' && !feedback) return { ...report, status: 'no_changes' }

  // Results of earlier rounds no longer describe the code.
  report.testing = null
  report.security = null

  phase('Test')
  const testing = await agent(
    `${context}\n\nAragorn finished this change:\n${development.summary}\n\nWrite the tests it needs and check that the project builds.`,
    { agentType: `${PLUGIN}:boromir`, label: `boromir, round ${round}`, phase: 'Test', schema: TESTING },
  )
  if (!testing) return { ...report, failedAgent: 'boromir' }
  report.testing = testing
  if (testing.status === 'blocked') return { ...report, status: 'blocked' }
  if (testing.status === 'defects_found') {
    log(`Round ${round}: Boromir found defects`)
    feedback = `Found by Boromir: ${testing.summary}\n${testing.defects.join('\n')}`
    continue
  }

  phase('Secure')
  const security = await agent(
    `${context}\n\nReview the security of the uncommitted changes before they are committed. Aragorn's summary:\n${development.summary}`,
    { agentType: `${PLUGIN}:legolas`, label: `legolas, round ${round}`, phase: 'Secure', schema: SECURITY },
  )
  if (!security) return { ...report, failedAgent: 'legolas' }
  report.security = security
  if (security.status === 'approved') return { ...report, status: 'approved' }

  log(`Round ${round}: Legolas requires changes`)
  feedback = `Found by Legolas: ${security.summary}\n${security.blockingFindings.join('\n')}`
}

return { ...report, status: 'rounds_exhausted' }
