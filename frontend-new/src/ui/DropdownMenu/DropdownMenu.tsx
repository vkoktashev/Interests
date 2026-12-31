import * as MenuPrimitive from '@radix-ui/react-dropdown-menu';
import {LuCheck} from 'react-icons/lu';

import {useBem} from 'application/hooks';

import './dropdown-menu.scss';

import type {ComponentProps} from 'react';

// Adapted from the Radix variant of shadcn/ui Dropdown Menu for the project's SCSS theme.
export const DropdownMenu = MenuPrimitive.Root;
export const DropdownMenuSub = MenuPrimitive.Sub;

export function DropdownMenuTrigger({className, ...props}: ComponentProps<typeof MenuPrimitive.Trigger>) {
	const bem = useBem('dropdown-menu');
	return (
		<MenuPrimitive.Trigger
			data-slot='dropdown-menu-trigger'
			className={props.asChild ? className : bem(bem.element('trigger'), className)}
			{...props}
		/>
	);
}

export function DropdownMenuContent({className, sideOffset = 6, container, ...props}: ComponentProps<typeof MenuPrimitive.Content> & {container?: HTMLElement}) {
	const bem = useBem('dropdown-menu');
	return (
		<MenuPrimitive.Portal container={container}>
			<MenuPrimitive.Content
				data-slot='dropdown-menu-content'
				className={bem(bem.element('content'), className)}
				sideOffset={sideOffset}
				{...props}
			/>
		</MenuPrimitive.Portal>
	);
}

export function DropdownMenuSubTrigger({className, ...props}: ComponentProps<typeof MenuPrimitive.SubTrigger>) {
	const bem = useBem('dropdown-menu');
	return <MenuPrimitive.SubTrigger className={bem(bem.element('item'), className)} {...props} />;
}

export function DropdownMenuSubContent({className, container, ...props}: ComponentProps<typeof MenuPrimitive.SubContent> & {container?: HTMLElement}) {
	const bem = useBem('dropdown-menu');
	return (
		<MenuPrimitive.Portal container={container}>
			<MenuPrimitive.SubContent className={bem(bem.element('content'), className)} {...props} />
		</MenuPrimitive.Portal>
	);
}

export function DropdownMenuCheckboxItem({children, className, ...props}: ComponentProps<typeof MenuPrimitive.CheckboxItem>) {
	const bem = useBem('dropdown-menu');
	return (
		<MenuPrimitive.CheckboxItem
			data-slot='dropdown-menu-checkbox-item'
			className={bem(bem.element('item', {checkbox: true}), className)}
			{...props}
		>
			<MenuPrimitive.ItemIndicator className={bem.element('indicator')}>
				<LuCheck aria-hidden='true' />
			</MenuPrimitive.ItemIndicator>
			{children}
		</MenuPrimitive.CheckboxItem>
	);
}

export function DropdownMenuItem({className, ...props}: ComponentProps<typeof MenuPrimitive.Item>) {
	const bem = useBem('dropdown-menu');
	return (
		<MenuPrimitive.Item
			data-slot='dropdown-menu-item'
			className={bem(bem.element('item'), className)}
			{...props}
		/>
	);
}

export function DropdownMenuSeparator({className, ...props}: ComponentProps<typeof MenuPrimitive.Separator>) {
	const bem = useBem('dropdown-menu');
	return (
		<MenuPrimitive.Separator
			data-slot='dropdown-menu-separator'
			className={bem(bem.element('separator'), className)}
			{...props}
		/>
	);
}
