import React, {useMemo} from "react";
import {useBem} from 'application/hooks';
import {IPersonalityScoreStat} from "../types";
import pluralizeRu from '../../../../../shared/pluralizeRu';
import PersonLink from '../../../../../shared/PersonLink';

interface ITopPersonalitiesProps {
	chartData: IPersonalityScoreStat[];
	emptyLabel: string;
	withPersonLinks?: boolean;
	onOpenFull?: () => void;
}

function TopPersonalities({ chartData, emptyLabel, withPersonLinks, onOpenFull }: ITopPersonalitiesProps) {
	const bem = useBem('stats-block');

	const data = useMemo(() => {
		return (chartData || [])
			.filter(item => !!item?.name)
			.sort((a, b) => b.points - a.points)
			.slice(0, 10);
	}, [chartData]);

	if (data.length < 1) {
		return (
			<div className={bem.element('empty')}>
				{emptyLabel}
			</div>
		);
	}

	return (
		<>
			<div className={bem.element('personalities')}>
				{data.map((item, index) => (
					<div className={bem.element('person-row')} key={`${item.name}-${index}`}>
						<span className={bem.element('rank')}>{index + 1}</span>
						<div className={bem.element('person-main')}>
							{withPersonLinks && item.id ? (
								<PersonLink id={item.id} name={item.name} className={bem.element('person-name')} />
							) : (
								<span className={bem.element('person-name')}>{item.name}</span>
							)}
						</div>
						<div className={bem.element('person-count')}>{item.points} {pluralizeRu(item.points, 'балл', 'балла', 'баллов')}</div>
					</div>
				))}
			</div>
			{onOpenFull && (
				<button type='button' className={bem.element('personalities-all')} onClick={onOpenFull}>
					Открыть полный топ
				</button>
			)}
		</>
	);
}

export default TopPersonalities;
