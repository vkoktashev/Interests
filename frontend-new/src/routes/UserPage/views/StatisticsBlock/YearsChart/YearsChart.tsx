import {useBem} from 'application/hooks';
import React, {useMemo} from "react";
import {ResponsiveLine} from '@nivo/line';
import {nivoTheme} from "../chartConfig";
import {IYearStat} from "../types";

interface IYearsChartProps {
	chartData: IYearStat[];
	color: string;
}

function YearsChart({ chartData, color }: IYearsChartProps) {
	const bem = useBem('stats-block');
	const data = useMemo(() => {
		const points = (chartData || [])
			.filter(entry => entry?.year !== null && entry?.year !== undefined)
			.map(entry => ({
				x: String(entry.year),
				y: Number(entry.count || 0),
			}))
			.sort((a, b) => Number(a.x) - Number(b.x));

		return [
			{
				id: 'items',
				data: points,
			},
		];
	}, [chartData]);

	const xTickValues = useMemo(() => {
		const points = data[0].data;
		if (points.length <= 5) return points.map(point => point.x);
		return Array.from({length: 5}, (_, i) => points[Math.round((points.length - 1) * i / 4)].x);
	}, [data]);

	if (data[0].data.length < 1) {
		return (
			<div className={bem.element('empty')}>
				Нет данных по годам
			</div>
		);
	}

	return (
		<div className={bem.element('years-chart')}>
			<ResponsiveLine
				data={data}
				theme={nivoTheme}
				margin={{top: 14, right: 18, bottom: 38, left: 44}}
				colors={[color]}
				enableArea
				areaOpacity={0.18}
				curve='monotoneX'
				lineWidth={3}
				pointSize={8}
				pointColor={color}
				pointBorderWidth={2}
				pointBorderColor='var(--color-surface)'
				enableGridX={false}
				enableGridY
				useMesh
				axisTop={null}
				axisRight={null}
				axisBottom={{
					tickValues: xTickValues,
					tickSize: 0,
					tickPadding: 8,
					legend: 'Год',
					legendOffset: 32,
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
						<div>{point.data.xFormatted}</div>
						<strong>{point.data.yFormatted}</strong>
					</div>
				)}
			/>
		</div>
	);
}

export default YearsChart;
