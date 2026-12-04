import {skipToken} from '@reduxjs/toolkit/query';
import {useRecommendationsQuery} from 'api/mediaApi';
import React, {useCallback, useEffect, useState} from 'react';
import {FaChevronDown} from 'react-icons/fa';
import {useBem} from 'application/hooks';
import TmdbMediaCard from '../TmdbMediaCard/TmdbMediaCard';

import './tmdb-recommendations-block.scss';

type ITmdbRecommendationsBlockProps = {
	endpoint: string;
	itemType: 'movie' | 'show';
	title?: string;
	emptyText?: string;
	hideWhenEmpty?: boolean;
	className?: string;
	limit?: number;
};

export default function TmdbRecommendationsBlock(props: ITmdbRecommendationsBlockProps) {
	const bem = useBem('tmdb-recommendations-block');
	const {
		endpoint,
		itemType,
		title = 'Рекомендации TMDB',
		emptyText = 'Рекомендации TMDB пока недоступны',
		hideWhenEmpty = false,
		className,
		limit = 10,
	} = props;
	const [isOpen, setIsOpen] = useState(false);
	const {currentData: items = [], isFetching: isLoading, isSuccess: hasLoaded, isError: hasError} =
		useRecommendationsQuery(isOpen ? endpoint : skipToken);
	const [emptyEndpoint, setEmptyEndpoint] = useState<string>();

	useEffect(() => {
		setIsOpen(false);
	}, [endpoint]);

	useEffect(() => {
		if (hideWhenEmpty && hasLoaded && !items.length) setEmptyEndpoint(endpoint);
	}, [endpoint, hasLoaded, hideWhenEmpty, items.length]);

	const toggleRecommendations = useCallback(() => setIsOpen(open => !open), []);

	const shouldHide = hideWhenEmpty && emptyEndpoint === endpoint;

	if (shouldHide) {
		return null;
	}

	return (
		<section className={[bem.block(), className].filter(Boolean).join(' ')}>
			<button
				type='button'
				className={bem.element('toggle')}
				onClick={toggleRecommendations}
				aria-expanded={isOpen}
			>
				<span>{title}</span>
				<FaChevronDown className={bem.element('icon', {open: isOpen})} />
			</button>

			{isOpen && (
				<div className={bem.element('content')}>
					<div className={bem.element('content-inner')}>
						{isLoading && items.length < 1 && (
							<div className={bem.element('empty')}>Загрузка рекомендаций...</div>
						)}
						{hasError && (
							<div className={bem.element('empty')}>Не удалось загрузить рекомендации</div>
						)}
						{!isLoading && !hasError && items.length < 1 && (
							<div className={bem.element('empty')}>{emptyText}</div>
						)}
						{items.length > 0 && (
							<div className={bem.element('grid')}>
								{items.slice(0, limit).map((item, index) => (
									<TmdbMediaCard
										key={`${itemType}-${item.id || index}`}
										item={item}
										itemType={itemType}
										className={bem.element('card')}
									/>
								))}
							</div>
						)}
					</div>
				</div>
			)}
		</section>
	);
}
