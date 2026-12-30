import React, {useEffect, useMemo, useRef, useState} from 'react';
import ReactPlayer from 'react-player';
import {LuChevronDown, LuChevronLeft, LuChevronRight, LuExpand, LuFilm, LuImageOff, LuImages, LuPlay, LuListVideo} from 'react-icons/lu';
import Lightbox, {createModule, MODULE_CONTROLLER, type PluginProps, type ControllerRef} from 'yet-another-react-lightbox';
import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import ProfileBackgroundButton from '../ProfileBackgroundButton';
import 'yet-another-react-lightbox/styles.css';
import './media-gallery-block.scss';

interface IMediaGalleryBlockProps {
	className?: string;
	trailers?: {url?: string; name?: string}[];
	screenshots?: {object_id?: number; image?: string}[];
	onToggle?: (open: boolean) => void;
	isLoading?: boolean;
	onRetry?: () => void;
}

type Trailer = {
	type: 'trailer';
	src: string;
	alt: string;
	youtubeId?: string;
	thumbnail?: string;
};

declare module 'yet-another-react-lightbox' {
	interface Render {
		playlist?: () => React.ReactNode;
	}

	interface SlideTypes {
		trailer: Trailer;
	}
}

const playlistModule = createModule('playlist', ({render}) => <>{render.playlist?.()}</>);

// Keep playlist scrolling independent of the lightbox swipe gestures.
function PlaylistPlugin({addSibling}: PluginProps) {
	addSibling(MODULE_CONTROLLER, playlistModule);
}

function getSlides({trailers, screenshots}: IMediaGalleryBlockProps) {
	const videos: Trailer[] = [];
	const images = [];
	for (const {url, name} of trailers || []) {
		if (!url) {
			continue;
		}
		const youtubeId = url.match(/(?:[?&]v=|youtu\.be\/|youtube\.com\/(?:embed|shorts)\/)([\w-]+)/i)?.[1];
		videos.push({
			type: 'trailer',
			src: url,
			alt: name?.trim() || `Трейлер ${videos.length + 1}`,
			youtubeId,
			thumbnail: youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : undefined,
		});
	}
	for (const {image, object_id} of screenshots || []) {
		if (image) {
			images.push({
				type: 'image' as const,
				objectId: object_id,
				src: image,
				alt: `Скриншот ${images.length + 1}`,
				thumbnail: image.replace('images.igdb.com/igdb/image/upload/t_1080p/', 'images.igdb.com/igdb/image/upload/t_screenshot_med/'),
			});
		}
	}
	return [...videos, ...images];
}

function Preview({src, video}: {src?: string; video: boolean}) {
	const bem = useBem('media-gallery-block');
	const [failed, setFailed] = useState(false);

	return (
		<span className={bem.element('preview')} aria-hidden='true'>
			{src && !failed && <img src={src} loading='lazy' alt='' onError={() => setFailed(true)} />}
			{video ? <LuPlay fill='currentColor' /> : failed && <LuImageOff />}
		</span>
	);
}

function TrailerPlayer({slide}: {slide: Trailer}) {
	const bem = useBem('media-gallery-block');
	return slide.youtubeId ? (
		<iframe
			className={bem.element('player')}
			src={`https://www.youtube.com/embed/${slide.youtubeId}`}
			title={slide.alt}
			allow='autoplay; encrypted-media; picture-in-picture; web-share'
			referrerPolicy='strict-origin-when-cross-origin'
			allowFullScreen
		/>
	) : (
		<ReactPlayer src={slide.src} controls width='100%' height='100%' className={bem.element('player')} />
	);
}

interface IMediaListProps {
	slides: ReturnType<typeof getSlides>;
	current: number;
	onSelect: (index: number) => void;
}

function MediaList({slides, current, onSelect}: IMediaListProps) {
	const bem = useBem('media-gallery-block');
	const selected = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		const button = selected.current;
		const list = button?.parentElement;
		if (!button || !list) {
			return;
		}
		const observer = new ResizeObserver(() => {
			list.scrollTo({
				top: button.offsetTop - (list.clientHeight - button.clientHeight) / 2,
				left: button.offsetLeft - (list.clientWidth - button.clientWidth) / 2,
			});
		});
		observer.observe(list);
		return () => observer.disconnect();
	}, [current, slides]);

	return (
		<div className={bem.element('list')}>
			{slides.map((slide, i) => (
				<button
					key={slide.src + i}
					ref={i === current ? selected : undefined}
					type='button'
					aria-current={i === current}
					className={bem.element('item')}
					title={slide.alt}
					onClick={() => onSelect(i)}
				>
					<Preview src={slide.thumbnail} video={slide.type === 'trailer'} />
					<span className={bem.element('name')}>{slide.alt}</span>
				</button>
			))}
		</div>
	);
}

export default function MediaGalleryBlock(props: IMediaGalleryBlockProps) {
	const bem = useBem('media-gallery-block');
	const {trailers, screenshots, onToggle, isLoading, onRetry} = props;
	const isAuthorized = useSelector(state => Boolean(getUser(state)?.id));
	const slides = useMemo(() => getSlides({trailers, screenshots}), [trailers, screenshots]);
	const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed');
	const expanded = phase === 'open';
	const reveal = useRef<HTMLDivElement>(null);
	const [fullscreen, setFullscreen] = useState(false);
	const [index, setIndex] = useState(0);
	const controller = useRef<ControllerRef>(null);
	const [showList, setShowList] = useState(true);
	const current = Math.min(index, slides.length - 1);
	const active = slides[current];
	const multiple = slides.length > 1;
	const firstImage = slides.findIndex(slide => slide.type === 'image');
	const hasImages = firstImage >= 0;
	const title = hasImages ? (slides[0].type === 'image' ? 'Скриншоты' : 'Медиа') : 'Трейлеры';
	const Icon = hasImages ? LuImages : LuFilm;

	useEffect(() => {
		if (phase !== 'closing') {
			return;
		}

		// Keep the player and lazy query alive until the closing transition finishes.
		let cancelled = false;
		const transitions = reveal.current?.getAnimations() ?? [];
		Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
			if (!cancelled) {
				setPhase('closed');
				onToggle?.(false);
			}
		});
		return () => {
			cancelled = true;
		};
	}, [phase, onToggle]);

	if (!active && !onToggle) {
		return null;
	}

	const openViewer = () => {
		setShowList(!window.matchMedia('(max-height: 500px)').matches);
		setFullscreen(true);
	};
	const chapters = firstImage > 0 && (
		<div className={bem.element('chapters')} role='group' aria-label='Перейти к разделу'>
			<button type='button' aria-current={current < firstImage} onClick={() => setIndex(0)}>
				Видео <span>{firstImage}</span>
			</button>
			<button type='button' aria-current={current >= firstImage} onClick={() => setIndex(firstImage)}>
				Скриншоты <span>{slides.length - firstImage}</span>
			</button>
		</div>
	);
	const backgroundButton = isAuthorized && active?.type === 'image' && active.objectId
		? <ProfileBackgroundButton key={active.objectId} type='screenshot' objectId={active.objectId} />
		: null;
	const listLabel = showList ? 'Скрыть список' : 'Показать список';

	return (
		<section className={bem(bem.block(), props.className)} aria-label={title}>
			<div className={bem.element('header', {closing: phase === 'closing'})}>
				<button
					type='button'
					className={bem.element('toggle')}
					aria-expanded={expanded}
					onClick={() => {
						setPhase(expanded ? 'closing' : 'open');
						if (phase === 'closed') {
							onToggle?.(true);
						}
					}}
				>
					<Icon />
					{title}
					{!expanded && hasImages && (
						<span className={bem.element('samples')}>
							{slides.slice(firstImage, firstImage + 3).map(slide => (
								<Preview key={slide.src} src={slide.thumbnail} video={false} />
							))}
						</span>
					)}
					{!expanded && active && <span className={bem.element('count')}>{slides.length}</span>}
					<LuChevronDown className={bem.element('chevron', {expanded})} />
				</button>
				{expanded && !active && isLoading && (
					<span className={bem.element('count')} role='status'>Загрузка…</span>
				)}
				{phase !== 'closed' && chapters}
				{expanded && active && (
					<div className={bem.element('controls')}>
						{backgroundButton}
						{multiple && <>
							<button type='button' aria-label='Назад' onClick={() => setIndex((current + slides.length - 1) % slides.length)}>
								<LuChevronLeft />
							</button>
							<span className={bem.element('count')} aria-live='polite'>{current + 1} / {slides.length}</span>
							<button type='button' aria-label='Вперёд' onClick={() => setIndex((current + 1) % slides.length)}>
								<LuChevronRight />
							</button>
						</>}
						<button type='button' aria-label='На весь экран' title='На весь экран' onClick={openViewer}>
							<LuExpand />
						</button>
					</div>
				)}
			</div>
			{phase !== 'closed' && (active || !isLoading) && (
				<div ref={reveal} className={bem.element('reveal', {expanded})} inert={!expanded}>
					<div className={bem.element('clip')}>
						{!active && !isLoading && (
							<div role='status' className={bem.element('message')}>
								{onRetry ? (
									<>Не удалось загрузить трейлеры. <button type='button' onClick={onRetry}>Повторить</button></>
								) : 'Трейлеры не найдены'}
							</div>
						)}
						{active && (
							<div className={bem.element('content', {multiple})}>
								<div className={bem.element('stage')}>
									{active.type === 'trailer' ? (
										!fullscreen && <TrailerPlayer key={active.src} slide={active} />
									) : (
										<button type='button' onClick={openViewer} aria-label={`Увеличить. ${active.alt}`}>
											<img src={active.src} alt={active.alt} />
										</button>
									)}
								</div>
								{multiple && (
									<MediaList slides={slides} current={current} onSelect={setIndex} />
								)}
							</div>
						)}
					</div>
				</div>
			)}
			{phase !== 'closed' && active && (
				<Lightbox
					className={bem.element('viewer')}
					open={fullscreen}
					close={() => setFullscreen(false)}
					index={current}
					on={{view: ({index: next}) => setIndex(next)}}
					slides={slides}
					plugins={[PlaylistPlugin]}
					controller={{ref: controller}}
					labels={{
						Close: 'Закрыть',
						Previous: 'Назад',
						Next: 'Вперёд',
					}}
					toolbar={{buttons: [
						<div key='caption' className={bem.element('caption')}>
							{multiple && <span>{current + 1} / {slides.length}</span>}
							<strong>{active.alt}</strong>
						</div>,
						...(backgroundButton ? [backgroundButton] : []),
						...(multiple ? [
							<button
								key='playlist'
								type='button'
								className={bem.element('list-toggle')}
								aria-label={listLabel}
								aria-expanded={showList}
								title={listLabel}
								onClick={() => setShowList(!showList)}
							>
								<LuListVideo />
								<span>Список</span>
							</button>,
						] : []),
						'close',
					]}}
					render={{
						playlist: () => multiple && showList && (
							<div
								role='toolbar'
								className={bem.element('playlist')}
								aria-label={title}
								onKeyDown={event => {
									if (event.key === 'Escape') {
										controller.current?.close();
									} else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
										event.preventDefault();
										if (event.key === 'ArrowLeft') {
											controller.current?.prev();
										} else {
											controller.current?.next();
										}
									}
								}}
							>
								{chapters || <strong>{title}</strong>}
								<MediaList slides={slides} current={current} onSelect={setIndex} />
							</div>
						),
						slide: ({slide, offset}) => {
							if (slide.type === 'trailer') {
								return offset === 0 ? <TrailerPlayer slide={slide} /> : null;
							}
							return undefined;
						},
						...(multiple ? {} : {buttonPrev: () => null, buttonNext: () => null}),
					}}
				/>
			)}
		</section>
	);
}
