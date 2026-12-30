import {skipToken} from '@reduxjs/toolkit/query';
import {useTrailersQuery} from 'api/mediaApi';
import React, {useState} from 'react';
import MediaGalleryBlock from '../MediaGalleryBlock';

interface ILazyTrailersBlockProps {
	className?: string;
	endpoint: string;
}

export default function LazyTrailersBlock({className, endpoint}: ILazyTrailersBlockProps) {
	const [openEndpoint, setOpenEndpoint] = useState<string>();
	const {currentData, isFetching, isError, refetch} = useTrailersQuery(
		openEndpoint === endpoint ? endpoint : skipToken,
	);

	return (
		<MediaGalleryBlock
			key={endpoint}
			className={className}
			trailers={currentData}
			onToggle={open => setOpenEndpoint(open ? endpoint : undefined)}
			isLoading={isFetching}
			onRetry={isError ? refetch : undefined}
		/>
	);
}
