import { describe, expect, it } from 'vitest';
import {
  detectCodeSnippet,
  formatBytes,
  parseChecklistLines,
  parseStandaloneUrl,
} from '@/utils/formatters';

describe('formatters & paste detection heuristics', () => {
  describe('formatBytes', () => {
    it('formats byte, kilobyte, and megabyte boundaries cleanly', () => {
      expect(formatBytes(0)).toBe('0 B');
      expect(formatBytes(512)).toBe('512 B');
      expect(formatBytes(1023)).toBe('1023 B');
      expect(formatBytes(1024)).toBe('1.0 KB');
      expect(formatBytes(2048)).toBe('2.0 KB');
      expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
      expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
      expect(formatBytes(500 * 1024 * 1024)).toBe('500.0 MB');
    });
  });

  describe('parseStandaloneUrl', () => {
    it('parses valid http/https URLs and trims surrounding whitespace', () => {
      expect(parseStandaloneUrl('  https://www.example.com/docs/intro?a=1&b=2#top  ')).toEqual({
        url: 'https://www.example.com/docs/intro?a=1&b=2#top',
        domain: 'example.com',
        pathname: '/docs/intro',
      });
      expect(parseStandaloneUrl('http://localhost:5173/')).toEqual({
        url: 'http://localhost:5173/',
        domain: 'localhost',
        pathname: '',
      });
    });

    it('rejects empty strings, multi-word text, and unsafe protocols', () => {
      expect(parseStandaloneUrl('')).toBeNull();
      expect(parseStandaloneUrl('   \n\t  ')).toBeNull();
      expect(parseStandaloneUrl('Check https://example.com later')).toBeNull();
      expect(parseStandaloneUrl('javascript:alert(1)')).toBeNull();
      expect(parseStandaloneUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
      expect(parseStandaloneUrl('ftp://files.example.com/archive.zip')).toBeNull();
    });

    it('handles very long URLs with special query characters', () => {
      const longParam = 'a'.repeat(4000);
      const parsed = parseStandaloneUrl(`https://example.com/search?q=${longParam}&tag=%23vault`);
      expect(parsed).not.toBeNull();
      expect(parsed?.domain).toBe('example.com');
      expect(parsed?.url.length).toBeGreaterThan(4000);
    });
  });

  describe('detectCodeSnippet', () => {
    it('detects fenced code blocks with or without language identifiers', () => {
      expect(detectCodeSnippet('```python\ndef hello():\n  return 1\n```')).toEqual({
        language: 'python',
        code: 'def hello():\n  return 1\n',
      });
      expect(detectCodeSnippet('```\nplain block\n```')).toEqual({
        language: 'plaintext',
        code: 'plain block\n',
      });
      expect(detectCodeSnippet('```c++\nint main() { return 0; }\n```')).toEqual({
        language: 'c++',
        code: 'int main() { return 0; }\n',
      });
    });

    it('detects unfenced TypeScript, Python, SQL, and JSON snippets', () => {
      expect(detectCodeSnippet('const x = 1;\nexport default x;')).toEqual({
        language: 'typescript',
        code: 'const x = 1;\nexport default x;',
      });
      expect(detectCodeSnippet('def greet(name):\n    return f"hi {name}"')).toEqual({
        language: 'python',
        code: 'def greet(name):\n    return f"hi {name}"',
      });
      expect(detectCodeSnippet('SELECT id, name\nFROM rooms;')).toEqual({
        language: 'sql',
        code: 'SELECT id, name\nFROM rooms;',
      });
      expect(detectCodeSnippet('{\n  "vault": true\n}')).toEqual({
        language: 'json',
        code: '{\n  "vault": true\n}',
      });
    });

    it('returns null for empty strings, single lines, and ordinary prose', () => {
      expect(detectCodeSnippet('')).toBeNull();
      expect(detectCodeSnippet('   \n   ')).toBeNull();
      expect(detectCodeSnippet('Just a regular note')).toBeNull();
      expect(detectCodeSnippet('Line one of notes\nLine two of notes')).toBeNull();
    });

    it('handles large multi-thousand-line code inputs without failing', () => {
      const largeCode = Array.from({ length: 2000 }, (_, i) => `const v${i} = ${i};`).join('\n');
      const detected = detectCodeSnippet(largeCode);
      expect(detected?.language).toBe('typescript');
      expect(detected?.code.split('\n')).toHaveLength(2000);
    });
  });

  describe('parseChecklistLines', () => {
    it('parses markdown checklists with dash, asterisk, lowercase and uppercase X', () => {
      expect(parseChecklistLines('- [ ] Buy milk\n* [X] Ship Phase 3\n- [x] Verify tests')).toEqual([
        { done: false, text: 'Buy milk' },
        { done: true, text: 'Ship Phase 3' },
        { done: true, text: 'Verify tests' },
      ]);
    });

    it('preserves special characters and HTML-like strings safely as text', () => {
      const items = parseChecklistLines('- [ ] Review <script>alert("xss")</script> & quotes \' "');
      expect(items).toEqual([
        { done: false, text: 'Review <script>alert("xss")</script> & quotes \' "' },
      ]);
    });

    it('returns null for empty strings, plain bullets, or mixed non-checklist lines', () => {
      expect(parseChecklistLines('')).toBeNull();
      expect(parseChecklistLines('   ')).toBeNull();
      expect(parseChecklistLines('- Normal bullet')).toBeNull();
      expect(parseChecklistLines('- [ ] First\nNot a checklist item')).toBeNull();
    });

    it('parses large checklists with 250 items', () => {
      const bulk = Array.from(
        { length: 250 },
        (_, i) => `- [${i % 2 === 0 ? 'x' : ' '}] Task #${i}`,
      ).join('\n');
      const parsed = parseChecklistLines(bulk);
      expect(parsed).toHaveLength(250);
      expect(parsed?.[0]).toEqual({ done: true, text: 'Task #0' });
      expect(parsed?.[249]).toEqual({ done: false, text: 'Task #249' });
    });
  });
});
