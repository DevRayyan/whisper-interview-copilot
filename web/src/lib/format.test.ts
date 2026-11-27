import { describe, expect, it } from 'vitest'
import { isRealSpeech, joinHeard, mergeQuestion, parseLines, shouldAsk, speechLanguage, splitBlocks } from './format'

describe('splitBlocks', () => {
  it('returns plain text as one block', () => {
    expect(splitBlocks('Hello there.')).toEqual([{ type: 'text', content: 'Hello there.' }])
  })

  it('separates a fenced code block and keeps its language', () => {
    const blocks = splitBlocks('Use a map.\n```js\nconst a = 1\n```\nO(n) time.')
    expect(blocks).toEqual([
      { type: 'text', content: 'Use a map.' },
      { type: 'code', content: 'const a = 1', lang: 'js' },
      { type: 'text', content: 'O(n) time.' },
    ])
  })

  it('treats a fence that is still streaming as code', () => {
    const blocks = splitBlocks('Try this:\n```py\nprint(1)')
    expect(blocks[1]).toEqual({ type: 'code', content: 'print(1)', lang: 'py' })
  })

  it('does not mistake the first line of code for a language', () => {
    const blocks = splitBlocks('```\nfor (let i = 0; i < 3; i++) {}\n```')
    expect(blocks[0].lang).toBeUndefined()
    expect(blocks[0].content).toContain('for (let')
  })

  it('returns nothing for empty text', () => {
    expect(splitBlocks('')).toEqual([])
  })
})

describe('joinHeard', () => {
  it('joins with a single space', () => {
    expect(joinHeard('Tell me', ' about yourself. ')).toBe('Tell me about yourself.')
  })
  it('ignores an empty piece', () => {
    expect(joinHeard('Tell me', '  ')).toBe('Tell me')
  })
  it('starts from nothing', () => {
    expect(joinHeard('', 'Hi')).toBe('Hi')
  })
})

describe('isRealSpeech', () => {
  it('rejects empty text and filler from silence', () => {
    expect(isRealSpeech('')).toBe(false)
    expect(isRealSpeech(' Thank you. ')).toBe(false)
    expect(isRealSpeech('you')).toBe(false)
  })
  it('accepts a real question', () => {
    expect(isRealSpeech('Tell me about yourself.')).toBe(true)
    expect(isRealSpeech('Thank you for coming, tell me about your last job.')).toBe(true)
  })
})

describe('shouldAsk', () => {
  it('ignores one or two words without a question mark', () => {
    expect(shouldAsk("I'm sorry.")).toBe(false)
    expect(shouldAsk('okay')).toBe(false)
  })
  it('accepts three words or a question mark', () => {
    expect(shouldAsk('Tell me about yourself')).toBe(true)
    expect(shouldAsk('Why?')).toBe(true)
  })
})

describe('mergeQuestion', () => {
  it('puts the new words after the old ones', () => {
    expect(mergeQuestion('Tell me about', 'your last project')).toBe('Tell me about your last project')
  })
})

describe('parseLines', () => {
  it('groups bullets and keeps plain lines', () => {
    expect(parseLines('Intro line\n- one\n- two\n* three\nEnd')).toEqual([
      { kind: 'line', text: 'Intro line' },
      { kind: 'list', items: ['one', 'two', 'three'] },
      { kind: 'line', text: 'End' },
    ])
  })
  it('reads numbered lines as a list and skips empty ones', () => {
    expect(parseLines('1. a\n\n2) b')).toEqual([{ kind: 'list', items: ['a', 'b'] }])
  })
  it('returns nothing for empty text', () => {
    expect(parseLines('  \n ')).toEqual([])
  })
})

describe('speechLanguage', () => {
  it('maps known languages and leaves others to auto-detect', () => {
    expect(speechLanguage('Urdu')).toBe('ur')
    expect(speechLanguage('Klingon')).toBeUndefined()
  })
})
