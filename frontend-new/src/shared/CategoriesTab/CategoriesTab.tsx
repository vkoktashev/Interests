import React from "react";
import {useBem} from 'application/hooks';
import TabIndicator, {useTabContentMotion} from './TabIndicator';
import "./categories-tab.scss";

interface ICategoriesTabProps {
	categories: string[];
	onChangeCategory: (category: string) => void;
	activeCategory: string;
	hidden?: boolean;
	animated?: boolean;
	children?: React.ReactNode;
	className?: string;
}

function CategoriesTab({
	categories, onChangeCategory, activeCategory, hidden, children, className, animated,
}: ICategoriesTabProps) {
	const bem = useBem('categories-tabs');
	const contentId = React.useId();
	const panel = useTabContentMotion(animated ? activeCategory : undefined);

	return (
		<div hidden={hidden} className={bem(bem.block({animated}), className)}>
			<div className={bem.element('body')} role='tablist' aria-label='Категории'>
				{categories.map((category, counter) => (
					<button
						type='button'
						role='tab'
						aria-selected={activeCategory === category}
						aria-controls={contentId}
						className={bem.element('tab')}
						key={`${category}-${counter}`}
						onClick={() => onChangeCategory(category)}>
						{category}
					</button>
				))}
				{animated && <TabIndicator active={activeCategory} />}
			</div>
			<div ref={panel} className={bem.element('content')} id={contentId} role='tabpanel'>
				{children}
			</div>
		</div>
	);
}

export default CategoriesTab;
