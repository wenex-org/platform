import { FILE_SHARE_LINK_PREFIX } from '@app/common/utils/special';
import { AES } from '@app/common/core/helpers';
import { encode } from '@app/common/core/utils';

import { FilesService } from './files.service';

const FILE = '66f1c0de0000000000000001';
const TOKEN = 'aZ3kQ9xLm';

/** Redis `KEYS` as the server matches it, over one live share link. */
const matches = (pattern: string, key: string) =>
  RegExp(
    `^${pattern
      .replace(/[.+^${}()|\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.')}$`,
  ).test(key);

function download(authorization: string) {
  const stored = `${FILE_SHARE_LINK_PREFIX}:${FILE}:${TOKEN}`;
  const redis = {
    keys: jest.fn((pattern: string) => Promise.resolve(matches(pattern, stored) ? [stored] : [])),
    get: jest.fn().mockResolvedValue(''),
  };
  const findOne = jest.fn().mockResolvedValue(null);
  const service = new FilesService({ files: { findOne } } as never, redis as never, {} as never, {} as never);
  return { run: () => service.download({ id: FILE }, { validate: true, meta: { authorization } } as never), findOne };
}

describe('apps/gateway/src/modules/special/crafts/files/files.service.ts', () => {
  it('opens a file for the token its link carries', async () => {
    const { run, findOne } = download(TOKEN);

    await expect(run()).rejects.toThrow('File not found');
    expect(findOne).toHaveBeenCalledTimes(1);
  });

  it('opens a file for a link that never expires, which Redis does not hold', async () => {
    const { run, findOne } = download(encode(AES.encrypt(`${FILE}:x`)).replace('.', ':'));

    await expect(run()).rejects.toThrow('File not found');
    expect(findOne).toHaveBeenCalledTimes(1);
  });

  // The token is looked up through a Redis pattern: a wildcard in it matched a link the caller was never given.
  it.each(['*', 'a*', '?Z3kQ9xLm', '[a-z]Z3kQ9xLm'])('refuses the pattern %s as a token', async (token) => {
    const { run, findOne } = download(token);

    await expect(run()).rejects.toThrow('invalid token');
    expect(findOne).not.toHaveBeenCalled();
  });
});
