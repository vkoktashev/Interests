import React from 'react';
import {LuChevronDown} from 'react-icons/lu';
import type {IconType} from 'react-icons';
import {useBem} from 'application/hooks';
import TabIndicator, {useTabContentMotion} from './TabIndicator';
import './categories-tab.scss';

interface Category<T extends string> {
	key: T;
	label: string;
	icon?: IconType;
}

interface ICategoriesTabProps<T extends string> {
	categories: readonly (T | Category<T>)[];
	onChangeCategory: (category: T) => void;
	activeCategory: T;
	label?: string;
	header?: React.ReactNode;
	plain?: boolean;
	scrollable?: boolean;
	children?: React.ReactNode;
	className?: string;
}

export default function CategoriesTab<T extends string>({
	categories, onChangeCategory, activeCategory, label = 'Категории', header, plain, scrollable, children, className,
}: ICategoriesTabProps<T>) {
	const bem = useBem('categories-tabs');
	const contentId = React.useId();
	const panel = useTabContentMotion(activeCategory);
	const tabs = categories.map<Category<T>>(item => typeof item === 'string' ? {key: item, label: item} : item);
	const activeIndex = tabs.findIndex(tab => tab.key === activeCategory);
	const selected = React.useRef<HTMLButtonElement>(null);

	React.useEffect(() => {
		if (!scrollable) return;
		const button = selected.current;
		const row = button?.parentElement;
		if (!row) {
			return;
		}
		const observer = new ResizeObserver(() => {
			const padding = parseFloat(getComputedStyle(row).paddingLeft);
			const end = button.offsetLeft + button.offsetWidth;
			if (button.offsetLeft >= row.scrollLeft + padding && end <= row.scrollLeft + row.clientWidth - 24) {
				return;
			}
			const previous = button.previousElementSibling as HTMLElement | null;
			const start = previous && end - previous.offsetLeft <= row.clientWidth - padding - 24 ? previous : button;
			row.scrollLeft = start.offsetLeft - padding;
		});
		observer.observe(row);
		return () => observer.disconnect();
	}, [activeCategory, activeIndex, scrollable]);

	const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
		const nextIndex = {
			ArrowRight: (index + 1) % tabs.length,
			ArrowLeft: (index + tabs.length - 1) % tabs.length,
			Home: 0,
			End: tabs.length - 1,
		}[event.key];
		if (nextIndex === undefined) return;
		event.preventDefault();
		const buttons = event.currentTarget.parentElement.querySelectorAll('button');
		buttons[nextIndex].focus();
		onChangeCategory(tabs[nextIndex].key);
	};

	return (
		<div className={bem(bem.block({plain, scrollable}), className)}>
			<div className={bem.element('header')}>
				{header}
				{tabs.length > 0 && (
					<div className={bem.element('navigation')}>
						<div className={bem.element('body')} role='tablist' aria-label={label}>
							{tabs.map(({key, label: title, icon: Icon}, index) => (
								<button
									key={key}
									ref={index === activeIndex ? selected : undefined}
									id={`${contentId}-${index}`}
									type='button'
									role='tab'
									tabIndex={index === activeIndex ? 0 : -1}
									onKeyDown={event => handleKeyDown(event, index)}
									aria-selected={index === activeIndex}
									aria-controls={contentId}
									className={bem.element('tab')}
									onClick={() => onChangeCategory(key)}
								>
									{Icon && <Icon aria-hidden />}
									{title}
								</button>
							))}
							<TabIndicator active={activeCategory} />
						</div>
						{scrollable && (
							<div className={bem.element('picker')}>
								<LuChevronDown aria-hidden />
								<select aria-label={label} value={activeCategory}
									onChange={event => onChangeCategory(tabs[event.target.selectedIndex].key)}>
									{tabs.map(tab => <option key={tab.key} value={tab.key}>{tab.label}</option>)}
								</select>
							</div>
						)}
					</div>
				)}
			</div>
			<div ref={panel} className={bem.element('content')} id={contentId}
				role={activeIndex >= 0 ? 'tabpanel' : undefined}
				aria-labelledby={activeIndex >= 0 ? `${contentId}-${activeIndex}` : undefined}>
				{children}
			</div>
		</div>
	);
}
