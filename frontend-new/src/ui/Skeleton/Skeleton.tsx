import {useBem} from 'application/hooks';

import './skeleton.scss';

import type {CSSProperties, ReactNode} from 'react';

interface SkeletonProps {
	className?: string,
	label?: string,
	children: ReactNode,
}

const pendingReveals = new WeakSet<Element>();

function revealOnReplace(skeleton: HTMLDivElement | null) {
	if (!skeleton) return;
	const pathname = window.location.pathname;

	return () => {
		const parent = skeleton.parentElement;
		if (!parent || pendingReveals.has(parent) || window.location.pathname !== pathname) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		// React detaches the ref before replacing the nodes. Wait for the commit,
		// then reveal only new siblings, leaving persistent headers and controls alone.
		pendingReveals.add(parent);
		const existing = new Set(parent.children);
		queueMicrotask(() => {
			pendingReveals.delete(parent);
			if (!parent.isConnected || skeleton.isConnected) return;
			for (const child of parent.children) {
				if (existing.has(child) || child.hasAttribute('data-skeleton')) continue;
				child.animate([{opacity: .15}, {}], {duration: 240, easing: 'ease-out'});
			}
		});
	};
}

export function Skeleton({className, label = 'Загрузка', children}: SkeletonProps) {
	return (
		<div ref={revealOnReplace}
			data-skeleton=''
			className={className}
			role='status'
			aria-label={label}>
			{children}
		</div>
	);
}

interface BlockProps {
	className?: string,
	width?: CSSProperties['width'],
	height?: CSSProperties['height'],
	ratio?: string,
	round?: boolean,
}

export function Block({className, width, height, ratio, round}: BlockProps) {
	const bem = useBem('skeleton-block');
	return (
		<span aria-hidden='true'
			className={bem(bem.block({round}), className)}
			style={{
				width,
				height,
				aspectRatio: ratio,
			}} />
	);
}

export function Lines({count = 3}: {count?: number}) {
	const bem = useBem('skeleton-lines');
	return (
		<div className={bem.block()}>
			{Array.from({length: count}, (_, index) => (
				<Block key={index}
					width={index === count - 1 ? '58%' : '95%'}
					height={13} />
			))}
		</div>
	);
}

export function Rows({count = 5, variant = 'feed'}: {
	count?: number,
	variant?: 'feed' | 'table' | 'reviews' | 'ranking' | 'trending' | 'users',
}) {
	const bem = useBem('skeleton-rows');
	return (
		<div className={bem.block(variant)}>
			{Array.from({length: count}, (_, index) => (
				<div key={index}
					className={bem.element('row')}>
					{variant === 'ranking' && <Block width={26}
						height={22} />}
					<Block className={bem.element('image')}
						round={variant === 'reviews' || variant === 'users'} />
					{variant === 'table'
						? (
							<>
								<Block height={14} />
								<Block height={14} />
							</>
						)
						: <Lines count={variant === 'reviews' || variant === 'users' ? 2 : 3} />}
					<Block className={bem.element('value')} />
				</div>
			))}
		</div>
	);
}

export function CollectionCardsSkeleton({className, count = 4}: {className: string, count?: number}) {
	return (
		<Skeleton className={className}
			label='Загрузка подборок'>
			{Array.from({length: count}, (_, index) => (
				<div key={index}>
					<Block ratio='2 / 1' />
					<Lines count={2} />
				</div>
			))}
		</Skeleton>
	);
}

export function PageSkeleton() {
	const bem = useBem('page-skeleton');
	return (
		<Skeleton className={bem.block()}>
			<Block width='44%'
				height={32} />
			<Lines count={2} />
			<Rows count={4} />
		</Skeleton>
	);
}
