import * as SelectPrimitive from '@radix-ui/react-select';
import {LuCheck, LuChevronDown, LuChevronUp} from 'react-icons/lu';

import {useBem} from 'application/hooks';

import './select.scss';

import type {ComponentProps} from 'react';

// Adapted from the Radix variant of shadcn/ui Select for the project's SCSS theme.
export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({children, className, ...props}: ComponentProps<typeof SelectPrimitive.Trigger>) {
	const bem = useBem('select');
	return (
		<SelectPrimitive.Trigger
			data-slot='select-trigger'
			className={bem(bem.element('trigger'), className)}
			{...props}
		>
			{children}
			<SelectPrimitive.Icon asChild>
				<LuChevronDown data-slot='trigger-chevron' aria-hidden='true' />
			</SelectPrimitive.Icon>
		</SelectPrimitive.Trigger>
	);
}

export function SelectContent({
	children,
	className,
	position = 'popper',
	sideOffset = 6,
	...props
}: ComponentProps<typeof SelectPrimitive.Content>) {
	const bem = useBem('select');
	return (
		<SelectPrimitive.Portal>
			<SelectPrimitive.Content
				data-slot='select-content'
				className={bem(bem.element('content'), className)}
				position={position}
				sideOffset={sideOffset}
				{...props}
			>
				<SelectPrimitive.ScrollUpButton className={bem.element('scroll-button')}>
					<LuChevronUp aria-hidden='true' />
				</SelectPrimitive.ScrollUpButton>
				<SelectPrimitive.Viewport className={bem.element('viewport')}>{children}</SelectPrimitive.Viewport>
				<SelectPrimitive.ScrollDownButton className={bem.element('scroll-button')}>
					<LuChevronDown aria-hidden='true' />
				</SelectPrimitive.ScrollDownButton>
			</SelectPrimitive.Content>
		</SelectPrimitive.Portal>
	);
}

export function SelectItem({children, className, ...props}: ComponentProps<typeof SelectPrimitive.Item>) {
	const bem = useBem('select');
	return (
		<SelectPrimitive.Item
			data-slot='select-item'
			className={bem(bem.element('item'), className)}
			{...props}
		>
			<SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
			<SelectPrimitive.ItemIndicator className={bem.element('indicator')}>
				<LuCheck aria-hidden='true' />
			</SelectPrimitive.ItemIndicator>
		</SelectPrimitive.Item>
	);
}
