import {LuEye} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import RatingStar from './RatingStar';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'ui/DropdownMenu/DropdownMenu';
import Rating from './index';

import './responsive-rating.scss';

interface ResponsiveRatingProps {
	className?: string,
	label: string,
	score?: number,
	disabled: boolean,
	readonly?: boolean,
	withEye?: boolean,
	onChange: (score: number) => void,
}

interface ScoreChoicesProps {
	score: number,
	withEye?: boolean,
	disabled?: boolean,
	onChange: (score: number, event: Event) => void,
}

export function ScoreChoices({score, withEye, disabled, onChange}: ScoreChoicesProps) {
	const bem = useBem('responsive-rating');
	return (
		<div className={bem.element('scores')}>
			{(withEye || score > 0) && (
				<DropdownMenuItem
					className={bem.element('reset')}
					disabled={disabled}
					onSelect={event => onChange(0, event)}
					aria-current={score === 0}
				>
					{withEye ? <><LuEye aria-hidden /> Просмотрено без оценки</> : 'Снять оценку'}
				</DropdownMenuItem>
			)}
			{Array.from({length: 10}, (_, index) => (
				<DropdownMenuItem
					key={index}
					disabled={disabled}
					onSelect={event => onChange(index + 1, event)}
					aria-current={score === index + 1}
				>
					{index + 1}
				</DropdownMenuItem>
			))}
		</div>
	);
}

export default function ResponsiveRating({className, label, withEye = false, score = withEye ? -1 : 0, disabled, readonly, onChange}: ResponsiveRatingProps) {
	const bem = useBem('responsive-rating');
	return (
		<div className={bem(bem.block(), className)}>
			<div className={bem.element('stars')}>
				<Rating withEye={withEye} initialRating={score} disabled={disabled} readonly={readonly} onChange={onChange} />
			</div>
			<DropdownMenu>
				<DropdownMenuTrigger
					className={bem.element('rate', {rated: score > 0})}
					aria-label={score > 0 ? `${label}, текущая оценка ${score} из 10` : label}
					title={withEye ? 'Отметить просмотр и поставить оценку' : 'Оценить сезон'}
					disabled={disabled || readonly}
				>
					<RatingStar filled={score > 0} />
					{score > 0 && score}
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<ScoreChoices score={score} withEye={withEye} onChange={value => onChange(value)} />
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
