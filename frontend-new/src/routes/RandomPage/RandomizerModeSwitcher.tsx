import {FaChevronDown, FaChevronLeft, FaChevronRight} from 'react-icons/fa';

import {useBem} from 'application/hooks';

import {RANDOMIZER_MODES, TRandomizerMode} from './randomizer';

interface IRandomizerModeSwitcherProps {
    mode: TRandomizerMode,
    disabled: boolean,
    onChange: (mode: TRandomizerMode) => void,
}

export default function RandomizerModeSwitcher({mode, disabled, onChange}: IRandomizerModeSwitcherProps) {
    const bem = useBem('RandomPage');
    const count = RANDOMIZER_MODES.length;
    const index = RANDOMIZER_MODES.findIndex(item => item.id === mode);

    const move = (offset: number) => onChange(RANDOMIZER_MODES[(index + offset + count) % count].id);

    return (
        <div
            className={bem.element('mode-switcher')}
            role='group'
            aria-label='Вариант анимации'
        >
            <button
                type='button'
                className={bem.element('mode-arrow')}
                disabled={disabled}
                aria-label='Предыдущий вариант'
                onClick={() => move(-1)}
            >
                <FaChevronLeft aria-hidden='true' />
            </button>
            <label className={bem.element('mode-picker', {disabled})}>
                <span
                    className={bem.element('mode-count')}
                    aria-hidden='true'
                >
                    {index + 1} / {count}
                </span>
                <span
                    className={bem.element('mode-name')}
                    aria-hidden='true'
                >
                    {RANDOMIZER_MODES[index].label}
                </span>
                <FaChevronDown
                    className={bem.element('mode-chevron')}
                    aria-hidden='true'
                />
                <select
                    className={bem.element('mode-select')}
                    value={mode}
                    onChange={event => {
                        const nextMode = RANDOMIZER_MODES.find(item => item.id === event.target.value);
                        if (nextMode) {
                            onChange(nextMode.id);
                        }
                    }}
                    disabled={disabled}
                    aria-label='Вариант анимации'
                >
                    {RANDOMIZER_MODES.map(({id, label}) => (
                        <option
                            key={id}
                            value={id}
                        >
                            {label}
                        </option>
                    ))}
                </select>
            </label>
            <button
                type='button'
                className={bem.element('mode-arrow')}
                disabled={disabled}
                aria-label='Следующий вариант'
                onClick={() => move(1)}
            >
                <FaChevronRight aria-hidden='true' />
            </button>
            <span
                className={bem.element('mode-announcement')}
                role='status'
            >
                {index + 1} из {count} · {RANDOMIZER_MODES[index].label}
            </span>
        </div>
    );
}
