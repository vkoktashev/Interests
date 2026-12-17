import {useCallback, useState} from 'react';
import {getApiErrorMessage} from 'application/api';

import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';

import {IRandomizerValues, RANDOM_CATEGORIES, RANDOMIZER_MODES, TRandomDraw, TRandomizerMode} from './randomizer';
import {useRandomDrawMutation} from './randomizerApi';
import RandomizerForm from './RandomizerForm';
import RandomizerResult from './RandomizerResult';
import './RandomPage.scss';

const MODE_STORAGE_KEY = 'interests.randomizer.mode';

function readMode(): TRandomizerMode {
    try {
        const savedMode = window.localStorage.getItem(MODE_STORAGE_KEY);
        return RANDOMIZER_MODES.find(({id}) => id === savedMode)?.id ?? RANDOMIZER_MODES[0].id;
    } catch {
        return RANDOMIZER_MODES[0].id;
    }
}

export default function RandomPage() {
    const bem = useBem('RandomPage');
    const [randomDraw] = useRandomDrawMutation();
    const user = useSelector(getUser);
    const [draw, setDraw] = useState<TRandomDraw>({phase: 'idle'});
    const [mode, setMode] = useState(readMode);
    const isBusy = draw.phase === 'loading' || draw.phase === 'spinning';

    const changeMode = (nextMode: TRandomizerMode) => {
        setMode(nextMode);
        try {
            window.localStorage.setItem(MODE_STORAGE_KEY, nextMode);
        } catch {
            // The chosen mode still applies to this page.
        }
    };

    const onSubmit = async (values: IRandomizerValues) => {
        const categories = RANDOM_CATEGORIES.filter(category => values[category.id]);
        if (!user || isBusy || !categories.length || (values.source === 'shared' && !values.otherUserId)) {
            return;
        }

        setDraw({phase: 'loading'});
        try {
            const candidates = await randomDraw({
                categories: categories.map(category => category.id),
                ...Object.fromEntries(categories.map(({genreField}) => [genreField, values[genreField]])),
                endedOnly: values.shows && values.endedOnly,
                allFromDb: values.source === 'catalog',
                otherUserId: values.source === 'shared' ? values.otherUserId : undefined,
            }).unwrap();
            if (!Array.isArray(candidates)) {
                throw new Error('Invalid randomizer response');
            }
            if (!candidates.length) {
                setDraw({
                    phase: 'empty',
                    message: values.source === 'shared'
                        ? 'В общих планах нет вариантов с этими параметрами.'
                        : 'Подходящих вариантов нет. Попробуйте изменить параметры.',
                });
                return;
            }
            const skipAnimation = candidates.length === 1
                || values.skipAnimation
                || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            setDraw(skipAnimation ? {phase: 'result', winner: candidates[0]} : {phase: 'spinning', candidates});
        } catch (error) {
            const message = getApiErrorMessage(error, 'error');
            setDraw({
                phase: 'error',
                message: typeof message === 'string' && message ? message : 'Не удалось получить результат. Попробуйте ещё раз.',
            });
        }
    };

    const finishSpin = useCallback(() => {
        setDraw(current => current.phase === 'spinning' ? {phase: 'result', winner: current.candidates[0]} : current);
    }, []);

    return (
        <div className={bem.block()}>
            <header className={bem.element('header')}>
                <h1>Рандомайзер</h1>
                <p>Можно выбрать сразу несколько категорий.</p>
            </header>
            <div className={bem.element('body')}>
                <RandomizerForm
                    userId={user?.id}
                    isBusy={isBusy}
                    hasResult={draw.phase === 'result'}
                    mode={mode}
                    onModeChange={changeMode}
                    onSubmit={onSubmit}
                />
                <RandomizerResult draw={draw} mode={mode} onSpinComplete={finishSpin} />
            </div>
        </div>
    );
}
