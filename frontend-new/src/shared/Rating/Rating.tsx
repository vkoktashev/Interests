import {useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {LuEye, LuEyeOff} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import RatingStar from './RatingStar';
import './rating.scss';

interface IRatingBlockProps {
    initialRating?: number,
    readonly?: boolean,
    disabled?: boolean,
    onChange?: (value: number) => void,
    className?: string,
    withEye?: boolean,
}

const scores = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const episodeScores = [0, ...scores];

function moveFocus(event: KeyboardEvent<HTMLButtonElement>) {
    const button = event.currentTarget;
    const group = button.parentElement;
    const next = {
        ArrowLeft: button.previousElementSibling ?? group.lastElementChild,
        ArrowRight: button.nextElementSibling ?? group.firstElementChild,
        Home: group.firstElementChild,
        End: group.lastElementChild,
    }[event.key];

    if (next instanceof HTMLButtonElement) {
        event.preventDefault();
        next.focus();
    }
}

export function RatingBlock({initialRating, readonly, disabled, onChange, className, withEye}: IRatingBlockProps) {
    const bem = useBem('rating-block');
    const group = useRef<HTMLDivElement>(null);
    const hint = useRef<HTMLSpanElement>(null);
    const [preview, setPreview] = useState<number | null>(null);
    const [feedback, setFeedback] = useState<{value: number, reset: boolean} | null>(null);
    const score = initialRating ?? (withEye ? -1 : 0);
    const values = withEye ? episodeScores : scores;
    const locked = readonly || disabled;
    const hintValue = feedback?.value ?? (locked ? null : preview);
    const shown = locked ? score : preview ?? score;
    const watched = shown >= 0;
    const Eye = watched ? LuEye : LuEyeOff;

    useLayoutEffect(() => {
        if (hintValue == null) return;
        const button = group.current?.children[hintValue - values[0]];
        const tooltip = hint.current;
        if (!button || !tooltip) return;

        // Episode lists clip their contents while collapsing. Anchor the portal to the fixed-size button.
        const position = () => {
            const rect = button.getBoundingClientRect();
            const center = rect.left + rect.width / 2;
            const half = tooltip.offsetWidth / 2;
            const left = Math.max(half + 6, Math.min(center, window.innerWidth - half - 6));
            tooltip.style.left = `${left}px`;
            tooltip.style.top = `${rect.top + rect.height / 2}px`;
            tooltip.style.setProperty('--arrow-offset', `${center - left}px`);
        };
        position();
        window.addEventListener('scroll', position, true);
        window.addEventListener('resize', position);
        return () => {
            window.removeEventListener('scroll', position, true);
            window.removeEventListener('resize', position);
        };
    }, [hintValue, feedback, values]);

    useEffect(() => {
        if (!feedback) return;
        const timer = window.setTimeout(() => setFeedback(null), 550);
        return () => window.clearTimeout(timer);
    }, [feedback]);

    function previewScore(value: number) {
        setFeedback(null);
        setPreview(value);
    }

    function choose(value: number) {
        const reset = value > 0 && value === score;
        setPreview(null);
        setFeedback({value, reset});
        onChange?.(reset ? 0 : value);
    }

    return (
        <div
            ref={group}
            className={bem(bem.block({disabled}), className)}
            role='group'
            aria-label='Оценка'
            onPointerLeave={() => setPreview(null)}
            onPointerCancel={() => setPreview(null)}
            onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setPreview(null);
            }}
        >
            {values.map(value => {
                const eye = value === 0;
                const current = value === score;
                const active = !locked && preview === value;
                const confirming = feedback?.value === value;
                const label = eye ? 'Просмотрено без оценки' : `${value} из 10`;
                return (
                    <button
                        key={value}
                        type='button'
                        disabled={locked}
                        tabIndex={value === Math.max(values[0], score) ? 0 : -1}
                        aria-label={current && !eye ? `${label}, снять оценку` : label}
                        aria-pressed={current}
                        className={bem.element('choice', {eye, filled: value <= shown, active, confirming})}
                        onPointerEnter={event => {
                            if (event.pointerType !== 'touch') previewScore(value);
                        }}
                        onPointerDown={() => previewScore(value)}
                        onFocus={event => {
                            if (event.currentTarget.matches(':focus-visible')) previewScore(value);
                        }}
                        onKeyDown={moveFocus}
                        onClick={() => choose(value)}
                    >
                        {eye ? <Eye aria-hidden /> : <RatingStar filled={value <= shown} />}
                        {confirming && !feedback.reset && (
                            <svg className={bem.element('rays')} viewBox='0 0 32 32' aria-hidden>
                                <path d='M16 1v3 M16 28v3 M1 16h3 M28 16h3 M5 5l2 2 M25 25l2 2 M5 27l2-2 M25 7l2-2' />
                            </svg>
                        )}
                    </button>
                );
            })}
            {hintValue != null && createPortal(
                <span
                    ref={hint}
                    aria-hidden
                    className={bem.element('hint', {confirming: !!feedback})}
                >
                    {feedback?.reset ? 'Снято' : hintValue === 0 ? 'Просмотрено' : hintValue}
                </span>,
                document.body,
            )}
        </div>
    );
}
