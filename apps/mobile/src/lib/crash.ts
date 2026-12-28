// What is sent when the app breaks: the kind of error and the places in our code
// where it happened. Never its message, which can quote what someone typed.

export type Crash = {
  $exception_level: 'error';
  $exception_list: {
    type: string;
    value: string;
    mechanism: { handled: boolean; synthetic: false };
    stacktrace: { type: 'raw'; frames: Frame[] };
  }[];
};

type Frame = {
  platform: 'web:javascript';
  filename: string;
  function: string;
  lineno: number;
  colno: number;
  in_app: true;
};

const MAX_FRAMES = 30;
// "    at save (https://…/entry.js:12:34)", as Chrome writes it.
const CHROME_LINE = /^\s*at (?:(.*?) \()?(https?:\/\/[^\s()]+):(\d+):(\d+)\)?$/;
// "save@https://…/entry.js:12:34", as Safari and Firefox do.
const SAFARI_LINE = /^([^@]*)@(https?:\/\/[^\s()]+):(\d+):(\d+)$/;

/** null when it isn't an error of the app, like the ones of browser extensions. */
export function describeCrash(error: unknown, handled: boolean, origin: string): Crash | null {
  if (!(error instanceof Error)) return null;
  const frames = readFrames(error.stack ?? '', origin);
  if (frames.length === 0) return null;
  return {
    $exception_level: 'error',
    $exception_list: [
      {
        type: toName(error.name) ?? 'Error',
        value: 'Sin mensaje, por privacidad',
        mechanism: { handled, synthetic: false },
        stacktrace: { type: 'raw', frames },
      },
    ],
  };
}

/** Only the lines of our own files. The rest, like the message, is left out. */
function readFrames(stack: string, origin: string): Frame[] {
  const frames = stack.split('\n').flatMap((line): Frame[] => {
    const match = CHROME_LINE.exec(line) ?? SAFARI_LINE.exec(line);
    if (!match) return [];
    const [, name, address, lineno, colno] = match;
    const file = address!.split(/[?#]/)[0]!;
    if (!file.startsWith(`${origin}/`) || !file.endsWith('.js')) return [];
    return [
      {
        platform: 'web:javascript',
        filename: file,
        function: toName(name) ?? '?',
        lineno: Number(lineno),
        colno: Number(colno),
        in_app: true,
      },
    ];
  });
  // PostHog expects the place where it broke at the end.
  return frames.slice(0, MAX_FRAMES).reverse();
}

/** Names from the code are plain words. Anything else could be someone's text. */
function toName(text: string | undefined): string | null {
  return text && /^[\w$.<>]{1,80}$/.test(text) ? text : null;
}
