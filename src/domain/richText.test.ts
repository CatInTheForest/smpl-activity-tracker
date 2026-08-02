import { describe, expect, it } from 'vitest';
import { parseRichText, toggleMarker } from './richText';

describe('parseRichText', () => {
  it('returns plain text untouched', () => {
    expect(parseRichText('Buy the book')).toEqual([[{ text: 'Buy the book' }]]);
  });

  it('reads bold, italic and underline', () => {
    expect(parseRichText('**b**')).toEqual([[{ text: 'b', bold: true }]]);
    expect(parseRichText('*i*')).toEqual([[{ text: 'i', italic: true }]]);
    expect(parseRichText('__u__')).toEqual([[{ text: 'u', underline: true }]]);
  });

  it('keeps the surrounding text', () => {
    expect(parseRichText('read **chapter one** today')).toEqual([
      [{ text: 'read ' }, { text: 'chapter one', bold: true }, { text: ' today' }],
    ]);
  });

  it('nests one style inside another', () => {
    expect(parseRichText('**bold and *both* here**')).toEqual([
      [
        { text: 'bold and ', bold: true },
        { text: 'both', bold: true, italic: true },
        { text: ' here', bold: true },
      ],
    ]);
  });

  it('prefers bold over italic when both could match', () => {
    expect(parseRichText('**x**')).toEqual([[{ text: 'x', bold: true }]]);
  });

  it('leaves an unclosed marker as literal text', () => {
    expect(parseRichText('**oops')).toEqual([[{ text: '**oops' }]]);
    expect(parseRichText('a * b')).toEqual([[{ text: 'a * b' }]]);
  });

  it('leaves an empty marker pair as literal text', () => {
    expect(parseRichText('****')).toEqual([[{ text: '****' }]]);
  });

  it('splits lines and never lets a marker span them', () => {
    expect(parseRichText('*one\ntwo*')).toEqual([[{ text: '*one' }], [{ text: 'two*' }]]);
  });

  it('keeps blank lines so spacing survives a round trip', () => {
    expect(parseRichText('a\n\nb')).toEqual([[{ text: 'a' }], [], [{ text: 'b' }]]);
  });

  it('returns nothing for empty input', () => {
    expect(parseRichText('')).toEqual([[]]);
  });
});

describe('toggleMarker', () => {
  it('wraps the selection', () => {
    expect(toggleMarker('read chapter one', 5, 16, '**')).toEqual({
      text: 'read **chapter one**',
      selectionStart: 7,
      selectionEnd: 18,
    });
  });

  it('unwraps a selection that is already marked', () => {
    expect(toggleMarker('read **chapter one**', 7, 18, '**')).toEqual({
      text: 'read chapter one',
      selectionStart: 5,
      selectionEnd: 16,
    });
  });

  it('unwraps when the markers sit just inside the selection', () => {
    expect(toggleMarker('read **chapter one**', 5, 20, '**')).toEqual({
      text: 'read chapter one',
      selectionStart: 5,
      selectionEnd: 16,
    });
  });

  it('inserts an empty pair and puts the caret between them', () => {
    expect(toggleMarker('read ', 5, 5, '**')).toEqual({
      text: 'read ****',
      selectionStart: 7,
      selectionEnd: 7,
    });
  });

  it('handles the underline marker too', () => {
    expect(toggleMarker('note', 0, 4, '__')).toEqual({
      text: '__note__',
      selectionStart: 2,
      selectionEnd: 6,
    });
  });
});
