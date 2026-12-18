import {LuFilm, LuGamepad2, LuTv} from 'react-icons/lu';

export const categories = [
	{key: 'games', color: '#818cf8', group: 'games', title: 'Игры', Icon: LuGamepad2, countLabel: 'Сыграно'},
	{key: 'movies', color: '#f4b76f', group: 'movies', title: 'Фильмы', Icon: LuFilm, countLabel: 'Просмотрено'},
	{key: 'episodes', color: '#52c8ac', group: 'shows', title: 'Сериалы', Icon: LuTv, countLabel: 'Серий просмотрено'},
] as const;

const formatter = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
export const formatNumber = (value: number) => formatter.format(value);

export const nivoTheme = {
	text: {
		fill: 'var(--color-text)',
		fontSize: 12,
	},
	axis: {
		domain: {
			line: {
				stroke: 'color-mix(in srgb, var(--color-ink) 16%, transparent)',
			},
		},
		ticks: {
			line: {
				stroke: 'color-mix(in srgb, var(--color-ink) 16%, transparent)',
			},
			text: {
				fill: 'var(--color-text-muted)',
				fontSize: 11,
			},
		},
		legend: {
			text: {
				fill: 'var(--color-text-muted)',
				fontSize: 11,
			},
		},
	},
	grid: {
		line: {
			stroke: 'color-mix(in srgb, var(--color-ink) 8%, transparent)',
		},
	},
	tooltip: {
		container: {
			background: 'var(--color-surface)',
			color: 'var(--color-text)',
			fontSize: 12,
			borderRadius: 10,
			boxShadow: '0 8px 24px color-mix(in srgb, var(--color-shadow) 35%, transparent)',
			border: '1px solid color-mix(in srgb, var(--color-ink) 8%, transparent)',
		},
	},
	labels: {
		text: {
			fill: 'var(--color-text)',
		},
	},
	legends: {
		text: {
			fill: 'var(--color-text-muted)',
		},
	},
};
