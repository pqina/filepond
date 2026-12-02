import { it, describe, expect } from 'vitest';
import { FileMimeTypeValidator } from '../../src/extensions/file-mime-type-validator.js';
import { createExtensionManager } from '../../src/core/extensionManager.js';
import { createDefaultEntryTree } from '../stub/createDefaultEntryTree.js';

describe('FileMimeTypeValidator', () => {
    let entryTree;
    let extensionManager;

    it('should reject files with incorrect mime type', () =>
        new Promise((done) => {
            entryTree = createDefaultEntryTree();
            extensionManager = createExtensionManager({ entryTree });
            extensionManager.extensions = [
                [
                    FileMimeTypeValidator,
                    {
                        accept: ['image/jpeg', 'image/png'],
                    },
                ],
            ];

            const unsub = entryTree.on('updateEntry', (entry) => {
                const {
                    FileMimeTypeValidator: { status },
                } = entry.extensionState;

                if (status?.type !== 'error') return;

                unsub();
                expect(status.code).to.equal('VALIDATION_INVALID');
                done();
            });

            entryTree.entries = [{ src: new File([''], 'foo.txt', { type: 'text/plain' }) }];
        }));

    it('should reject files with incorrect mime type by wildcard', () =>
        new Promise((done) => {
            entryTree = createDefaultEntryTree();
            extensionManager = createExtensionManager({ entryTree });
            extensionManager.extensions = [
                [
                    FileMimeTypeValidator,
                    {
                        accept: ['image/*'],
                    },
                ],
            ];

            const unsub = entryTree.on('updateEntry', (entry) => {
                const {
                    FileMimeTypeValidator: { status },
                } = entry.extensionState;

                if (status?.type !== 'error') return;

                unsub();
                expect(status.code).to.equal('VALIDATION_INVALID');
                done();
            });

            entryTree.entries = [{ src: new File([''], 'foo.txt', { type: 'text/plain' }) }];
        }));

    it('should accept files by mime type wildcard', () =>
        new Promise((done) => {
            entryTree = createDefaultEntryTree();
            extensionManager = createExtensionManager({ entryTree });
            extensionManager.extensions = [
                [
                    FileMimeTypeValidator,
                    {
                        accept: ['image/*'],
                    },
                ],
            ];

            const unsub = entryTree.on('updateEntry', (entry) => {
                const {
                    FileMimeTypeValidator: { status },
                } = entry.extensionState;

                if (status?.code !== 'VALIDATION_COMPLETE') return;

                unsub();
                done();
            });

            entryTree.entries = [{ src: new File(['a'], 'foo.jpeg', { type: 'image/jpeg' }) }];
        }));

    it('should accept files with special characters in mime type', () =>
        new Promise((done) => {
            entryTree = createDefaultEntryTree();
            extensionManager = createExtensionManager({ entryTree });
            extensionManager.extensions = [
                [
                    FileMimeTypeValidator,
                    {
                        accept: ['image/svg+xml'],
                    },
                ],
            ];

            const unsub = entryTree.on('updateEntry', (entry) => {
                const {
                    FileMimeTypeValidator: { status },
                } = entry.extensionState;

                if (!['VALIDATION_COMPLETE', 'VALIDATION_INVALID'].includes(status?.code)) return;

                unsub();
                expect(status.code).to.equal('VALIDATION_COMPLETE');
                done();
            });

            entryTree.entries = [{ src: new File(['a'], 'foo.svg', { type: 'image/svg+xml' }) }];
        }));

    it('should match dots in mime type literally', () =>
        new Promise((done) => {
            entryTree = createDefaultEntryTree();
            extensionManager = createExtensionManager({ entryTree });
            extensionManager.extensions = [
                [
                    FileMimeTypeValidator,
                    {
                        accept: ['application/vnd.ms-excel'],
                    },
                ],
            ];

            const unsub = entryTree.on('updateEntry', (entry) => {
                const {
                    FileMimeTypeValidator: { status },
                } = entry.extensionState;

                if (!['VALIDATION_COMPLETE', 'VALIDATION_INVALID'].includes(status?.code)) return;

                unsub();
                expect(status.code).to.equal('VALIDATION_INVALID');
                done();
            });

            entryTree.entries = [
                { src: new File(['a'], 'foo.xls', { type: 'application/vnd-ms-excel' }) },
            ];
        }));
});
