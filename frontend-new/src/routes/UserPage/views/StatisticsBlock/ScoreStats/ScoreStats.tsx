import React from "react";
import {useBem} from 'application/hooks';
import {ResponsiveLine} from "@nivo/line";
import {categories, formatNumber, nivoTheme} from "../chartConfig";
import {IScoresStats} from "../types";

interface IScoreStatsProps {
	data?: IScoresStats;
}

function ScoreStats({ data }: IScoreStatsProps) {
	const bem = useBem('stats-block');

	if (!data) {
		return (
			<div className={bem.element('empty')}>
				Нет данных по оценкам
			</div>
		);
	}

	const chartData = categories.map(({group, title}) => ({
		id: title,
		data: (data[group]?.distribution || []).map(item => ({x: String(item.score), y: item.count})),
	}));

	return (
		<div className={bem.element('scores')}>
			<div className={bem.element('scores-metrics')}>
				<span>Средняя <strong>{formatNumber(data.overall_average)}</strong></span>
				{categories.map(({group, key, title}) => (
					<span key={key}>
						<i className={bem.element('segment', {[key]: true})} aria-hidden />
						{title} <strong>{formatNumber(data[group]?.average || 0)}</strong>
					</span>
				))}
			</div>
			<div className={bem.element('score-distribution-chart')}>
				<ResponsiveLine
					data={chartData}
					theme={nivoTheme}
					margin={{top: 12, right: 18, bottom: 40, left: 42}}
					colors={categories.map(item => item.color)}
					curve='monotoneX'
					lineWidth={2}
					pointSize={6}
					pointBorderWidth={1}
					pointBorderColor='var(--color-surface)'
					enableGridX={false}
					enableGridY
					useMesh
					axisTop={null}
					axisRight={null}
					axisBottom={{
						tickSize: 0,
						tickPadding: 8,
						legend: 'Оценка',
						legendOffset: 30,
						legendPosition: 'middle',
					}}
					axisLeft={{
						tickSize: 0,
						tickPadding: 8,
						legend: 'Количество',
						legendOffset: -34,
						legendPosition: 'middle',
					}}
					tooltip={({point}) => (
						<div className={bem.element('tooltip')}>
							<div>{point.seriesId}</div>
							<div>Оценка {point.data.xFormatted}: <strong>{point.data.yFormatted}</strong></div>
						</div>
					)}
				/>
			</div>
		</div>
	);
}

export default ScoreStats;
