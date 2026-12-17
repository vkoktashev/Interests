import {useBem} from 'application/hooks';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';
import {RANDOMIZER_MODES, TRandomizerMode} from './randomizer';

interface IRandomizerModeSwitcherProps {
    mode: TRandomizerMode,
    disabled: boolean,
    onChange: (mode: TRandomizerMode) => void,
    skip: boolean,
    onSkipChange: (skip: boolean) => void,
}

export default function RandomizerModeSwitcher({mode, disabled, onChange, skip, onSkipChange}: IRandomizerModeSwitcherProps) {
    const bem = useBem('RandomPage');
    return (
        <div className={bem.element('animation')}>
            <span>Анимация</span>
            <Select
                value={skip ? 'none' : mode}
                disabled={disabled}
                onValueChange={value => {
                    const next = RANDOMIZER_MODES.find(item => item.id === value);
                    onSkipChange(!next);
                    if (next) onChange(next.id);
                }}
            >
                <SelectTrigger aria-label='Анимация'><SelectValue /></SelectTrigger>
                <SelectContent>
                    {RANDOMIZER_MODES.map(({id, label}) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
                    <SelectItem value='none'>Без анимации</SelectItem>
                </SelectContent>
            </Select>
        </div>
    );
}
