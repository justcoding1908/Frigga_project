import { describe, expect, it } from 'vitest';
import { slug, toCsv } from '../src/lib/csv';

describe('toCsv', () => {
  it('quotes every value and doubles quotes inside it', () => {
    expect(toCsv([['Name', 'Note'], ['Ravi "R" Kumar', 'a, b\nc']])).toBe('"Name","Note"\r\n"Ravi ""R"" Kumar","a, b\nc"');
  });

  it('stops names from running as spreadsheet formulas', () => {
    for (const name of ['=1+1', '+1', '-1', '@cmd', '\t=1']) expect(toCsv([[name]])).toBe(`"'${name}"`);
    expect(toCsv([[-5]])).toBe('"-5"');
  });

  it('makes a safe file name', () => {
    expect(slug('Book Club: June!')).toBe('book-club-june');
    expect(slug('कविता शाम')).toBe('कविता-शाम');
    expect(slug('???')).toBe('event');
  });
});
