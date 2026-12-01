<script lang="ts">
    import { Spring } from 'svelte/motion';
    import { measurable } from '../attachments/measurable.js';
    import { rectFromBounds, type Rect } from '../../utils/rect.js';
    import { ElementPane } from '../components/ElementPane/index.js';
    import type { FilePondSvelteComponentOptions } from '../FilePondSvelteComponent/index.svelte.js';
    import type { Bounds } from '../../utils/bounds.js';
    import { onDestroy } from 'svelte';
    import { createMotionStateObserver, shouldReduceMotion } from '../common/motionState.svelte.js';

    let { reducedMotionPreference, springOptions }: FilePondSvelteComponentOptions = $props();

    const callbacks = {
        updateRect: (rect: Rect) => {},
        computeRect: (rect: Rect) => {},
    };

    export function setUpdateRectCallback(cb: (rect: Rect) => void) {
        callbacks.updateRect = cb;
    }

    export function setComputeRectCallback(cb: (rect: Rect) => void) {
        callbacks.computeRect = cb;
    }

    // is a state so it triggers pane redraw
    let rootRect = $state.raw() as Rect;

    // update motion preference
    const motionStateObserver = createMotionStateObserver();
    const reduceMotion = $derived(
        shouldReduceMotion(motionStateObserver.current, reducedMotionPreference)
    );

    // update spring
    const rootRectSpring = new Spring<Rect | undefined>(undefined, {
        precision: 1,
    }) as Spring<Rect>;
    $effect(() => {
        if (!springOptions) {
            return;
        }

        Object.assign(rootRectSpring, springOptions);
    });
    $effect(() => {
        rootRectSpring.set(rootRect, { instant: reduceMotion });
    });

    function handleMeasure(bounds: Bounds) {
        const rect = rectFromBounds(bounds);

        // new root rect
        callbacks.computeRect(rect);

        // update so animation can start
        rootRect = rect;
    }

    $effect(() => {
        callbacks.updateRect(rootRectSpring.current);
    });

    onDestroy(() => {
        motionStateObserver.destroy();
    });
</script>

<div
    class="root"
    {@attach measurable({
        onmeasure: handleMeasure,
        onmeasuresync: handleMeasure,
    })}
>
    {#if rootRectSpring.current}
        <ElementPane width={rootRectSpring.current.width} height={rootRectSpring.current.height}
        ></ElementPane>
    {/if}
</div>
