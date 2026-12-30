import { describe, expect, test } from 'vitest'
import { GitCollector } from '../lib/server/git.js'

function makeCollector({
  root = '/work/my-repo',
  statusOut = '',
  logOut = 'abc1234\x001700000000\x00initial commit\n',
  revError,
  statusError,
  logError,
  now,
} = {}) {
  const calls = []
  const exec = async (args) => {
    calls.push(args)
    if (args.includes('rev-parse')) {
      if (revError !== undefined) throw revError
      return root + '\n'
    }
    if (args.includes('log')) {
      if (logError !== undefined) throw logError
      return logOut
    }
    if (statusError !== undefined) throw statusError
    return statusOut
  }
  return { collector: new GitCollector({ exec, now }), calls }
}

describe('git porcelain v2 collector', () => {
  test('parses branch, ahead/behind, ordinary/rename/unmerged/untracked entries and counts', async () => {
    const statusOut = [
      '# branch.oid deadbeef',
      '# branch.head main',
      '# branch.upstream origin/main',
      '# branch.ab +2 -3',
      '1 .M N... 100644 100644 100644 aaa bbb src/app.ts',
      '1 M. N... 100644 100644 100644 aaa bbb src/index.ts',
      '1 A. N... 000000 100644 100644 000 bbb src/new.ts',
      '1 .D N... 100644 100644 000000 aaa 000 src/old.ts',
      '2 R. N... 100644 100644 100644 aaa bbb R100 new name.ts\told name.ts',
      'u UU N... 100644 100644 100644 100644 aaa bbb ccc conflict.ts',
      '? notes/a.md',
      '? notes/b.md',
      '! ignored.log',
    ].join('\n')
    const { collector } = makeCollector({ statusOut })
    const result = await collector.collect('/work/my-repo')
    expect(result.gitState).toBe('ok')
    expect(result.git).not.toBeNull()
    expect(result.git).toMatchObject({
      root: '/work/my-repo',
      repo: 'my-repo',
      branch: 'main',
      upstream: 'origin/main',
      detached: false,
      ahead: 2,
      behind: 3,
      counts: { modified: 4, added: 1, deleted: 1, untracked: 2, staged: 4, unstaged: 3, total: 8 },
    })
    expect(result.git.files).toHaveLength(8)
    expect(result.git.files[0]).toEqual({ path: 'src/app.ts', status: 'M' })
    expect(result.git.files[3]).toEqual({ path: 'src/old.ts', status: 'D' })
    expect(result.git.files[4]).toEqual({ path: 'new name.ts', status: 'R' })
    expect(result.git.files[5]).toEqual({ path: 'conflict.ts', status: 'M' })
    expect(result.git.files[6]).toEqual({ path: 'notes/a.md', status: 'U' })
    expect(result.git.lastCommit).toEqual({ hash: 'abc1234', time: 1700000000000, subject: 'initial commit' })
  })

  test('lastCommit parses, clips subject and degrades to null on log failure', async () => {
    const ok = makeCollector({
      logOut: 'abcdef1\0' + '1700000000\0' + 's'.repeat(100) + '\n',
    })
    const okResult = await ok.collector.collect('/repo')
    expect(okResult.gitState).toBe('ok')
    expect(okResult.git.lastCommit).toEqual({
      hash: 'abcdef1',
      time: 1700000000000,
      subject: 's'.repeat(77) + '...',
    })
    expect(okResult.git.lastCommit.subject.length).toBeLessThanOrEqual(80)

    const logFail = makeCollector({ logError: new Error('git log timeout') })
    const failResult = await logFail.collector.collect('/repo')
    expect(failResult.gitState).toBe('ok')
    expect(failResult.git.lastCommit).toBeNull()

    const malformed = makeCollector({ logOut: 'garbage-without-nul' })
    expect((await malformed.collector.collect('/repo')).git.lastCommit).toBeNull()
  })

  test('detached HEAD sets branch null; unknown header lines are ignored', async () => {
    const statusOut = ['# branch.oid abc', '# branch.head (detached)', '# branch.ab +0 -0', '# stash 3'].join('\n')
    const { collector } = makeCollector({ statusOut })
    const result = await collector.collect('/repo')
    expect(result.gitState).toBe('ok')
    expect(result.git).toMatchObject({ branch: null, detached: true, ahead: 0, behind: 0 })
    expect(result.git.counts).toEqual({
      modified: 0,
      added: 0,
      deleted: 0,
      untracked: 0,
      staged: 0,
      unstaged: 0,
      total: 0,
    })
  })

  test('caps files at 8 while counts keep all entries', async () => {
    const lines = []
    for (let i = 0; i < 12; i += 1) lines.push('? f' + i + '.txt')
    const { collector } = makeCollector({ statusOut: ['# branch.head main', ...lines].join('\n') })
    const result = await collector.collect('/repo')
    expect(result.git.files).toHaveLength(8)
    expect(result.git.counts.untracked).toBe(12)
    expect(result.git.counts.total).toBe(12)
  })

  test('clips long root / repo / branch / paths for the response budget', async () => {
    const longRoot = '/x/' + 'a'.repeat(200) + '/' + 'r'.repeat(80)
    const longBranch = 'b'.repeat(80)
    const longPath = 'p'.repeat(200)
    const statusOut = ['# branch.head ' + longBranch, '? ' + longPath].join('\n')
    const { collector } = makeCollector({ root: longRoot, statusOut })
    const result = await collector.collect('/repo')
    expect(result.git.root.length).toBeLessThanOrEqual(100)
    expect(result.git.repo.length).toBeLessThanOrEqual(48)
    expect(result.git.branch.length).toBeLessThanOrEqual(48)
    expect(result.git.files[0].path.length).toBeLessThanOrEqual(72)
  })

  test('not-repo vs timeout vs generic error', async () => {
    const notRepo = Object.assign(new Error('Command failed'), {
      code: 128,
      stderr: 'fatal: not a git repository (or any of the parent directories)',
    })
    const revFail = makeCollector({ revError: notRepo })
    expect(await revFail.collector.collect('/tmp')).toEqual({ git: null, gitState: 'not-repo' })

    const statusFail = makeCollector({
      statusError: Object.assign(new Error('fatal: not a git repository'), { stderr: '' }),
    })
    expect(await statusFail.collector.collect('/tmp')).toEqual({ git: null, gitState: 'not-repo' })

    const timeout = makeCollector({ revError: Object.assign(new Error('Command failed'), { killed: true }) })
    expect(await timeout.collector.collect('/tmp')).toEqual({ git: null, gitState: 'error' })

    const generic = makeCollector({ revError: new Error('ENOENT git') })
    expect(await generic.collector.collect('/tmp')).toEqual({ git: null, gitState: 'error' })

    const emptyRoot = makeCollector({ root: '   ' })
    expect(await emptyRoot.collector.collect('/tmp')).toEqual({ git: null, gitState: 'error' })

    const statusTimeout = makeCollector({ statusError: Object.assign(new Error('timeout'), { killed: true }) })
    expect(await statusTimeout.collector.collect('/tmp')).toEqual({ git: null, gitState: 'error' })
  })

  test('no cwd returns no-cwd without spawning git', async () => {
    const { collector, calls } = makeCollector()
    expect(await collector.collect(null)).toEqual({ git: null, gitState: 'no-cwd' })
    expect(await collector.collect('')).toEqual({ git: null, gitState: 'no-cwd' })
    expect(calls).toHaveLength(0)
  })

  test('coalesces same-cwd in-flight calls and honors the 3s TTL cache', async () => {
    let now = 1000
    let revCalls = 0
    let statusCalls = 0
    let logCalls = 0
    let waitFirst = true
    let release
    const gate = new Promise((resolve) => {
      release = resolve
    })
    const exec = async (args) => {
      if (args.includes('rev-parse')) {
        revCalls += 1
        return '/repo\n'
      }
      if (args.includes('log')) {
        logCalls += 1
        return 'abc1234\x001700000000\x00msg\n'
      }
      statusCalls += 1
      if (waitFirst) {
        waitFirst = false
        await gate
      }
      return '# branch.head main\n'
    }
    const collector = new GitCollector({ exec, now: () => now })
    const p1 = collector.collect('/repo')
    const p2 = collector.collect('/repo')
    release()
    const [r1, r2] = await Promise.all([p1, p2])
    expect(r1).toEqual(r2)
    expect(revCalls).toBe(1)
    expect(statusCalls).toBe(1)
    expect(logCalls).toBe(1)

    now = 3999
    await collector.collect('/repo')
    expect(statusCalls).toBe(1)
    expect(logCalls).toBe(1)
    now = 4000
    await collector.collect('/repo')
    expect(revCalls).toBe(2)
    expect(statusCalls).toBe(2)
    expect(logCalls).toBe(2)
  })
})
