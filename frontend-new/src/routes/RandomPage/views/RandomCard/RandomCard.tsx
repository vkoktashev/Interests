import {type Ref, useState} from 'react';
import {LuArrowUpRight, LuGamepad2, LuFilm, LuTvMinimal} from 'react-icons/lu';
import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_GAME, ROUTE_MOVIE, ROUTE_SHOW} from 'routing/paths';

import StatusBadge from '../../../../shared/StatusBadge';
import {getGameReleaseStatusBadge} from '../../../../shared/mediaStatus';
import {getCandidatePoster, getCandidateTitle, TRandomCandidate} from '../../randomizer';
import './RandomCard.scss';

function getCandidateHref(candidate: TRandomCandidate) {
    switch (candidate.type) {
        case 'game':
            return getRouteHref(ROUTE_GAME, {gameId: candidate.slug});
        case 'movie':
            return getRouteHref(ROUTE_MOVIE, {movieId: candidate.tmdb_id});
        case 'show':
            return getRouteHref(ROUTE_SHOW, {showId: candidate.tmdb_id});
    }
}

interface IRandomCardProps {
    winner: TRandomCandidate,
    posterRef?: Ref<HTMLImageElement>,
}

export default function RandomCard({winner, posterRef}: IRandomCardProps) {
    const bem = useBem('RandomCard');
    const title = getCandidateTitle(winner);
    const [failedPoster, setFailedPoster] = useState<string>();
    const posterUrl = getCandidatePoster(winner);
    const poster = posterUrl === failedPoster ? null : posterUrl;
    const href = getCandidateHref(winner);
    const releaseStatus = winner.type === 'game' ? getGameReleaseStatusBadge(winner.game_status) : null;

    const category = {game: 'Игра', movie: 'Фильм', show: 'Сериал'}[winner.type];
    const Icon = {game: LuGamepad2, movie: LuFilm, show: LuTvMinimal}[winner.type];

    return (
        <div className={bem.block()}>
            {poster ? (
                <img
                    ref={posterRef}
                    src={poster}
                    className={bem.element('poster')}
                    alt=''
                    onError={() => setFailedPoster(poster)}
                />
            ) : <Icon className={bem.element('fallback')} aria-hidden />}
            <div className={bem.element('content')}>
                <span className={bem.element('category')}>{category}</span>
                {href ? (
                    <Link to={href} className={bem.element('title')}>{title} <LuArrowUpRight aria-hidden /></Link>
                ) : <span className={bem.element('title')}>{title}</span>}
                {releaseStatus && (
                    <StatusBadge label={releaseStatus.label} tone={releaseStatus.tone} size='sm' />
                )}
            </div>
        </div>
    );
}
