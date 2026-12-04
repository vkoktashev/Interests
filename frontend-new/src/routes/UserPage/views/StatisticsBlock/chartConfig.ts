export const CHART_COLORS = [
	'#4f5dea',
	'#651fff',
	'#4fd1c5',
	'#f59e0b',
	'#fb7185',
	'#22c55e',
	'#60a5fa',
	'#a78bfa',
	'#f97316',
	'#14b8a6',
];

export function getArcLabelColor({color}: {color: string,}) {
	return color === CHART_COLORS[0] || color === CHART_COLORS[1] ? '#fff' : '#192237';
}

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
