import {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {FaRegImage} from 'react-icons/fa';

import {useBem} from 'application/hooks';

import {getCandidatePoster, getCandidateTitle, TRandomCandidate, TRandomizerMode} from '../../randomizer';
import './RandomizerAnimation.scss';
import {animateDeck, animateReel, animateWheel} from './animations';

const MAX_POSTERS = 6;
const REEL_TURNS = 3;

interface IRandomizerAnimationProps {
    mode: TRandomizerMode,
    candidates: TRandomCandidate[],
    onComplete: (winnerRect?: DOMRect) => void,
}

function Poster({candidate}: {candidate: TRandomCandidate}) {
    const bem = useBem('RandomizerAnimation');
    const [imageFailed, setImageFailed] = useState(false);
    const poster = getCandidatePoster(candidate);
    const hasImage = Boolean(poster && !imageFailed);

    return (
        <div className={bem.element('poster', {image: hasImage})}>
            {hasImage
                ? (
                    <img
                        src={poster}
                        className={bem.element('poster-image')}
                        alt=''
                        onError={() => setImageFailed(true)}
                    />
                )
                : <FaRegImage className={bem.element('poster-placeholder')} />
            }
            <span className={bem.element('poster-title')}>{getCandidateTitle(candidate)}</span>
        </div>
    );
}

function Reel({lineup, winnerIndex}: {lineup: TRandomCandidate[], winnerIndex: number}) {
    const bem = useBem('RandomizerAnimation');
    const slots = lineup.length * (REEL_TURNS + 1) + 3;
    const finalIndex = lineup.length * REEL_TURNS + winnerIndex;

    return (
        <>
            <div className={bem.element('track-window')}>
                <div
                    className={bem.element('track')}
                    data-track
                >
                    {Array.from({length: slots}, (_, index) => (
                        <div
                            key={index}
                            data-winner={index === finalIndex || undefined}
                        >
                            <Poster candidate={lineup[index % lineup.length]} />
                        </div>
                    ))}
                </div>
            </div>
            <div className={bem.element('reel-marker')} />
        </>
    );
}

function Deck({lineup}: {lineup: TRandomCandidate[]}) {
    const bem = useBem('RandomizerAnimation');
    const backCards = lineup.slice(0, 2);

    return (
        <div className={bem.element('deck')}>
            {backCards.map((candidate, index) => (
                <div
                    key={index}
                    className={bem.element('deck-back', {right: index === 0})}
                >
                    <Poster candidate={candidate} />
                </div>
            ))}
            {lineup.map((candidate, index) => (
                <div
                    key={index}
                    className={bem.element('deck-card')}
                    style={{zIndex: lineup.length - index}}
                    data-card
                    data-winner={index === lineup.length - 1 || undefined}
                >
                    <Poster candidate={candidate} />
                </div>
            ))}
        </div>
    );
}

function Wheel({lineup, winnerIndex}: {lineup: TRandomCandidate[], winnerIndex: number}) {
    const bem = useBem('RandomizerAnimation');
    const sector = 360 / lineup.length;
    const colors = lineup.map((_, index) => {
        const start = index * sector;
        const end = start + sector;
        return `var(--sector-${index + 1}) ${start}deg ${end - 1}deg, var(--sector-line) ${end - 1}deg ${end}deg`;
    });

    return (
        <div className={bem.element('wheel-frame')}>
            <div
                className={bem.element('wheel')}
                style={{backgroundImage: `conic-gradient(from ${-sector / 2}deg, ${colors.join(',')})`}}
                data-wheel
            >
                {lineup.map((candidate, index) => {
                    const angle = index * sector;
                    const radians = angle * Math.PI / 180;
                    return (
                        <div
                            key={index}
                            className={bem.element('wheel-poster')}
                            style={{
                                left: `${50 + Math.sin(radians) * 34}%`,
                                top: `${50 - Math.cos(radians) * 34}%`,
                                rotate: `${angle}deg`,
                            }}
                            data-winner={index === winnerIndex || undefined}
                        >
                            <Poster candidate={candidate} />
                        </div>
                    );
                })}
            </div>
            <div className={bem.element('wheel-hub')}>✦</div>
            <div className={bem.element('wheel-marker')} />
        </div>
    );
}

export default function RandomizerAnimation({mode, candidates, onComplete}: IRandomizerAnimationProps) {
    const bem = useBem('RandomizerAnimation');
    const stage = useRef<HTMLDivElement>(null);
    const winner = candidates[0];
    const lineup = useMemo(() => {
        const visibleCandidates = candidates.slice(0, MAX_POSTERS);
        return visibleCandidates.sort((left, right) => {
            const title = getCandidateTitle(left);
            return title.localeCompare(getCandidateTitle(right), 'ru');
        });
    }, [candidates]);
    const winnerIndex = lineup.indexOf(winner);

    useLayoutEffect(() => {
        const container = stage.current;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (!container?.animate || reducedMotion.matches) {
            onComplete();
            return;
        }

        let animations: Animation[];
        switch (mode) {
            case 'reel': {
                const track = container.querySelector<HTMLElement>('[data-track]');
                animations = track
                    ? animateReel(track, track.children.length, Math.floor(lineup.length / 2), lineup.length * REEL_TURNS + winnerIndex)
                    : [];
                break;
            }
            case 'deck':
                animations = animateDeck(container.querySelectorAll<HTMLElement>('[data-card]'));
                break;
            case 'wheel': {
                const wheel = container.querySelector<HTMLElement>('[data-wheel]');
                animations = wheel
                    ? animateWheel(wheel, winnerIndex * 360 / lineup.length)
                    : [];
                break;
            }
        }

        let active = true;
        const finish = (settled: boolean) => {
            if (active) {
                active = false;
                const winnerSlot = settled ? container.querySelector('[data-winner]') : null;
                onComplete(winnerSlot?.getBoundingClientRect());
            }
        };
        const onMotionChange = () => {
            if (reducedMotion.matches) {
                finish(false);
            }
        };
        reducedMotion.addEventListener('change', onMotionChange);
        void Promise.all(animations.map(animation => animation.finished))
            .then(() => finish(true), () => finish(false));

        return () => {
            active = false;
            reducedMotion.removeEventListener('change', onMotionChange);
            animations.forEach(animation => animation.cancel());
        };
    }, [mode, lineup.length, winnerIndex, onComplete]);

    return (
        <div
            className={bem.block()}
            ref={stage}
            aria-hidden='true'
        >
            {mode === 'reel' && (
                <Reel
                    lineup={lineup}
                    winnerIndex={winnerIndex}
                />
            )}
            {mode === 'deck' && <Deck lineup={[...lineup.filter(candidate => candidate !== winner), winner]} />}
            {mode === 'wheel' && (
                <Wheel
                    lineup={lineup}
                    winnerIndex={winnerIndex}
                />
            )}
        </div>
    );
}
