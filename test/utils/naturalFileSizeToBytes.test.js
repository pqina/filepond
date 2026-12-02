import { it, describe, expect } from 'vitest';
import { naturalFileSizeToBytes } from '../../src/utils/file.js';

describe('naturalFileSizeToBytes', () => {
    const tests = [
        [['0 B'], 0],
        [['1 B'], 1],
        [['100 B'], 100],
        [['1 KB'], 1000],
        [['1 MB'], 1000 * 1000],
        [['1.5 MB'], 1500 * 1000],
        [['2,000 MB'], 2000000 * 1000],
        [['1,5 MB', { locale: 'nl' }], 1500 * 1000],
        [['1 KiB'], 1024],
        [['1 MiB'], 1024 * 1024],
        [['1 kB'], 1000],
        [['1 kb'], 1000],
        [['5mb'], 5 * 1000 * 1000],
        [['2 gb'], 2 * 1000 * 1000 * 1000],
        [['1 mib'], 1024 * 1024],
        [['1 KIB'], 1024],
        [['1 K'], 1000],
        [['1 Mi'], 1024 * 1024],
        [['100'], 100],
        [['100 bytes'], 100],
        [['1 byte'], 1],
    ];

    tests.forEach(([input, output]) => {
        it('should return ' + output + ' for arguments ' + input.join(', '), () => {
            expect(naturalFileSizeToBytes(...input)).to.equal(output);
        });
    });

    ['10 XB', '10 MBs', '10 megabytes'].forEach((input) => {
        it('should throw for unknown unit in ' + input, () => {
            expect(() => naturalFileSizeToBytes(input)).to.throw(/Invalid natural file size/);
        });
    });
});
