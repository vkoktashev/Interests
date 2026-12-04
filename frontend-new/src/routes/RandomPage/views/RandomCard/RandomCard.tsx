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

export default function RandomCard({winner}: {winner: TRandomCandidate,}) {
    const bem = useBem('RandomCard');
    const title = getCandidateTitle(winner);
    const poster = getCandidatePoster(winner);
    const href = getCandidateHref(winner);
    const releaseStatus = winner.type === 'game' ? getGameReleaseStatusBadge(winner.game_status) : null;

    return (
        <div className={bem.block({'has-poster': Boolean(poster)})}>
            {poster && <img src={poster} className={bem.element('poster')} alt='' />}
            <div className={bem.element('content')}>
                {href ? (
                    <Link to={href} className={bem.element('title')}>{title}</Link>
                ) : <span className={bem.element('title')}>{title}</span>}
                {releaseStatus && (
                    <StatusBadge label={releaseStatus.label} tone={releaseStatus.tone} size='sm' />
                )}
            </div>
        </div>
    );
}
