import { describe, expect, it } from 'vitest';

import { describeCrash } from './crash';

const ORIGIN = 'https://placard.test';
const FILE = `${ORIGIN}/_expo/static/js/web/entry-1a2b.js`;

function makeError(stack: string, message = 'No existe «vestido de Ana»'): Error {
  const error = new TypeError(message);
  error.stack = stack;
  return error;
}

describe('describeCrash', () => {
  it('tells the kind of error and where it happened, last call at the end', () => {
    const stack = `TypeError: No existe\n    at save (${FILE}:12:34)\n    at ${FILE}:5:6`;
    const [exception] = describeCrash(makeError(stack), true, ORIGIN)!.$exception_list;
    expect(exception).toMatchObject({ type: 'TypeError', mechanism: { handled: true } });
    expect(exception!.stacktrace.frames).toMatchObject([
      { filename: FILE, function: '?', lineno: 5, colno: 6 },
      { filename: FILE, function: 'save', lineno: 12, colno: 34 },
    ]);
  });

  it('reads the format of Safari', () => {
    const crash = describeCrash(makeError(`save@${FILE}:12:34\n@${FILE}:5:6`), false, ORIGIN);
    expect(crash!.$exception_list[0]!.stacktrace.frames.map((frame) => frame.function)).toEqual([
      '?',
      'save',
    ]);
  });

  it('never sends the message, not even when it takes several lines or looks like code', () => {
    const message = `ana@mail.com\nvestido de Ana\n    at Ana Perez (${FILE}:1:1)`;
    const stack = `TypeError: ${message}\n    at save (${FILE}?token=secreto:12:34)`;
    const sent = JSON.stringify(describeCrash(makeError(stack, message), false, ORIGIN));
    expect(sent).toContain('save');
    expect(sent).not.toMatch(/ana|perez|vestido|secreto/i);
  });

  it('ignores what is not an error of the app', () => {
    const extension = makeError('TypeError: x\n    at run (chrome-extension://abc/inject.js:1:2)');
    const otherSite = makeError('TypeError: x\n    at run (https://otro.test/a.js:1:2)');
    expect(describeCrash(extension, false, ORIGIN)).toBeNull();
    expect(describeCrash(otherSite, false, ORIGIN)).toBeNull();
    expect(describeCrash('un texto', false, ORIGIN)).toBeNull();
    expect(describeCrash(null, false, ORIGIN)).toBeNull();
  });
});
