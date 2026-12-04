import {skipToken} from '@reduxjs/toolkit/query';
import {useTrailersQuery} from 'api/mediaApi';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {FaChevronDown} from 'react-icons/fa';
import {useBem} from 'application/hooks';

import MediaGalleryBlock from '../MediaGalleryBlock';

import './lazy-trailers-block.scss';

interface ILazyTrailersBlockProps {
	className?: string;
	endpoint: string;
	isMobileViewport?: boolean;
}

export default function LazyTrailersBlock(props: ILazyTrailersBlockProps) {
	const bem = useBem('lazy-trailers-block');
	const [isOpen, setIsOpen] = useState(false);
	const [isContentMounted, setIsContentMounted] = useState(false);
	const {currentData: trailers = [], isFetching: isLoading, isError: hasError} = useTrailersQuery(
		isContentMounted && !props.isMobileViewport ? props.endpoint : skipToken,
	);
	const openFrameRef = useRef<number | null>(null);

	useEffect(() => {
		setIsOpen(false);
		setIsContentMounted(false);

		return () => {
			if (openFrameRef.current !== null) {
				cancelAnimationFrame(openFrameRef.current);
				openFrameRef.current = null;
			}
		};
	}, [props.endpoint]);


	const toggleTrailers = useCallback(() => {
		if (isOpen) {
			setIsOpen(false);
		} else {
			setIsContentMounted(true);
			if (openFrameRef.current !== null) {
				cancelAnimationFrame(openFrameRef.current);
			}
			openFrameRef.current = requestAnimationFrame(() => {
				openFrameRef.current = null;
				setIsOpen(true);
			});
		}
	}, [isOpen]);
	const onContentTransitionEnd = useCallback((event: React.TransitionEvent<HTMLDivElement>) => {
		if (event.target === event.currentTarget && !isOpen) {
			setIsContentMounted(false);
		}
	}, [isOpen]);

	if (props.isMobileViewport) {
		return null;
	}

	return (
		<section className={[bem.block(), props.className].filter(Boolean).join(' ')}>
			<button
				type='button'
				className={bem.element('toggle')}
				onClick={toggleTrailers}
				aria-expanded={isOpen}
			>
				<span>{isOpen ? 'Скрыть трейлеры' : 'Показать трейлеры'}</span>
				<FaChevronDown className={bem.element('icon', {open: isOpen})} />
			</button>

			{isContentMounted && (
				<div
					className={bem.element('content', {open: isOpen})}
					onTransitionEnd={onContentTransitionEnd}
				>
					<div className={bem.element('content-inner')}>
						{isLoading && trailers.length < 1 && (
							<div className={bem.element('message')}>Загрузка трейлеров...</div>
						)}
						{hasError && (
							<div className={bem.element('message', {error: true})}>
								Не удалось загрузить трейлеры
							</div>
						)}
						{!isLoading && !hasError && trailers.length < 1 && (
							<div className={bem.element('message')}>Трейлеры не найдены</div>
						)}
						{trailers.length > 0 && (
							<MediaGalleryBlock
								className={bem.element('gallery')}
								trailers={trailers}
							/>
						)}
					</div>
				</div>
			)}
		</section>
	);
}
