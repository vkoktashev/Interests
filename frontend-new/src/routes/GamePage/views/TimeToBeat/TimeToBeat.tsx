import {LuClock} from 'react-icons/lu';

import {useBem} from 'application/hooks';

import './time-to-beat.scss';

interface IHltbInfo {
	gameplay_main: number,
	gameplay_main_extra: number,
	gameplay_completionist: number,
	hltb_id?: number,
	source?: 'hltb' | 'igdb',
	refreshing?: boolean,
}

export type ITimeToBeatProps = {
	hltbInfo?: IHltbInfo,
	className?: string,
	isLoading?: boolean,
};

export const metrics = [
	['gameplay_main', 'Сюжет'],
	['gameplay_main_extra', 'С доп. заданиями'],
	['gameplay_completionist', 'На 100%'],
] as const;

const hours = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});

export function TimeToBeat({hltbInfo, className, isLoading}: ITimeToBeatProps) {
	const bem = useBem('time-to-beat');
	const available = metrics.filter(([key]) => {
		const value = Number(hltbInfo?.[key]);
		return Number.isFinite(value) && value > 0;
	});

	if (!isLoading && !available.length) {
		return null;
	}

	return (
		<section
			className={bem(bem.block(), className)}
			aria-label='Время прохождения'
		>
			<h3 title='Время прохождения'>
				<LuClock aria-hidden />
				{hltbInfo?.source?.toUpperCase() || 'Прохождение'}
			</h3>
			{isLoading
				? <p role='status'>Загрузка…</p>
				: (
					<dl>
						{available.map(([key, label]) => (
							<div key={key}>
								<dt>{label}</dt>
								<dd>{hours.format(hltbInfo[key])} ч</dd>
							</div>
						))}
					</dl>
				)}
		</section>
	);
}
