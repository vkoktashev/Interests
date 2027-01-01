import type {ComponentPropsWithRef, ReactNode} from 'react';
import {useBem} from 'application/hooks';
import TabIndicator from 'shared/CategoriesTab/TabIndicator';
import './segmented-control.scss';

type SegmentedControlProps<T extends string> = {
	label: string;
	value: T;
	options: readonly {value: T; label: ReactNode}[];
	className?: string;
} & (
	| {onChange: (value: NoInfer<T>) => void; radio?: never}
	| {radio: ComponentPropsWithRef<'input'>; onChange?: never}
);

export default function SegmentedControl<T extends string>({
	label, value, options, onChange, radio, className,
}: SegmentedControlProps<T>) {
	const bem = useBem('segmented-control');
	return (
		<div className={bem(bem.block(), className)} role='group' aria-label={label}>
			{options.map(option => radio ? (
				<label key={option.value} className={bem.element('option')}>
					<input {...radio} type='radio' value={option.value} className={bem.element('radio')} />
					{option.label}
				</label>
			) : (
				<button
					key={option.value}
					className={bem.element('option')}
					type='button'
					aria-pressed={option.value === value}
					onClick={() => onChange(option.value)}
				>
					{option.label}
				</button>
			))}
			<TabIndicator active={value} filled />
		</div>
	);
}
