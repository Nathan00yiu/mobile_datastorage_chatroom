import { describe, expect, it } from 'vitest';
import {
  detectCodeSnippet,
  formatBytes,
  parseChecklistLines,
  parseStandaloneUrl,
} from '@/utils/formatters';

describe('formatters & paste detection heuristics', () => {
  it('formats byte sizes cleanly', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });

  it('parses standalone URLs and rejects multi-word text', () => {
    expect(parseStandaloneUrl('https://www.example.com/docs/intro')).toEqual({
      url: 'https://www.example.com/docs/intro',
      domain: 'example.com',
      pathname: '/docs/intro',
    });
    expect(parseStandaloneUrl('Check https://example.com later')).toBeNull();
  });

  it('detects fenced and unfenced code snippets', () => {
    expect(detectCodeSnippet('```python\ndef hello():\n  return 1\n```')).toEqual({
      language: 'python',
      code: 'def hello():\n  return 1\n',
    });
    expect(detectCodeSnippet('const x = 1;\nexport default x;')).toEqual({
      language: 'typescript',
      code: 'const x = 1;\nexport default x;',
    });
    expect(detectCodeSnippet('Just a regular note')).toBeNull();
  });

  it('parses markdown checklist lines', () => {
    expect(parseChecklistLines('- [ ] Buy milk\n- [x] Ship Phase 3')).toEqual([
      { done: false, text: 'Buy milk' },
      { done: true, text: 'Ship Phase 3' },
    ]);
    expect(parseChecklistLines('- Normal bullet')).toBeNull();
  });
});
