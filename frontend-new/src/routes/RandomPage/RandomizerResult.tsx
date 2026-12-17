import {useCallback, useEffect, useLayoutEffect, useRef} from 'react';

import {useBem} from 'application/hooks';

import {LuDices, LuFilm, LuGamepad2, LuSearchX, LuSparkles, LuTvMinimal} from 'react-icons/lu';
import {TRandomDraw, TRandomizerMode} from './randomizer';
import RandomCard from './views/RandomCard';
import RandomizerAnimation from './views/RandomizerAnimation/RandomizerAnimation';

interface IRandomizerResultProps {
    draw: TRandomDraw,
    mode: TRandomizerMode,
    onSpinComplete: () => void,
}

export default function RandomizerResult({draw, mode, onSpinComplete}: IRandomizerResultProps) {
    const bem = useBem('RandomPage');
    const result = useRef<HTMLDivElement>(null);
    const card = useRef<HTMLDivElement>(null);
    const poster = useRef<HTMLImageElement>(null);
    const spinEnd = useRef<DOMRect | undefined>(undefined);
    const hasWinner = draw.phase === 'spinning' || draw.phase === 'result';
    const hasOutcome = hasWinner || draw.phase === 'empty' || draw.phase === 'error';
    const isBusy = draw.phase === 'loading' || draw.phase === 'spinning';

    const revealWinner = useCallback((from?: DOMRect) => {
        spinEnd.current = from;
        onSpinComplete();
    }, [onSpinComplete]);

    useEffect(() => {
        if (hasOutcome) {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            result.current?.scrollIntoView({
                behavior: reduceMotion ? 'instant' : 'smooth',
                block: 'center',
            });
        }
    }, [hasOutcome]);

    useLayoutEffect(() => {
        if (draw.phase !== 'result') {
            return;
        }

        const from = spinEnd.current;
        spinEnd.current = undefined;
        if (!from || !card.current?.animate) {
            return;
        }

        const animations = [
            card.current.animate([{opacity: 0}, {opacity: 1}], {
                duration: 260,
                easing: 'ease-out',
            }),
        ];
        const image = poster.current;
        const to = image?.getBoundingClientRect();
        if (image && from.width && from.height && to?.width && to.height) {
            const dx = from.left + (from.width - to.width) / 2;
            const dy = from.top + (from.height - to.height) / 2;
            const scale = Math.min(from.width / to.width, from.height / to.height);
            animations.push(image.animate([
                {transform: `translate(${dx}px, ${dy}px) scale(${scale})`},
                {transform: 'none'},
            ], {
                duration: 480,
                easing: 'cubic-bezier(.2,.8,.2,1)',
            }));
        }

        return () => animations.forEach(animation => animation.cancel());
    }, [draw]);

    return (
        <div
            ref={result}
            className={bem.element('result-area')}
        >
            <section
                className={bem.element('result', {empty: !hasWinner && !isBusy})}
                aria-label='Результат'
                aria-live='polite'
                aria-busy={isBusy}
            >
                {draw.phase === 'spinning' && (
                    <RandomizerAnimation
                        mode={mode}
                        candidates={draw.candidates}
                        onComplete={revealWinner}
                    />
                )}
                {draw.phase === 'result' && (
                    <div
                        className={bem.element('result-card')}
                        ref={card}
                    >
                        <RandomCard
                            winner={draw.winner}
                            posterRef={poster}
                        />
                    </div>
                )}
                {(draw.phase === 'idle' || draw.phase === 'loading') && (
                    <div className={bem.element('placeholder')}>
                        <div className={bem.element('art')} aria-hidden>
                            <span><LuGamepad2 /></span>
                            <span><LuTvMinimal /></span>
                            <span><LuFilm /></span>
                            <LuSparkles />
                        </div>
                        <h2>{isBusy ? 'Ищем варианты…' : 'Что на сегодня?'}</h2>
                        {!isBusy && <p>Здесь появится игра, фильм или сериал.</p>}
                    </div>
                )}
                {(draw.phase === 'empty' || draw.phase === 'error') && (
                    <div className={bem.element('placeholder')}>
                        {draw.phase === 'empty' ? <LuSearchX aria-hidden /> : <LuDices aria-hidden />}
                        <h2>{draw.phase === 'empty' ? 'Ничего не нашлось' : 'Не удалось выбрать'}</h2>
                        <p>{draw.message}</p>
                    </div>
                )}
            </section>
        </div>
    );
}
