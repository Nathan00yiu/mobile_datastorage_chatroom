import { describe, expect, it } from 'vitest';
import {
  CreateEntryInputSchema,
  extractTags,
} from '@/domain/models/entry';
import { CreateRoomInputSchema } from '@/domain/models/room';

describe('domain models & tag extraction edge cases', () => {
  describe('extractTags', () => {
    it('extracts unique lowercase hashtags and ignores non-boundary # characters', () => {
      expect(extractTags('#Alpha hello #beta #ALPHA #sub_tag #kebab-1')).toEqual([
        'alpha',
        'beta',
        'sub_tag',
        'kebab-1',
      ]);
      expect(extractTags('https://example.com#fragment foo#bar #')).toEqual([]);
    });

    it('handles empty strings, special characters, and large tag lists', () => {
      expect(extractTags('')).toEqual([]);
      expect(extractTags('   \n\t  ')).toEqual([]);
      expect(extractTags('Special chars: <>&"\' #ok_1! #tag2.')).toEqual(['ok_1', 'tag2']);

      const manyTags = Array.from({ length: 300 }, (_, i) => `#tag_${i}`).join(' ');
      const extracted = extractTags(manyTags);
      expect(extracted).toHaveLength(300);
      expect(extracted[0]).toBe('tag_0');
      expect(extracted[299]).toBe('tag_299');
    });
  });

  describe('CreateRoomInputSchema', () => {
    it('trims valid room names and rejects empty or overly long names', () => {
      expect(CreateRoomInputSchema.parse({ name: '  Work Notes  ' }).name).toBe('Work Notes');
      expect(() => CreateRoomInputSchema.parse({ name: '' })).toThrow();
      expect(() => CreateRoomInputSchema.parse({ name: '     ' })).toThrow();
      expect(() => CreateRoomInputSchema.parse({ name: 'a'.repeat(65) })).toThrow();
      expect(CreateRoomInputSchema.parse({ name: 'a'.repeat(64) }).name).toHaveLength(64);
    });

    it('accepts Unicode and special characters in room names and descriptions', () => {
      const parsed = CreateRoomInputSchema.parse({
        name: '💡 <Ideas> & "Quotes" 日本語',
        description: 'Line & <tag> \'quoted\'',
      });
      expect(parsed.name).toBe('💡 <Ideas> & "Quotes" 日本語');
    });
  });

  describe('CreateEntryInputSchema', () => {
    it('rejects empty content and accepts large strings & special characters', () => {
      expect(() =>
        CreateEntryInputSchema.parse({ roomId: 'r1', type: 'text', content: '' }),
      ).toThrow();

      const hugeText = 'x'.repeat(100_000);
      const parsed = CreateEntryInputSchema.parse({
        roomId: 'r1',
        type: 'text',
        content: hugeText,
      });
      expect(parsed.content).toHaveLength(100_000);
    });
  });
});
