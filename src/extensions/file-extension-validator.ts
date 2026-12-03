import {
    type ValidatorExtensionCanValidateFunction,
    type ValidatorExtensionOptions,
    type ValidatorExtensionValidateFunction,
    createValidatorExtension,
} from './common/createValidatorExtension.js';
import { isBlobOrFile, isFile, isFileEntry, isString } from '../utils/test.js';
import { getExtensionFromFilename } from '../utils/file.js';
import { arrayRemoveFalsy } from '../utils/array.js';

export interface FileExtensionValidatorOptions extends ValidatorExtensionOptions {
    /** An array or string of case-insensitive filename extensions, starting with a period character, for example `.png, .jpg`, or `['.png', '.jpg']` */
    accept?: string | string[];

    /** Formats the extensions for presentation in a validation message */
    format?: (
        extensions: string[],
        formatExtension: (extesion: string) => string | undefined
    ) => string;

    /** Formats a single extension, by default removes dot and converts to uppercase */
    formatExtension?: (extension: string) => string | undefined;
}

export const FileExtensionValidator = createValidatorExtension({
    name: 'FileExtensionValidator',
    props: {
        accept: [],
        format: (
            extensions: string[],
            formatExtension: (extension: string) => string | undefined
        ) => {
            return arrayRemoveFalsy(extensions.map((extension) => formatExtension(extension))).join(
                ', '
            );
        },

        formatExtension: (extension: string) => extension.substring(1).toUpperCase(),
    } as FileExtensionValidatorOptions,
    factory: ({ props, didSetProps }) => {
        let computedExtensions: string[] = [];

        function sanitizeExtensions(extensions: string[]) {
            return extensions
                .map((extension) => extension.trim())
                .filter((extension) => extension.startsWith('.'))
                .map((extension) => extension.toLowerCase());
        }

        didSetProps(({ accept }) => {
            computedExtensions = sanitizeExtensions(isString(accept) ? accept.split(',') : accept);
        });

        const validateEntry: ValidatorExtensionValidateFunction = (entry) => {
            const { format, formatExtension } = props;
            if (!isFileEntry(entry) || !isFile(entry.file)) {
                return null;
            }

            // get the file name
            const { name } = entry.file;

            // file has no name
            if (name === undefined) {
                return {
                    code: 'VALIDATION_FILE_NAME_MISSING',
                };
            }

            // get entry extension, if returns undefined
            const extension = getExtensionFromFilename(name)?.toLowerCase();

            // match types
            const didMatchSome = computedExtensions.some((ext) => ext === extension);

            // all good
            if (didMatchSome) {
                return null;
            }

            // error!
            return {
                code: 'VALIDATION_FILE_EXTENSION_MISMATCH',
                values: {
                    accept: format(computedExtensions, formatExtension),
                    count: computedExtensions.length,
                },
            };
        };

        const canValidateEntry: ValidatorExtensionCanValidateFunction = (entry) => {
            if (!isFileEntry(entry) || !isFile(entry.file)) {
                return false;
            }

            return (
                !!(isBlobOrFile(entry.file) && entry.file?.name) && computedExtensions.length > 0
            );
        };

        return {
            validateEntry,
            canValidateEntry,
        };
    },
});

declare module '../index.js' {
    interface FilePondElement {
        FileExtensionValidator: FileExtensionValidatorOptions;
    }
    interface DefineFilePondOptions {
        FileExtensionValidator?: FileExtensionValidatorOptions;
    }
}
