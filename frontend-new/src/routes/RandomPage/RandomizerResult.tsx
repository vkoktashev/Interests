import {useEffect, useRef, useState} from 'react';

import {useBem} from 'application/hooks';

import {getCandidatePoster, getCandidateTitle, TRandomCandidate, TRandomDraw} from './randomizer';
import RandomCard from './views/RandomCard';

const REEL_CYCLES = 4;
const REEL_SPIN_MS = 6400;
const REEL_HOLD_MS = 500;
const MAX_REEL_TITLES = 10;

function RandomizerReel({candidates, onComplete}: {candidates: TRandomCandidate[], onComplete: () => void,}) {
    const bem = useBem('RandomPage');
    const viewport = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const [isSettled, setSettled] = useState(false);
    const titleCount = Math.min(candidates.length, MAX_REEL_TITLES);
    const titles = Array.from({length: titleCount}, (_, index) => {
        const candidateIndex = titleCount === 1 ? 0 : Math.round(index * (candidates.length - 1) / (titleCount - 1));
        return getCandidateTitle(candidates[candidateIndex]);
    });

    useEffect(() => {
        const poster = getCandidatePoster(candidates[0]);
        if (poster) {
            new Image().src = poster;
        }
    }, [candidates]);

    useEffect(() => {
        const reel = viewport.current;
        const reelTrack = track.current;
        const itemHeight = reelTrack?.firstElementChild?.getBoundingClientRect().height;
        if (!reel || !reelTrack || !itemHeight) {
            onComplete();
            return;
        }

        const centerOffset = (reel.clientHeight - itemHeight) / 2;
        const distance = REEL_CYCLES * titleCount * itemHeight - centerOffset;
        const start = performance.now();
        let holdTimer: number;
        let frame = requestAnimationFrame(function tick(time) {
            const progress = Math.max(0, Math.min(1, (time - start) / REEL_SPIN_MS));
            const offset = distance * (1 - (1 - progress) ** 2);
            reelTrack.style.transform = `translate3d(0, ${-offset}px, 0)`;
            if (progress < 1) {
                frame = requestAnimationFrame(tick);
            } else {
                setSettled(true);
                holdTimer = window.setTimeout(onComplete, REEL_HOLD_MS);
            }
        });
        return () => {
            cancelAnimationFrame(frame);
            window.clearTimeout(holdTimer);
        };
    }, [onComplete, titleCount]);

    return (
        <div className={bem.element('reel')} ref={viewport} aria-hidden='true'>
            <div className={bem.element('reel-focus', {hold: isSettled})} />
            <div className={bem.element('reel-track')}>
                <div className={bem.element('reel-track-inner')} ref={track}>
                    {Array.from({length: REEL_CYCLES + Math.ceil(8 / titleCount) + 1}, (_, cycle) => (
                        titles.map((title, index) => (
                            <div className={bem.element('reel-item')} key={cycle * titleCount + index}>{title}</div>
                        ))
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function RandomizerResult({draw, onSpinComplete}: {draw: TRandomDraw, onSpinComplete: () => void,}) {
    const bem = useBem('RandomPage');
    const result = useRef<HTMLDivElement>(null);
    const hasWinner = draw.phase === 'spinning' || draw.phase === 'result';
    const hasOutcome = hasWinner || draw.phase === 'empty' || draw.phase === 'error';
    const isBusy = draw.phase === 'loading' || draw.phase === 'spinning';

    useEffect(() => {
        if (hasOutcome) {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            result.current?.scrollIntoView({behavior: reduceMotion ? 'instant' : 'smooth', block: 'center'});
        }
    }, [hasOutcome]);

    return (
        <section
            ref={result}
            className={bem.element('result', {empty: !hasWinner && !isBusy})}
            aria-label='Результат'
            aria-live='polite'
            aria-busy={isBusy}
        >
            {draw.phase === 'spinning' && <RandomizerReel candidates={draw.candidates} onComplete={onSpinComplete} />}
            {draw.phase === 'result' && <RandomCard winner={draw.winner} />}
            {draw.phase === 'loading' && <p className={bem.element('result-placeholder')}>Собираем список…</p>}
            {(draw.phase === 'empty' || draw.phase === 'error') && (
                <p className={bem.element('result-placeholder')}>{draw.message}</p>
            )}
            {draw.phase === 'idle' && <p className={bem.element('result-placeholder')}>Здесь появится результат.</p>}
        </section>
    );
}
