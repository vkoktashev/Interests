import {useLayoutEffect, useRef, useState} from 'react';
import type {IUnwatchedShow} from './views/types';

function removedBlocks(list: HTMLElement, shows: IUnwatchedShow[], previous: IUnwatchedShow[]) {
	const unchanged = new Set(previous);
	const remaining = new Map(shows.map(show => [show.tmdb_id, show]));
	const blocks: HTMLElement[] = [];
	for (const article of list.querySelectorAll<HTMLElement>('[data-show-id]')) {
		const show = remaining.get(Number(article.dataset.showId));
		if (unchanged.has(show)) continue;
		if (!show) {
			blocks.push(article);
			continue;
		}

		const seasons = new Map(show.seasons.map(season => [season.tmdb_season_number, season]));
		for (const section of article.querySelectorAll<HTMLElement>('[data-season-number]')) {
			const season = seasons.get(Number(section.dataset.seasonNumber));
			if (!season) {
				blocks.push(section);
				continue;
			}
			const episodes = new Set(season.episodes.map(episode => episode.tmdb_id));
			for (const row of section.querySelectorAll<HTMLElement>('[data-episode-id]')) {
				if (!episodes.has(Number(row.dataset.episodeId))) blocks.push(row);
			}
		}
	}
	return blocks;
}

function collapse(block: HTMLElement, height: number) {
	block.inert = true;
	return block.animate([
		{height: height + 'px', opacity: 1, overflow: 'clip'},
		{height: 0, opacity: 0, overflow: 'clip', paddingBlock: 0, marginBlock: 0, borderBlockWidth: 0},
	], {duration: 300, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards'});
}

// Only the displayed list waits for the exit animation. The cache and form update immediately.
export default function useAnimatedShows(shows: IUnwatchedShow[], userId?: number) {
	const listRef = useRef<HTMLDivElement>(null);
	const running = useRef(new Map<HTMLElement, Animation>());
	const [displayed, setDisplayed] = useState({shows, userId});

	useLayoutEffect(() => {
		const list = listRef.current;
		const canAnimate = list && displayed.userId === userId && displayed.shows !== shows
			&& !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
		const blocks = new Set(canAnimate ? removedBlocks(list, shows, displayed.shows) : []);

		// Different shows can finish saving at different times. Keep existing exits in progress.
		const animations = running.current;
		for (const [block, animation] of animations) {
			if (!blocks.has(block)) {
				animation.cancel();
				block.inert = false;
				animations.delete(block);
			}
		}

		if (displayed.shows === shows && displayed.userId === userId) return;
		const commit = () => setDisplayed({shows, userId});
		if (!blocks.size) {
			commit();
			return;
		}

		const added = [...blocks].filter(block => !animations.has(block));
		const heights = added.map(block => block.offsetHeight);
		added.forEach((block, index) => animations.set(block, collapse(block, heights[index])));

		let cancelled = false;
		Promise.allSettled([...animations.values()].map(animation => animation.finished)).then(() => {
			if (!cancelled) commit();
		});
		return () => { cancelled = true; };
	}, [shows, displayed, userId]);

	return {listRef, visibleShows: displayed.userId === userId ? displayed.shows : shows};
}
