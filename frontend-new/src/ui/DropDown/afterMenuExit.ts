// Keep the portal mounted through the exit, unless the user reopens it.
export default function afterMenuExit(menu: HTMLElement | null, onExit: () => void) {
    const animations = menu?.getAnimations();
    if (!animations?.length) {
        onExit();
        return;
    }

    let cancelled = false;
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        if (!cancelled) onExit();
    });
    return () => { cancelled = true; };
}
