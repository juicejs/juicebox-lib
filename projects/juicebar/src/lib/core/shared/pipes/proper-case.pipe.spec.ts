import {ProperCasePipe} from './proper-case.pipe';

describe('ProperCasePipe', () => {
  const pipe = new ProperCasePipe();

  it('starts every word, and every part after a hyphen, with a capital', () => {
    expect(pipe.transform('anna-maria von berg')).toBe('Anna-Maria Von Berg');
    expect(pipe.transform('müller')).toBe('Müller');
  });

  it('leaves the other letters and an empty value as they are', () => {
    expect(pipe.transform('McDONALD')).toBe('McDONALD');
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform(null)).toBeNull();
  });
});
