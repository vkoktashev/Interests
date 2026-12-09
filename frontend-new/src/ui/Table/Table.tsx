import {useBem} from 'application/hooks';

import './table.scss';

import type {ComponentProps} from 'react';

// Adapted from the shadcn/ui Table for the project's SCSS styles.
export function Table(props: ComponentProps<'table'>) {
	const bem = useBem('table');
	return (
		<div
			className={bem.element('container')}
			data-slot='table-container'
		>
			<table
				data-slot='table'
				{...props}
			/>
		</div>
	);
}

export function TableHeader(props: ComponentProps<'thead'>) {
	return (
		<thead
			data-slot='table-header'
			{...props}
		/>
	);
}

export function TableBody(props: ComponentProps<'tbody'>) {
	return (
		<tbody
			data-slot='table-body'
			{...props}
		/>
	);
}

export function TableRow(props: ComponentProps<'tr'>) {
	return (
		<tr
			data-slot='table-row'
			{...props}
		/>
	);
}

export function TableHead(props: ComponentProps<'th'>) {
	return (
		<th
			data-slot='table-head'
			{...props}
		/>
	);
}

export function TableCell(props: ComponentProps<'td'>) {
	return (
		<td
			data-slot='table-cell'
			{...props}
		/>
	);
}
