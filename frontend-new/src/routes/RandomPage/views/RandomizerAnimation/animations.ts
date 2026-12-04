const SPIN_EASING = 'cubic-bezier(.12,.66,.15,1)';
const SPIN_DURATION = 3200;

function spin(element: HTMLElement, from: string, to: string) {
    return element.animate([
        {
            transform: from,
            easing: SPIN_EASING,
        },
        {
            transform: to,
            offset: 0.94,
        },
        {transform: to},
    ], {
        duration: SPIN_DURATION,
        fill: 'both',
    });
}

export function animateReel(track: HTMLElement, count: number, startIndex: number, endIndex: number) {
    const position = (index: number) => `translate(${-100 * (index + 0.5) / count}%, -50%)`;
    return [spin(track, position(startIndex), position(endIndex))];
}

export function animateDeck(cards: NodeListOf<HTMLElement>) {
    const start = (index: number) => index * 195 + index ** 2 * 24;

    return Array.from(cards, (card, index) => {
        if (index === cards.length - 1) {
            return card.animate([
                {transform: 'rotate(-2.5deg)'},
                {
                    transform: 'rotate(0) scale(1.05)',
                    offset: 0.55,
                },
                {transform: 'rotate(0)'},
            ], {
                delay: start(index),
                duration: 460,
                easing: 'ease-out',
                fill: 'forwards',
            });
        }

        const direction = index % 2 === 0 ? 1 : -1;
        return card.animate([
            {
                transform: 'rotate(-2.5deg)',
                opacity: 1,
            },
            {
                transform: `translate(${direction * 118}%, -20%) rotate(${direction * 27}deg) scale(.86)`,
                opacity: 0,
            },
        ], {
            delay: start(index),
            duration: start(index + 1) - start(index),
            easing: 'cubic-bezier(.43,.03,.75,.70)',
            fill: 'forwards',
        });
    });
}

export function animateWheel(wheel: HTMLElement, winnerAngle: number) {
    return [spin(wheel, 'rotate(0deg)', `rotate(${1080 - winnerAngle}deg)`)];
}
