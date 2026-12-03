import { type EntryListFunctions } from '../../types/index.js';
import { type MediaVideoOptions } from '../../elements/FilePondEntryList/components/MediaVideo/index.js';
import {
    createButton,
    createDefaultSpringElement,
    createEntryMatcher,
    createSpringPane,
    getExtensionByAction,
    hasExtensionWithProp,
    hasExtensionWithStatusCode,
    whenEntryHasAction,
    whenEntryIs,
    whenEntryNotHasStatus,
} from '../common/index.js';
import { RangeInput } from '../../elements/components/RangeInput/index.js';
import { supportsRequestFullscreen } from '../../utils/support.js';
import { toTime } from '../../utils/date.js';
import {
    type NodeContext,
    type NodeData,
    type NodeTree,
    type TemplateNode,
    withNodeTree,
} from '../../elements/common/nodeTree.js';
import { boolToAttributeValue } from '../../utils/dom.js';
import { MediaVideo } from '../../elements/FilePondEntryList/components/MediaVideo/index.js';
import { EntryActivityIndicator } from '../../elements/FilePondEntryList/components/EntryActivityIndicator/index.js';
import {
    type MediaImageOptions,
    MediaImage,
} from '../../elements/FilePondEntryList/components/MediaImage/index.js';
import { ElementPane } from '../../elements/components/ElementPane/index.js';
import { TimeIndicator } from '../../elements/components/TimeIndicator/index.js';
import { passthrough } from '../../utils/placeholder.js';
import { EMPTY_OBJECT } from '../../utils/object.js';
import { toSpaceSeparatedString } from '../../elements/common/string.js';

type RetainOmit<T, K extends keyof T> = {
    [P in keyof T as P extends K ? never : P]: T[P];
};

export type { MediaVideoOptions, MediaImageOptions };

/**
 * Options to configure the video view
 */
export type VideoViewOptions = RetainOmit<MediaVideoOptions, 'class' | 'children'>;

/**
 * Options to configure the video view
 */
export type ImageViewOptions = RetainOmit<MediaImageOptions, 'class'>;

export type AppendMediaViewOptions = {
    /** Enable edit button */
    enableEdit?: boolean;

    /** Enable reset button */
    enableReset?: boolean;

    /** Controls order */
    justifyControls: 'start' | 'end';
};

export type AppendEntryImageViewOptions = ImageViewOptions & AppendMediaViewOptions;

export type AppendEntryVideoViewOptions = VideoViewOptions & AppendMediaViewOptions;

export function createEditMediaButton(options?: { action?: string; part?: string }) {
    const { action = 'editMedia', part } = options ?? {};

    return {
        key: 'button-media-edit',
        component: EntryActivityIndicator,
        props: ({ id, entry }: NodeData, { updateEntryState }: EntryListFunctions) => ({
            buttonPart: toSpaceSeparatedString('media-button', part),
            states: [
                {
                    // waiting for transform
                    codes: [
                        'TRANSFORM_IDLE',
                        'TRANSFORM_CANCEL',
                        'TRANSFORM_COMPLETE',
                        'TRANSFORM_BUSY',
                        'TRANSFORM_ERROR',
                    ],
                    button: createButton('button-transform-activate', {
                        icon: 'mediaEdit',
                        disabled: hasExtensionWithStatusCode(entry, [
                            'STORE_QUEUED',
                            'STORE_BUSY',
                            'TRANSFORM_BUSY',
                        ]),
                        onclick: () => updateEntryState?.(id, { [action]: true }),
                    }),
                },
                {
                    codes: ['TRANSFORM_PREPARE'],
                    progress: true,
                    button: createButton('button-transform-abort', {
                        icon: 'abort',
                        disabled: hasExtensionWithStatusCode(entry, [
                            'STORE_QUEUED',
                            'STORE_BUSY',
                            'TRANSFORM_BUSY',
                            'TRANSFORM_ERROR',
                        ]),
                        onclick: () =>
                            updateEntryState(id, {
                                [action]: null,
                            }),
                    }),
                },
            ],
        }),
    };
}

export function createResetMediaButton(options?: { action?: string; part?: string }) {
    const { action = 'editMedia', part } = options ?? {};
    return createButton('button-media-reset', {
        props: ({ id, entry }: NodeData, { updateEntryState }: EntryListFunctions) => ({
            part: toSpaceSeparatedString('media-button', part),
            disabled:
                hasExtensionWithStatusCode(entry, [
                    'STORE_QUEUED',
                    'STORE_BUSY',
                    'TRANSFORM_PREPARE',
                    'TRANSFORM_BUSY',
                ]) || !getExtensionByAction(entry, action)?.input,
            icon: 'mediaReset',
            label: 'reset',
            title: 'reset',
            onclick: () => updateEntryState?.(id, { [action]: false }),
        }),
    });
}

function createMediaSpringPane(key: string): TemplateNode {
    return {
        key,
        component: ElementPane,
        data: (currentData: NodeData | undefined): NodeData => {
            return currentData ? { ...currentData, ...getMediaContextReference(currentData) } : {};
        },
        spring: ({ visualRect, media }: NodeData) => {
            // note that the spring is initialised with an empty data object {}
            return {
                opacity: {
                    instant: media?.isCached,
                    value: visualRect?.height > 0 ? 1 : 0,
                    config: {
                        stiffness: 0.1,
                        damping: 0.85,
                        precision: 0.1,
                    },
                },
            };
        },
        props: ({ visualRect, opacity }: NodeData) => {
            return {
                part: 'media-pane',
                class: 'media-pane',
                width: visualRect.width,
                height: visualRect.height,
                opacity,
            };
        },
    };
}

export function createImageView(options?: ImageViewOptions) {
    const { objectFit = undefined } = options ?? {};

    return createDefaultSpringElement({
        key: 'entry-image-spring',
        props: {
            class: 'entry-media',
            part: 'entry-media',

            // propagate visualRect
            beforeRenderChildren: passthrough,
        },
        children: [
            {
                key: 'entry-image',
                component: MediaImage,
                data: false,
                props: options,
            },
            {
                if: {
                    test: () => objectFit === 'contain',
                    then: createMediaSpringPane('entry-image-pane'),
                },
            },
            createSpringPane({
                key: 'entry-image-overlay',
                class: 'media-overlay',
                part: 'media-overlay',
            }),
        ],
    });
}

function getMediaContextReference({ entry }: NodeData): NodeData {
    const { media, video } = entry.extensionState.EntryListView || {};
    return {
        media,
        video,
    };
}

export function createVideoView(options?: VideoViewOptions) {
    const { objectFit = undefined } = options ?? {};
    return createDefaultSpringElement({
        key: 'entry-video-spring',
        props: {
            class: 'entry-media',
            part: 'entry-media',
            beforeRenderChildren: passthrough,
        },
        children: [
            {
                key: 'entry-video',
                component: MediaVideo,
                props: options,
            },
            {
                if: {
                    test: () => objectFit === 'contain',
                    then: createMediaSpringPane('entry-video-pane'),
                },
            },
            createSpringPane({
                key: 'entry-video-overlay',
                class: 'media-overlay',
                part: 'media-overlay',
            }),
        ],
    });
}

export function createMediaControlGroup(options?: {
    key?: string;
    justifyContent?: 'stretch' | 'start' | 'end';
}) {
    const { key, justifyContent } = options || {};

    const klass =
        'media-control-group' + (justifyContent ? ` justify-content-${justifyContent}` : '');

    return withNodeTree(
        createDefaultSpringElement({
            key,
            props: {
                subtag: 'element-stack',
                class: klass,

                // pass visualRect to children
                beforeRenderChildren: passthrough,
            },
            children: [
                createSpringPane({
                    key: 'media-control-group-background',
                    class: 'media-control-pane',
                }),
            ],
        })
    );
}

export function createMediaControl(options?: { key?: string; part?: string }) {
    const { key, part } = options || {};
    return withNodeTree(
        createDefaultSpringElement({
            key,
            props: {
                subtag: 'element-stack',
                class: 'media-control',
                part: toSpaceSeparatedString('media-control', part),

                // pass visualRect to children
                beforeRenderChildren: passthrough,
            },
            children: [
                createSpringPane({
                    key: 'media-control-background',
                    class: 'media-control-pane',
                }),
            ],
        })
    );
}

export function createMediaControls(options?: {
    key?: string;
    justifyContent?: 'stretch' | 'start' | 'end';
}) {
    const { key = 'media-controls', justifyContent } = options || {};
    const klass =
        'entry-media-controls' + (justifyContent ? ` justify-content-${justifyContent}` : '');
    return withNodeTree({
        if: {
            test: ({ entry }: NodeData) => {
                const { media } = getMediaContextReference({ entry });
                return media && media.isReady;
            },
            then: {
                key,
                tag: 'element-stack',
                data: (currentData: NodeData = EMPTY_OBJECT) => {
                    return { ...currentData, ...getMediaContextReference(currentData) };
                },
                attrs: (data: NodeData) => {
                    const { media, video } = data;
                    return {
                        class: klass,
                        part: 'media-controls',
                        'data-media-is-visible': boolToAttributeValue(media?.isVisible),
                        'data-media-is-playing': boolToAttributeValue(video?.isPlaying),
                    };
                },
            },
        },
    });
}

export function createTogglePlaybackButton() {
    const key = 'toggle-playback';
    return createDefaultSpringElement({
        key: key + '-spring',
        props: {
            class: key,
            part: 'media-control-' + key,
        },
        children: createButton(key, ({ video }: NodeData) => ({
            part: 'media-button',
            icon: video?.isPaused ? 'mediaPlay' : 'mediaPause',
        })),
    });
}

export function createToggleAudioButton() {
    const key = 'toggle-audio';
    return createDefaultSpringElement({
        key: key + '-spring',
        props: {
            class: key,
            part: 'media-control-' + key,
        },
        children: createButton(key, ({ video }: NodeData) => {
            return {
                part: 'media-button',
                icon: video?.isMute ? 'mediaSilent' : video?.isMuted ? 'mediaUnmute' : 'mediaMute',
                disabled: video?.isMute,
            };
        }),
    });
}

export function createToggleFullscreenButton() {
    const key = 'toggle-fullscreen';
    return {
        // only added when fullscreen is supported
        if: {
            test: supportsRequestFullscreen,
            then: createDefaultSpringElement({
                key: key + '-spring',
                props: {
                    class: key,
                    part: 'media-control-' + key,
                },
                children: createButton('toggle-fullscreen', {
                    part: 'media-button',
                    icon: 'mediaFullscreen',
                }),
            }),
        },
    };
}

export function createMediaScrubber() {
    const key = 'media-scrubber';
    return createDefaultSpringElement({
        key: key + '-spring',
        props: {
            class: key,
            part: 'media-control-' + key,
        },
        children: [
            {
                key,
                component: RangeInput,
                data: ({ video } = EMPTY_OBJECT) => {
                    return { video };
                },
                props: ({ video }: NodeData, { reduceMotion, springOptions }: NodeData) => {
                    return {
                        part: key,
                        step: video?.framesPerSecond,
                        value: video?.time,
                        min: 0,
                        max: video?.duration,
                        reduceMotion,
                        springOptions,
                    };
                },
            },
        ],
    });
}

export function createMediaScrubberTitle() {
    return {
        key: 'media-scrubber-title',
        tag: 'time',
        data: ({ hoverValue }: NodeData) => ({
            time: toTime(hoverValue),
        }),
        attrs: ({ time }: NodeData) => ({
            datetime: time,
        }),
        children: `{{time}}`,
    };
}

export function createMediaTimeIndicator() {
    const key = 'media-time-indicator';
    return createDefaultSpringElement({
        key: key + '-spring',
        props: {
            class: key,
            part: 'media-control-' + key,
        },
        children: {
            key,
            component: TimeIndicator,
            data: ({ video } = EMPTY_OBJECT) => {
                return { video };
            },
            props: ({ video }: NodeData) => ({
                timeISO: video?.timeISO,
                timeLabel: video?.timeLabel,
                durationISO: video?.durationISO,
                durationLabel: video?.durationLabel,
            }),
        },
    });
}

const entryIsImage = createEntryMatcher('image');

function createTransformControls(options?: {
    enableEdit?: boolean;
    enableReset?: boolean;
    justifyControls?: 'start' | 'end';
}) {
    const { enableEdit = true, enableReset = true, justifyControls = 'end' } = options ?? {};

    const canTransform = enableEdit || enableReset;

    const transformControls = [
        enableReset &&
            createMediaControl({ part: 'media-control-button-reset' }).append(
                createResetMediaButton({ part: 'media-button-reset' })
            ),
        enableEdit &&
            createMediaControl({ part: 'media-control-button-edit' }).append(
                createEditMediaButton({ part: 'media-button-edit' })
            ),
    ];

    if (justifyControls === 'start') {
        transformControls.reverse();
    }

    return canTransform ? whenEntryHasAction('editMedia').append(...transformControls) : false;
}

export function appendEntryImageView(
    template: TemplateNode[],
    options?: AppendEntryImageViewOptions
) {
    const {
        enableEdit = true,
        enableReset = true,
        justifyControls = 'end',
        ...imageOptions
    } = options ?? {};

    const justifyContent = justifyControls;

    const transformControlsGroup = createTransformControls(options);

    withNodeTree(template)
        .find('entry')
        .append(
            whenEntryIs((entry: any) => {
                return entryIsImage(entry) || hasExtensionWithProp(entry, 'poster');
            }).append(
                createImageView(imageOptions),
                transformControlsGroup &&
                    whenEntryHasAction('editMedia').append(
                        createMediaControls({ justifyContent }).append(transformControlsGroup)
                    )
            )
        );

    return template;
}

export function appendEntryVideoView(
    template: TemplateNode[],
    options?: AppendEntryVideoViewOptions
) {
    const {
        enableEdit = true,
        enableReset = true,

        justifyControls = 'end',

        ...videoOptions
    } = options ?? {};

    const mediaControlGroup = createMediaControlGroup({ key: 'video-controls' }).append(
        createTogglePlaybackButton(),
        createMediaScrubber(),
        createMediaTimeIndicator(),
        createToggleAudioButton()
    );

    const transformControlsGroup = createTransformControls(options);

    const controls: (false | NodeTree)[] =
        justifyControls === 'end'
            ? [mediaControlGroup, transformControlsGroup]
            : [transformControlsGroup, mediaControlGroup];

    withNodeTree(template)
        .update('entry', (node: any) => {
            node.routes = {
                'toggle-playback:click': 'entry-video.togglePlayback',
                'toggle-audio:click': 'entry-video.toggleAudio',
                'toggle-fullscreen:click': 'entry-video.toggleFullscreen',
                'media-scrubber:input': 'entry-video.setCurrentTime',
            };
        })
        .append(
            whenEntryIs('video').append(
                createVideoView(videoOptions),
                whenEntryNotHasStatus('error').append(
                    createMediaControls({ justifyContent: justifyControls }).append(...controls)
                )
            )
        );
    return template;
}
