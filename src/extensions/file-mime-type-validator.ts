import type { FilePondFileEntry } from '../types/index.js';
import {
    createValidatorExtension,
    type ValidatorExtensionCanValidateFunction,
    type ValidatorExtensionOptions,
    type ValidatorExtensionValidateFunction,
} from './common/createValidatorExtension.js';
import { isBlobOrFile, isFileEntry, isString } from '../utils/test.js';
import { escapeRegExpString, upperCaseFirstLetter } from '../utils/string.js';
import { arrayRemoveFalsy } from '../utils/array.js';

export interface FileMimeTypeValidatorOptions extends ValidatorExtensionOptions {
    /** An array of accepted file mime types, also accepts the wildcard character for example `['image/*']` */
    accept?: string | (string | RegExp)[];

    /** Formats the mime types for presentation in a validation message. By default will call `formatMimeType` and join the resulting strings with ','. For wildcard mime types it will use the label set to locale fileMainType<type> */
    format?: (
        mimeTypes: string[],
        formatMimeType: (mimeType: string, type: string, subtype: string) => string | undefined
    ) => string;

    /** Called for individual mime types in the mime types list, receives `mimetype`,  `type`, and `subtype` by default will uppercase the last part of the mime types */
    formatMimeType?: (mimeType: string, type: string, subtype: string) => string | undefined;
}

export const FileMimeTypeValidator = createValidatorExtension({
    name: 'FileMimeTypeValidator',
    props: {
        accept: [],
        format: (
            mimeTypes: string[],
            formatMimeType: (mimeType: string, type: string, subtype: string) => string | undefined
        ) => {
            return arrayRemoveFalsy(
                mimeTypes.map((mimeType) => {
                    const [type, subtype] = mimeType.split('/');
                    return subtype === '*'
                        ? `fileMainType${upperCaseFirstLetter(type)}`
                        : formatMimeType(mimeType, type, subtype);
                })
            ).join(', ');
        },
        formatMimeType: (mimeType: string, type: string, subtype: string) => {
            return subtype.toUpperCase();
        },
    } as FileMimeTypeValidatorOptions,
    factory: ({ props, didSetProps }) => {
        /** Filter out non mimetype values */
        let filteredMimeTypes: (string | RegExp)[] = [];

        /** Mime types we can display in validation labels */
        let filteredMimeTypeLabels: string[] = [];

        /** Parses mimetypes and replaces wildcard mimetypes with regular expressions */
        let computedMimeTypes: RegExp[] = [];

        didSetProps(({ accept }) => {
            // sanitize input
            filteredMimeTypes = (isString(accept) ? accept.split(',') : accept)
                .map((mimeType: string | RegExp) =>
                    isString(mimeType) ? mimeType.trim().toLowerCase() : mimeType
                )
                .filter((mimeType: string | RegExp) => {
                    // test if this mimetype is an extension, else remove it
                    if (isString(mimeType)) {
                        if (mimeType.length === 0) {
                            return false;
                        }
                        return !mimeType.startsWith('.');
                    }
                    return true;
                });
            filteredMimeTypeLabels = filteredMimeTypes.filter(isString);

            // create regex to test with
            computedMimeTypes = filteredMimeTypes.map((mimeType) => {
                if (isString(mimeType)) {
                    return mimeTypeToRegExp(mimeType);
                }
                return mimeType;
            });
        });

        function mimeTypeToRegExp(mimeType: string): RegExp {
            // Handle wildcard mime types
            if (mimeType.includes('*')) {
                // split "type/" from "type/*"
                const type = mimeType.split('*')[0];
                // dont' match entire type, only first part
                return new RegExp('^' + escapeRegExpString(type), 'i');
            }

            // match entire type
            return new RegExp('^' + escapeRegExpString(mimeType) + '$', 'i');
        }

        const validateEntry: ValidatorExtensionValidateFunction = (entry) => {
            const { format, formatMimeType } = props;

            // at this point we know we geta filepondentry with a file
            const { type } = (entry as FilePondFileEntry & { file: File }).file;

            // match types (normalize type because it's allowed to have uppercase characters)
            const didMatchSome = computedMimeTypes.some((mimeType) =>
                mimeType.test(type.toLowerCase())
            );

            // returns error key so can be used with locale
            return didMatchSome
                ? null
                : {
                      code: 'VALIDATION_FILE_MIME_TYPE_MISMATCH',
                      values: {
                          accept: format(filteredMimeTypeLabels, formatMimeType),
                          count: filteredMimeTypes.length,
                      },
                  };
        };

        const canValidateEntry: ValidatorExtensionCanValidateFunction = (entry) => {
            if (!isFileEntry(entry)) {
                return false;
            }

            if (!isBlobOrFile(entry.file)) {
                return false;
            }

            if (computedMimeTypes.length === 0) {
                return false;
            }

            // has a type and it's not empty
            return !!entry.file.type;
        };

        return {
            validateEntry,
            canValidateEntry,
        };
    },
});

declare module '../index.js' {
    interface FilePondElement {
        FileMimeTypeValidator: FileMimeTypeValidatorOptions;
    }
    interface DefineFilePondOptions {
        FileMimeTypeValidator?: FileMimeTypeValidatorOptions;
    }
}
