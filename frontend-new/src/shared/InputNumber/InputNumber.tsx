import {useEffect, useState} from 'react';
import {LuChevronDown} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'ui/DropdownMenu/DropdownMenu';

import './input-number.scss';

interface IInputNumberProps {
	id: string,
	value: number | string,
	max: number,
	min: number,
	onChange: (value: number | string) => void,
	options: {label: string, value: number}[],
	optionsLabel: string,
	unit: string,
	placeholder?: string,
	disabled?: boolean,
}

function format(value: string | number) {
	if (value === '') {return '';}
	return String(Number(value))
		.replace('.', ',');
}

export function InputNumber({
	id,
	value,
	max,
	min,
	onChange,
	options,
	optionsLabel,
	unit,
	placeholder,
	disabled,
}: IInputNumberProps) {
	const bem = useBem('input-number');
	const [draft, setDraft] = useState(format(value));

	useEffect(() => {
		setDraft(format(value));
	}, [value]);

	function update(raw: string) {
		const next = raw.replace('.', ',');
		if (!/^\d*(,\d?)?$/.test(next)) {return;}
		const parsed = Number(next.replace(',', '.'));
		if (parsed > max || parsed < min) {return;}
		setDraft(next);
		if (next !== ',') {onChange(next === '' ? '' : parsed);}
	}

	return (
		<div className={bem.block({disabled})}>
			<label htmlFor={id}>
				<input
					id={id}
					inputMode='decimal'
					placeholder={placeholder}
					disabled={disabled}
					value={draft}
					onFocus={event => event.target.select()}
					onChange={event => update(event.target.value)}
					onBlur={() => setDraft(format(value))}
					onKeyDown={event => {
						if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
							event.preventDefault();
							const next = Number(value) + (event.key === 'ArrowUp' ? 1 : -1);
							update(String(Math.min(max, Math.max(min, next))));
						}
					}}
				/>
				{unit}
			</label>
			{options.length > 0 && (
				<DropdownMenu>
					<DropdownMenuTrigger disabled={disabled}
						aria-label={optionsLabel}
						title={optionsLabel}
						className={bem.element('trigger')}>
						<LuChevronDown data-slot='trigger-chevron' aria-hidden />
					</DropdownMenuTrigger>
					<DropdownMenuContent align='end'
						aria-label={optionsLabel}>
						{options.map(option => (
							<DropdownMenuItem key={option.label}
								className={bem.element('option')}
								onSelect={() => update(String(option.value))}>
								{option.label}
								<strong>{format(option.value)} {unit}</strong>
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</div>
	);
}
